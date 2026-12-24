use crate::console::{self, Console};
use crate::other_screen::{CommandHasEnded, Request, Requests};
use crate::secret_line::{key_of, Key, SecretLine};
use std::fmt;
use std::str::{self, Utf8Error};
use std::sync::mpsc::Receiver;
use zeroize::Zeroizing;

const WORDS_FOR_YES: [&str; 5] = ["y", "yes", "예", "네", "ㅇ"];
const END_OF_A_LINE_WHILE_TYPING_IS_HIDDEN: &str = "\r\n";
const LINE_BELOW_THE_OTHER_SCREEN: &str = "\r\nEnter 를 누르세요.";

#[derive(Debug)]
pub enum Failure {
    Cancelled,
    Console(console::Failure),
    NotText(Utf8Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Cancelled => formatter.write_str("취소했습니다"),
            Self::Console(cause) => cause.fmt(formatter),
            Self::NotText(cause) => write!(
                formatter,
                "입력한 값을 글자로 읽을 수 없습니다. 다시 실행하세요 ({cause})"
            ),
        }
    }
}

pub struct Terminal {
    console: Console,
    other_screen: Requests,
}

impl Terminal {
    pub fn on(console: Console) -> (Self, Receiver<Request>) {
        let (other_screen, requests) = Requests::to_an_owner();
        let terminal = Self {
            console,
            other_screen,
        };
        (terminal, requests)
    }

    pub fn say(&mut self, line: &str) {
        self.console.show(&format!("{line}\n"));
    }

    pub fn ask(&mut self, prompt: &str) -> Result<String, Failure> {
        self.console.show(prompt);
        let Some(line) = self.console.next_line() else {
            self.say("");
            return Err(Failure::Cancelled);
        };
        str::from_utf8(&line)
            .map(|line| line.trim().to_owned())
            .map_err(Failure::NotText)
    }

    pub fn confirm(&mut self, question: &str) -> Result<bool, Failure> {
        let answer = self.ask(&format!("{question} (y/N) "))?;
        Ok(WORDS_FOR_YES.contains(&answer.to_lowercase().as_str()))
    }

    fn hidden_line(&mut self) -> Option<SecretLine> {
        let mut line = SecretLine::new();
        loop {
            let byte = self.console.next_byte()?;
            match key_of(byte) {
                Key::EndsTheLine => return Some(line),
                Key::Cancels => return None,
                Key::Edits => line.edit(byte),
            }
        }
    }

    pub fn ask_for_a_secret(&mut self, prompt: &str) -> Result<Zeroizing<String>, Failure> {
        self.console
            .hide_what_is_typed()
            .map_err(Failure::Console)?;
        self.console.show(prompt);
        let line = self.hidden_line();
        let mode = self.console.show_what_is_typed();
        self.say("");
        let line = line.ok_or(Failure::Cancelled)?;
        mode.map_err(Failure::Console)?;
        line.text().map_err(Failure::NotText)
    }

    pub fn show_on_another_screen(&mut self, lines: &[&str]) -> Result<(), Failure> {
        self.console
            .hide_what_is_typed()
            .map_err(Failure::Console)?;
        let text: Vec<&str> = lines
            .iter()
            .flat_map(|line| [*line, END_OF_A_LINE_WHILE_TYPING_IS_HIDDEN])
            .chain([LINE_BELOW_THE_OTHER_SCREEN])
            .collect();
        self.other_screen
            .show(Zeroizing::new(text.concat()))
            .map_err(|CommandHasEnded| Failure::Cancelled)?;
        let line = self.hidden_line();
        let mode = self.console.show_what_is_typed();
        self.other_screen
            .close()
            .map_err(|CommandHasEnded| Failure::Cancelled)?;
        line.ok_or(Failure::Cancelled)?;
        mode.map_err(Failure::Console)
    }
}
