#![cfg(test)]

use crate::commands::{command_of_the_program_at, vault_after, Started};
use crate::home::Home;
use crate::ports::free_port;
use crate::process_of_the_keys::{answer_to_a_line, when};
use std::fs::{self, Permissions};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::os::unix::fs::PermissionsExt;
use std::os::unix::net::UnixStream;
use std::path::Path;
use std::process::Stdio;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::http::read_head_of_an_answer;
use vault_key::protocol::Answer;

pub const TOKEN: &str = "the-token-of-the-standing-address-of-this-mac";
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o600;

pub fn has_no_listener(port: u16) -> bool {
    let deadline = Instant::now() + Duration::from_secs(1);
    while TcpStream::connect(("127.0.0.1", port)).is_ok() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    TcpStream::connect(("127.0.0.1", port)).is_err()
}

pub fn write_the_settings(home: &Home, text: &str) {
    let settings_file = home.settings_file();
    fs::write(&settings_file, text).unwrap();
    fs::set_permissions(
        settings_file,
        Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE),
    )
    .unwrap();
}

pub fn settings_of_a_standing(port: u16) -> String {
    format!(r#"{{"standing":{{"port":{port},"token":"{TOKEN}"}}}}"#)
}

pub fn home_with_a_standing() -> (Home, u16) {
    let home = Home::with_a_vault();
    let port = free_port();
    write_the_settings(&home, &settings_of_a_standing(port));
    (home, port)
}

pub fn standing_by(program: &Path, home: &Home) -> (Started, String) {
    let words = ["key", "stand", "measuring-1"];
    let mut child = command_of_the_program_at(program, home, &words)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.as_mut().unwrap())
        .read_line(&mut line)
        .unwrap();
    (Started { child }, line)
}

pub fn standing_in(home: &Home) -> (Started, String) {
    standing_by(&home.vault(), home)
}

pub fn holding_the_keys_after(home: &Home, words_of_the_shell: &str) -> Started {
    home.is_given_each_presence();
    let program = vault_after(home, words_of_the_shell);
    let child = command_of_the_program_at(&program, home, &["part", "agent"])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let holding = Started { child };
    when(|| home.has_a_process_that_holds_the_keys());
    let mut connection = BufReader::new(UnixStream::connect(home.socket()).unwrap());
    let answer = answer_to_a_line(&mut connection, r#"{"ask":"open","name":"measuring-1"}"#);
    assert_eq!(answer, Answer::Opened);
    holding
}

pub fn rest_of_what_it_wrote(standing: &mut Started) -> String {
    let mut written = String::new();
    let mut output = standing.child.stdout.take().unwrap();
    output.read_to_string(&mut written).unwrap();
    let mut errors = standing.child.stderr.take().unwrap();
    errors.read_to_string(&mut written).unwrap();
    written
}

pub fn has_ended_within(started: &mut Started, time: Duration) -> bool {
    let deadline = Instant::now() + time;
    while started.child.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    started.child.try_wait().unwrap().is_some()
}

pub fn request_sent_to(port: u16) -> Option<TcpStream> {
    let mut connection = TcpStream::connect(("127.0.0.1", port)).ok()?;
    write!(
        connection,
        "GET /v1/models HTTP/1.1\r\nhost: 127.0.0.1:{port}\r\nx-api-key: {TOKEN}\r\n\r\n"
    )
    .ok()?;
    Some(connection)
}

#[track_caller]
pub fn requests_sent_until_one_reaches(service: &TcpListener, port: u16) -> Vec<TcpStream> {
    let mut sent = Vec::new();
    when(|| {
        sent.extend(request_sent_to(port));
        service.accept().is_ok()
    });
    sent
}

pub fn status_of_a_request_to(port: u16) -> Option<u16> {
    let mut answer = BufReader::new(request_sent_to(port)?);
    let head = read_head_of_an_answer(&mut answer).ok()?;
    let mut body = Vec::new();
    answer.read_to_end(&mut body).ok()?;
    Some(head.status)
}
