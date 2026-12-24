use crate::console::{self, Console};
use crate::secret_line::{key_of, Key, SecretLine};
use std::fmt;
use std::str::{self, Utf8Error};
use zeroize::Zeroizing;

const WORDS_FOR_YES: [&str; 5] = ["y", "yes", "예", "네", "ㅇ"];
const OTHER_SCREEN: &str = "\u{1b}[?1049h\u{1b}[H\u{1b}[2J";
const SCREEN_OF_BEFORE: &str = "\u{1b}[2J\u{1b}[?1049l";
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
}

impl Terminal {
    pub fn on(console: Console) -> Self {
        Self { console }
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
        self.console.show(OTHER_SCREEN);
        for line in lines {
            self.console.show(line);
            self.console.show(END_OF_A_LINE_WHILE_TYPING_IS_HIDDEN);
        }
        self.console.show(LINE_BELOW_THE_OTHER_SCREEN);
        let line = self.hidden_line();
        let mode = self.console.show_what_is_typed();
        self.console.show(SCREEN_OF_BEFORE);
        line.ok_or(Failure::Cancelled)?;
        mode.map_err(Failure::Console)
    }
}
