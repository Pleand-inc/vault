#![cfg(test)]

use serde::Deserialize;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::Path;
use std::sync::mpsc::{self, Receiver, Sender, TryRecvError};
use std::thread::{self, JoinHandle};
use std::time::Duration;
use vault_key::protocol::{Answer, OpenKey};

const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const END_OF_ITS_WINDOW: u64 = 4_000_000_000;
pub const REQUESTS_BEFORE_THE_ENVIRONMENTS: &[&str] =
    &["open", "run", "run-of-keys", "stand", "state", "close"];
pub const REQUESTS_BEFORE_THE_KEYS_OF_DEVICES: &[&str] = &[
    "open",
    "run",
    "run-of-keys",
    "stand",
    "state",
    "open-for",
    "run-of-names",
    "stand-of-names",
    "end-run",
    "state-of-keys",
    "close",
];
pub const REQUESTS_WITH_A_KEY_OF_A_DEVICE: &[&str] = &["state-of-each-key", "close"];

pub struct OlderProcess {
    pub knows: &'static [&'static str],
    pub ends_after: Option<Duration>,
}

pub struct OlderProcessThatHolds {
    serving: JoinHandle<()>,
    _serves_while_it_is_held: Sender<()>,
}

#[derive(Deserialize)]
struct AskOfAnyKind {
    ask: String,
}

impl OlderProcessThatHolds {
    pub fn has_ended(&self) -> bool {
        self.serving.is_finished()
    }
}

impl OlderProcess {
    pub fn that_ends_at_once(knows: &'static [&'static str]) -> Self {
        Self {
            knows,
            ends_after: Some(Duration::ZERO),
        }
    }

    pub fn holds_the_keys_at(self, socket: &Path) -> OlderProcessThatHolds {
        fs::create_dir_all(socket.parent().unwrap()).unwrap();
        let listener = UnixListener::bind(socket).unwrap();
        let (held, holds) = mpsc::channel();
        OlderProcessThatHolds {
            serving: thread::spawn(move || self.serve(&listener, &holds)),
            _serves_while_it_is_held: held,
        }
    }

    fn answer_to(&self, ask: &str, run: &TcpListener) -> Answer {
        if !self.knows.contains(&ask) {
            return Answer::Unknown;
        }
        match ask {
            "open" | "open-for" => Answer::Opened,
            "state" => Answer::OpenUntil {
                unix_time: END_OF_ITS_WINDOW,
            },
            "state-of-keys" => Answer::KeysOpenUntil {
                unix_time: END_OF_ITS_WINDOW,
                asked_keys: None,
            },
            "state-of-each-key" => Answer::StateOfEachKey {
                window: None,
                keys_with_their_own_ends: None,
                keys_of_devices: vec![OpenKey {
                    name: String::from("third"),
                    environment: None,
                    unix_time: END_OF_ITS_WINDOW,
                }],
                holds_a_login: false,
                serves_a_run_with_its_own_keys: false,
            },
            "end-run" => Answer::EndRecorded,
            "close" => Answer::Closed,
            _ => Answer::Run {
                address: format!("http://{}", run.local_addr().unwrap()),
                token: String::from("a-token-of-the-older-process"),
            },
        }
    }

    fn serve(&self, listener: &UnixListener, holds: &Receiver<()>) {
        listener.set_nonblocking(true).unwrap();
        let run = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let mut programs = Vec::new();
        while holds.try_recv() == Err(TryRecvError::Empty) {
            programs.extend(next_program_that_stays_at(listener));
            for program in &mut programs {
                let mut line = String::new();
                if !program.read_line(&mut line).is_ok_and(|read| read > 0) {
                    continue;
                }
                let AskOfAnyKind { ask } = serde_json::from_str(&line).unwrap();
                let answer = serde_json::to_string(&self.answer_to(&ask, &run)).unwrap();
                writeln!(program.get_mut(), "{answer}").unwrap();
                if let Some(pause) = self.ends_after.filter(|_| ask == "close") {
                    thread::sleep(pause);
                    return;
                }
            }
            thread::sleep(PAUSE_BETWEEN_LOOKS);
        }
    }
}

pub fn next_program_that_stays_at(listener: &UnixListener) -> Option<BufReader<UnixStream>> {
    let (program, _) = listener.accept().ok()?;
    program.set_nonblocking(false).ok()?;
    program.set_read_timeout(Some(PAUSE_BETWEEN_LOOKS)).ok()?;
    Some(BufReader::new(program))
}
