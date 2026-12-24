use std::fs::{File, OpenOptions};
use std::io::{self, BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use zeroize::Zeroizing;

const PATH_OF_STTY: &str = "/bin/stty";
pub const ENTER_THE_ALTERNATE_SCREEN: &str = "\x1b[?1049h\x1b[H\x1b[2J";
pub const CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN: &str = "\x1b[H\x1b[2J\x1b[?1049l";

pub struct TerminalPlace {
    pub input: PathBuf,
    pub output: PathBuf,
    pub hides_what_is_typed: bool,
}

pub struct Terminal {
    input: BufReader<File>,
    output: File,
    hides_what_is_typed: bool,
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

    pub fn say(&mut self, text: &str) -> io::Result<()> {
        self.output.write_all(text.as_bytes())?;
        self.output.flush()
    }

    fn line(&mut self) -> io::Result<Zeroizing<String>> {
        let mut line = Zeroizing::new(String::new());
        if self.input.read_line(&mut line)? == 0 {
            return Err(io::Error::from(io::ErrorKind::UnexpectedEof));
        }
        let length = line.trim_end_matches('\n').len();
        line.truncate(length);
        Ok(line)
    }

    pub fn ask(&mut self, question: &str) -> io::Result<Zeroizing<String>> {
        self.say(question)?;
        self.line()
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

    pub fn ask_without_echo(&mut self, question: &str) -> io::Result<Zeroizing<String>> {
        self.say(question)?;
        if !self.hides_what_is_typed {
            return self.line();
        }
        self.set_echo("-echo")?;
        let typed = self.line();
        let echoed_again = self.set_echo("echo");
        self.say("\n")?;
        echoed_again?;
        typed
    }
}
