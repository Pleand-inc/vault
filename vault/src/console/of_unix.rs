use super::Failure;
use rustix::termios::{tcgetattr, tcsetattr, OptionalActions, Termios};
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Write};
use zeroize::Zeroizing;

const TERMINAL: &str = "/dev/tty";
const END_OF_A_LINE: u8 = b'\n';

pub struct Console {
    input: BufReader<File>,
    output: File,
    mode_at_the_start: Termios,
    is_shown: bool,
}

impl Console {
    pub fn open() -> Result<Self, Failure> {
        let open = || File::options().read(true).write(true).open(TERMINAL);
        let (Ok(input), Ok(output)) = (open(), open()) else {
            return Err(Failure::NoTerminal);
        };
        let Ok(mode_at_the_start) = tcgetattr(&output) else {
            return Err(Failure::NoTerminal);
        };
        Ok(Self {
            input: BufReader::new(input),
            mode_at_the_start,
            output,
            is_shown: true,
        })
    }

    fn set(&self, mode: &Termios) -> Result<(), Failure> {
        tcsetattr(&self.output, OptionalActions::Now, mode)
            .map_err(|cause| Failure::ModeNotSet(io::Error::from(cause)))
    }

    pub fn hide_what_is_typed(&self) -> Result<(), Failure> {
        let mut mode = self.mode_at_the_start.clone();
        mode.make_raw();
        self.set(&mode)
    }

    pub fn show_what_is_typed(&self) -> Result<(), Failure> {
        self.set(&self.mode_at_the_start)
    }

    pub fn next_byte(&mut self) -> Option<u8> {
        match self.input.by_ref().bytes().next() {
            Some(Ok(byte)) => Some(byte),
            Some(Err(_)) | None => None,
        }
    }

    pub fn next_line(&mut self) -> Option<Zeroizing<Vec<u8>>> {
        let mut line = Zeroizing::new(Vec::new());
        let is_read = self.input.read_until(END_OF_A_LINE, &mut line).is_ok();
        (is_read && line.ends_with(&[END_OF_A_LINE])).then_some(line)
    }

    pub fn show(&mut self, text: &str) {
        self.is_shown = self.is_shown && self.output.write_all(text.as_bytes()).is_ok();
    }
}
