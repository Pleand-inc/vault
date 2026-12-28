use crate::signals::{self, tell_of_the_first};
use std::fmt;
use std::fs::{File, OpenOptions};
use std::io::{self, BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use zeroize::Zeroizing;

const PATH_OF_STTY: &str = "/bin/stty";
const ENTER_THE_ALTERNATE_SCREEN: &str = "\x1b[?1049h\x1b[H\x1b[2J";
const CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN: &str = "\x1b[H\x1b[2J\x1b[?1049l";
const CANCELLED: &str = "\n취소했습니다.\n";

#[derive(Debug)]
pub enum Failure {
    NotUsed(io::Error),
    SignalsNotHeard(signals::NotHeard),
    Interrupted,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotUsed(cause) => write!(
                formatter,
                "터미널에서 읽거나 터미널에 쓰지 못했습니다: {cause}"
            ),
            Self::SignalsNotHeard(cause) => cause.fmt(formatter),
            Self::Interrupted => formatter.write_str(CANCELLED.trim()),
        }
    }
}

pub struct TerminalPlace {
    pub input: PathBuf,
    pub output: PathBuf,
    pub hides_what_is_typed: bool,
}

impl TerminalPlace {
    pub fn is_there(&self) -> bool {
        File::open(&self.input).is_ok()
    }
}

pub struct Terminal {
    input: BufReader<File>,
    output: File,
    hides_what_is_typed: bool,
}

enum News {
    Line(io::Result<Zeroizing<String>>),
    Signal,
}

fn line_of(input: &mut BufReader<File>) -> io::Result<Zeroizing<String>> {
    let mut line = Zeroizing::new(String::new());
    if input.read_line(&mut line)? == 0 {
        return Err(io::Error::from(io::ErrorKind::UnexpectedEof));
    }
    let length = line.trim_end_matches('\n').len();
    line.truncate(length);
    Ok(line)
}

fn say_on(output: &mut File, text: &str) -> io::Result<()> {
    output.write_all(text.as_bytes())?;
    output.flush()
}

impl Terminal {
    pub fn open(place: &TerminalPlace) -> io::Result<Self> {
        let input = File::open(&place.input)?;
        let output = OpenOptions::new()
            .append(true)
            .create(true)
            .open(&place.output)?;
        Ok(Self {
            input: BufReader::new(input),
            output,
            hides_what_is_typed: place.hides_what_is_typed,
        })
    }

    fn set_echo(&self, setting: &str) -> io::Result<()> {
        let status = Command::new(PATH_OF_STTY)
            .arg(setting)
            .stdin(Stdio::from(self.input.get_ref().try_clone()?))
            .status()?;
        if status.success() {
            Ok(())
        } else {
            Err(io::Error::other(format!(
                "{PATH_OF_STTY} {setting}: {status}"
            )))
        }
    }

    fn line_without_echo(&mut self, question: &str) -> io::Result<Zeroizing<String>> {
        say_on(&mut self.output, question)?;
        if !self.hides_what_is_typed {
            return line_of(&mut self.input);
        }
        self.set_echo("-echo")?;
        let typed = line_of(&mut self.input);
        let echoed_again = self.set_echo("echo");
        say_on(&mut self.output, "\n")?;
        echoed_again?;
        typed
    }

    pub fn ask_without_echo(&mut self, question: &str) -> Result<Zeroizing<String>, Failure> {
        self.line_without_echo(question).map_err(Failure::NotUsed)
    }

    pub fn ask_on_the_alternate_screen(self, text: &str) -> Result<Zeroizing<String>, Failure> {
        let Self {
            mut input,
            mut output,
            hides_what_is_typed: _,
        } = self;
        let (told, news) = mpsc::channel();
        tell_of_the_first(News::Signal, told.clone()).map_err(Failure::SignalsNotHeard)?;
        let first = say_on(&mut output, ENTER_THE_ALTERNATE_SCREEN)
            .and_then(|()| say_on(&mut output, text))
            .and_then(|()| {
                thread::Builder::new()
                    .spawn(move || told.send(News::Line(line_of(&mut input))).is_ok())
            })
            .and_then(|_reads| news.recv().map_err(io::Error::other));
        let left = say_on(&mut output, CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN);
        match first {
            Ok(News::Line(Ok(line))) => left.map(|()| line).map_err(Failure::NotUsed),
            Ok(News::Line(Err(cause))) | Err(cause) => Err(Failure::NotUsed(cause)),
            Ok(News::Signal) => match left.and_then(|()| say_on(&mut output, CANCELLED)) {
                Ok(()) | Err(_) => Err(Failure::Interrupted),
            },
        }
    }
}
