#![cfg(test)]

use std::io::{BufRead, BufReader, Write};
use std::os::unix::net::UnixStream;
use std::path::Path;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client;
use vault_key::protocol::Answer;

const TIME_TO_SEE_IT: Duration = Duration::from_secs(10);
const MOST_TIME_UNTIL_A_COPIED_PROGRAM_ACTS: Duration = Duration::from_secs(60);

pub fn until_no_process_holds_the_keys_at(socket: &Path) {
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while UnixStream::connect(socket).is_ok() && Instant::now() < deadline {
        if client::lock(socket).is_err() {
            thread::sleep(Duration::from_millis(10));
        }
    }
}

#[track_caller]
pub fn when(mut condition: impl FnMut() -> bool) {
    let deadline = Instant::now() + MOST_TIME_UNTIL_A_COPIED_PROGRAM_ACTS;
    while !condition() {
        assert!(Instant::now() < deadline, "it did not come to be");
        thread::sleep(Duration::from_millis(10));
    }
}

pub fn text_of_the_answer_to(connection: &mut BufReader<UnixStream>, line: &str) -> String {
    connection
        .get_mut()
        .write_all(format!("{line}\n").as_bytes())
        .unwrap();
    let mut answer = String::new();
    connection.read_line(&mut answer).unwrap();
    answer
}

pub fn answer_to_a_line(connection: &mut BufReader<UnixStream>, line: &str) -> Answer {
    serde_json::from_str(&text_of_the_answer_to(connection, line)).unwrap()
}
