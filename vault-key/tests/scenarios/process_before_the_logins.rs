#![cfg(test)]

use crate::older_process::next_program_that_stays_at;
use serde::Deserialize;
use std::fs;
use std::io::{BufRead, Write};
use std::os::unix::net::UnixListener;
use std::path::Path;
use std::sync::mpsc::{self, Receiver, Sender, TryRecvError};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::protocol::Answer;

const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const NO_OPEN_KEY: &str = r#"{"answer":"state-of-each-key","window":null,"keys_of_devices":[]}"#;
const KEYS_OPENED_AT_THE_MAC: &str = r#"{"answer":"state-of-each-key","window":{"unix_time":4000000000,"asked_keys":null},"keys_of_devices":[]}"#;
const KEY_OF_A_DEVICE: &str = r#"{"answer":"state-of-each-key","window":null,"keys_of_devices":[{"name":"third","environment":null,"unix_time":4000000000}]}"#;

#[derive(Clone, Copy)]
pub struct ProcessBeforeTheLogins {
    state: &'static str,
    ends_after: Option<Duration>,
}

pub struct HoldingBeforeTheLogins {
    serving: JoinHandle<()>,
    asks: Receiver<String>,
    started_at: Instant,
    _serves_while_it_is_held: Sender<()>,
}

#[derive(Deserialize)]
struct AskOfAnyKind {
    ask: String,
}

impl ProcessBeforeTheLogins {
    pub fn that_goes_on() -> Self {
        Self {
            state: NO_OPEN_KEY,
            ends_after: None,
        }
    }

    pub fn that_ends_by_itself_after(time: Duration) -> Self {
        Self {
            ends_after: Some(time),
            ..Self::that_goes_on()
        }
    }

    pub fn with_keys_opened_at_the_mac() -> Self {
        Self {
            state: KEYS_OPENED_AT_THE_MAC,
            ..Self::that_goes_on()
        }
    }

    pub fn with_a_key_of_a_device() -> Self {
        Self {
            state: KEY_OF_A_DEVICE,
            ..Self::that_goes_on()
        }
    }

    pub fn listens_at(self, socket: &Path) -> HoldingBeforeTheLogins {
        fs::create_dir_all(socket.parent().unwrap()).unwrap();
        let listener = UnixListener::bind(socket).unwrap();
        listener.set_nonblocking(true).unwrap();
        let (held, holds) = mpsc::channel();
        let (tells, asks) = mpsc::channel();
        HoldingBeforeTheLogins {
            serving: thread::spawn(move || self.serve(&listener, (&holds, &tells))),
            asks,
            started_at: Instant::now(),
            _serves_while_it_is_held: held,
        }
    }

    fn serve(self, listener: &UnixListener, (holds, tells): (&Receiver<()>, &Sender<String>)) {
        let started_at = Instant::now();
        let unknown = serde_json::to_string(&Answer::Unknown).unwrap();
        let has_ended = || {
            self.ends_after
                .is_some_and(|time| started_at.elapsed() >= time)
        };
        let mut programs = Vec::new();
        while !has_ended() && holds.try_recv() == Err(TryRecvError::Empty) {
            programs.extend(next_program_that_stays_at(listener));
            for program in &mut programs {
                let mut line = String::new();
                if !program.read_line(&mut line).is_ok_and(|read| read > 0) {
                    continue;
                }
                let AskOfAnyKind { ask } = serde_json::from_str(&line).unwrap();
                let answer = if ask == "state-of-each-key" {
                    self.state
                } else {
                    &unknown
                };
                writeln!(program.get_mut(), "{answer}").unwrap();
                tells.send(ask).unwrap_or_default();
            }
            thread::sleep(PAUSE_BETWEEN_LOOKS);
        }
    }
}

impl HoldingBeforeTheLogins {
    pub fn has_ended(&self) -> bool {
        self.serving.is_finished()
    }

    pub fn goes_on_for(&self) -> Duration {
        self.started_at.elapsed()
    }

    pub fn was_told_to_close(&self) -> bool {
        self.asks.try_iter().any(|ask| ask == "close")
    }
}
