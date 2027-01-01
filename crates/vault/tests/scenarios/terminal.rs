#![cfg(test)]

use crate::support::{wait_for_the_end_of, World, LONGEST_WAIT, PASSWORD, PROGRAM};
use signal_hook::consts::SIGINT;
use signal_hook::iterator::Signals;
use signal_hook::low_level;
use std::io::{Read, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::Once;
use std::thread;

pub const BACKSPACE: &str = "\u{7f}";
pub const CTRL_C: &str = "\u{3}";
pub const CTRL_D: &str = "\u{4}";
pub const CTRL_U: &str = "\u{15}";
pub const ARROW_TO_THE_LEFT: &str = "\u{1b}[D";
pub const OTHER_SCREEN: &str = "\u{1b}[?1049h";
pub const CLEARED: &str = "\u{1b}[2J";
pub const SCREEN_OF_BEFORE: &str = "\u{1b}[?1049l";
pub const PROMPT: &str = "마스터 비밀번호: ";
pub const QUESTION_FOR_A_FOLDER: &str = "복구 키를 저장할 폴더 [";
pub const QUESTION_FOR_THE_LAST_CHARACTERS: &str = "확인: 복구 키의 마지막 4글자를 입력하세요: ";

const TELLS_ITS_PROCESS: &str = r#"echo "process=$$"; exec "$@""#;
const GOES_ON: &str = r#"trap : INT
/bin/sh -c "$0" sh "$@"
echo "status=$?"
read line"#;

pub struct Terminal {
    script: Child,
    keys: Option<ChildStdin>,
    shown: Receiver<Vec<u8>>,
    screen: Vec<u8>,
    seen: usize,
}

fn hand_over(mut shown: ChildStdout) -> Receiver<Vec<u8>> {
    let (hand, received) = mpsc::channel();
    thread::spawn(move || {
        let mut part = [0; 4096];
        while let Ok(length @ 1..) = shown.read(&mut part) {
            if hand.send(part[..length].to_vec()).is_err() {
                break;
            }
        }
    });
    received
}

fn position_of(text: &str, bytes: &[u8]) -> Option<usize> {
    bytes
        .windows(text.len())
        .position(|found| found == text.as_bytes())
}

pub fn last_characters_of(recovery_key: &str) -> &str {
    recovery_key.rsplit('-').next().unwrap()
}

impl Drop for Terminal {
    fn drop(&mut self) {
        if self.script.try_wait().unwrap().is_none() {
            self.script.kill().unwrap();
            self.script.wait().unwrap();
        }
    }
}

fn let_each_started_program_hear_an_interrupt() {
    static HANDLER_THAT_NO_STARTED_PROGRAM_KEEPS: Once = Once::new();
    HANDLER_THAT_NO_STARTED_PROGRAM_KEEPS.call_once(|| {
        let mut interrupts = Signals::new([SIGINT]).unwrap();
        thread::spawn(move || {
            interrupts
                .forever()
                .next()
                .map(low_level::emulate_default_handler)
        });
    });
}

impl Terminal {
    pub fn of(surroundings: &World, words: &[&str]) -> Self {
        let_each_started_program_hear_an_interrupt();
        let mut command = Command::new("/usr/bin/script");
        surroundings.surround(&mut command);
        let mut script = command
            .args(["-q", "/dev/null"])
            .args(words)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        Self {
            keys: script.stdin.take(),
            shown: hand_over(script.stdout.take().unwrap()),
            script,
            screen: Vec::new(),
            seen: 0,
        }
    }

    fn receive(&mut self) -> bool {
        match self.shown.recv_timeout(LONGEST_WAIT) {
            Ok(part) => {
                self.screen.extend(part);
                true
            }
            Err(RecvTimeoutError::Disconnected) => false,
            Err(RecvTimeoutError::Timeout) => panic!("nothing more was shown:\n{}", self.screen()),
        }
    }

    pub fn screen(&self) -> String {
        String::from_utf8_lossy(&self.screen).into_owned()
    }

    pub fn screen_after(&self, text: &str) -> String {
        let screen = self.screen();
        let (_, after) = screen.rsplit_once(text).unwrap();
        after.to_owned()
    }

    pub fn expect(&mut self, text: &str) {
        loop {
            if let Some(start) = position_of(text, &self.screen[self.seen..]) {
                self.seen += start + text.len();
                return;
            }
            assert!(
                self.receive(),
                "{text:?} was not shown:\n{}",
                String::from_utf8_lossy(&self.screen[self.seen..])
            );
        }
    }

    pub fn press(&mut self, keys: &str) {
        assert!(
            self.seen > 0,
            "a test typed before anything that it waited for was shown"
        );
        self.keys
            .as_mut()
            .unwrap()
            .write_all(keys.as_bytes())
            .unwrap();
    }

    pub fn type_line(&mut self, text: &str) {
        self.press(&format!("{text}\r"));
    }

    pub fn answer(&mut self, prompt: &str, text: &str) {
        self.expect(prompt);
        self.type_line(text);
    }

    pub fn answer_twice(&mut self, label: &str, text: &str) {
        self.answer(&format!("{label}: "), text);
        self.answer(&format!("{label} 확인: "), text);
    }

    pub fn unlock(&mut self) {
        self.answer(PROMPT, PASSWORD);
    }

    pub fn see_the_new_recovery_key(&mut self) -> String {
        self.expect(OTHER_SCREEN);
        let start = self.seen;
        self.expect("Enter 를 누르세요.");
        String::from_utf8_lossy(&self.screen[start..self.seen])
            .split_whitespace()
            .find(|word| word.len() == 39 && word.matches('-').count() == 7)
            .unwrap()
            .to_owned()
    }

    pub fn save_the_recovery_key_into(&mut self, folder: &str) {
        self.answer(QUESTION_FOR_A_FOLDER, folder);
        self.answer("저장할까요? (y/N) ", "y");
    }

    pub fn save_the_new_recovery_key_into(&mut self, folder: &str) -> String {
        let key = self.see_the_new_recovery_key();
        self.type_line("");
        self.save_the_recovery_key_into(folder);
        key
    }

    pub fn note_the_new_recovery_key(&mut self) -> String {
        let key = self.see_the_new_recovery_key();
        self.type_line("");
        self.answer(QUESTION_FOR_A_FOLDER, "-");
        self.answer(QUESTION_FOR_THE_LAST_CHARACTERS, last_characters_of(&key));
        key
    }

    pub fn close_the_input(&mut self) {
        self.keys = None;
    }

    pub fn status_at_the_end(&mut self) -> Option<i32> {
        while self.receive() {}
        wait_for_the_end_of(&mut self.script);
        self.script.wait().unwrap().code()
    }

    pub fn ends_with(&mut self, status: i32) {
        let ended = self.status_at_the_end();
        assert_eq!(ended, Some(status), "{}", self.screen());
    }

    pub fn close(&mut self) {
        self.script.kill().unwrap();
        self.script.wait().unwrap();
    }

    pub fn process_of_the_program(&mut self) -> String {
        self.expect("process=");
        self.expect("\r\n");
        let screen = self.screen();
        let (_, after) = screen.split_once("process=").unwrap();
        after.lines().next().unwrap().to_owned()
    }

    pub fn goes_on_after(&mut self, status: i32) {
        self.expect(&format!("status={status}\r\n"));
        self.type_line("typed afterwards");
        self.expect("typed afterwards");
        self.ends_with(0);
    }
}

impl World {
    pub fn runs(&self, arguments: &[&str]) -> Terminal {
        Terminal::of(self, &[&[PROGRAM], arguments].concat())
    }

    pub fn runs_in_a_shell(&self, script: &str) -> Terminal {
        Terminal::of(self, &["/bin/sh", "-c", script, PROGRAM])
    }

    pub fn runs_in_a_terminal_that_stays(&self, arguments: &[&str]) -> Terminal {
        let shell = ["/bin/sh", "-c", GOES_ON, TELLS_ITS_PROCESS, PROGRAM];
        Terminal::of(self, &[&shell, arguments].concat())
    }
}
