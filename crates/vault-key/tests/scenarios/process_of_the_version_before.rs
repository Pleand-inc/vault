#![cfg(test)]

use crate::support::{no_service, parts_in, World};
use std::io::{self, BufRead, BufReader, Write};
use std::net::Shutdown;
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::Path;
use std::thread::{self, JoinHandle};
use std::time::Duration;
use vault_key::agent;
use vault_key::keys::Level;
use vault_key::keys_of_a_device::HandedKey;
use vault_key::protocol::{Answer, Ask, Why};

const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const MOST_MINUTES: i64 = 1440;
const MOST_MINUTES_OF_AN_ASKED_KEY: i64 = 480;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum WhenToldToClose {
    Ends,
    GoesOn,
}

pub struct ProcessOfTheVersionBefore {
    serving: JoinHandle<()>,
}

fn is_open_for_too_long(handed: &HandedKey) -> bool {
    let most = match handed.key.level {
        Level::Open => MOST_MINUTES,
        Level::Asked => MOST_MINUTES_OF_AN_ASKED_KEY,
    };
    handed.minutes.as_i64().is_none_or(|minutes| minutes > most)
}

fn answer_that_differs(line: &str, when_told_to_close: WhenToldToClose) -> Option<Answer> {
    match serde_json::from_str(line) {
        Ok(Ask::WithKeysOfTheRun { .. }) => Some(Answer::Unknown),
        Ok(Ask::TakeKeys { keys }) if keys.iter().any(is_open_for_too_long) => {
            Some(Answer::Refused {
                why: Why::Trouble {
                    message: String::from("out of range"),
                },
            })
        }
        Ok(Ask::Close) if when_told_to_close == WhenToldToClose::GoesOn => Some(Answer::Closed),
        Ok(_) | Err(_) => None,
    }
}

fn pass_between(program: UnixStream, behind: &Path, when_told_to_close: WhenToldToClose) {
    let Ok(process) = UnixStream::connect(behind) else {
        return;
    };
    let mut answers = process.try_clone().unwrap();
    let mut answered = program.try_clone().unwrap();
    thread::spawn(move || {
        io::copy(&mut answers, &mut answered).unwrap_or_default();
        if when_told_to_close == WhenToldToClose::Ends {
            answered.shutdown(Shutdown::Both).unwrap_or_default();
        }
    });
    thread::spawn(move || {
        let lines = BufReader::new(program.try_clone().unwrap()).lines();
        for line in lines.map_while(Result::ok) {
            match answer_that_differs(&line, when_told_to_close) {
                Some(answer) => {
                    writeln!(&program, "{}", serde_json::to_string(&answer).unwrap())
                }
                None => writeln!(&process, "{line}"),
            }
            .unwrap_or_default();
        }
        process.shutdown(Shutdown::Both).unwrap_or_default();
    });
}

impl ProcessOfTheVersionBefore {
    pub fn starts_in(world: &World, when_told_to_close: WhenToldToClose) -> Self {
        let socket = world.places().socket;
        let behind = socket.with_extension("behind");
        let listener_behind = agent::listener_at(&behind).unwrap().unwrap();
        let folder = world.folder.clone();
        let process = thread::spawn(move || {
            let parts = parts_in(folder, no_service());
            agent::serve(&listener_behind, &parts, &mut io::sink()).unwrap();
        });
        let listener = UnixListener::bind(socket).unwrap();
        listener.set_nonblocking(true).unwrap();
        let serving = thread::spawn(move || {
            while !process.is_finished() {
                if let Ok((program, _)) = listener.accept() {
                    program.set_nonblocking(false).unwrap();
                    pass_between(program, &behind, when_told_to_close);
                }
                thread::sleep(PAUSE_BETWEEN_LOOKS);
            }
        });
        Self { serving }
    }

    pub fn has_ended(&self) -> bool {
        self.serving.is_finished()
    }
}
