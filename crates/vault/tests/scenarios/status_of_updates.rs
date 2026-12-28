#![cfg(test)]

use crate::computer::{Computer, LATEST_JSON};
use crate::servers::{Answer, Server};
use serde::Deserialize;
use std::fs;
use std::thread;
use std::time::Duration;
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;

const STATUS: &str = r#"{"type":"update-status"}"#;
const STATUS_AGAIN: &str = r#"{"type":"update-status","refresh":true}"#;
const NO_REQUEST: [&str; 0] = [];

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Update {
    current: String,
    latest: String,
    available: bool,
    checked_at: String,
    source: String,
    error: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Answered {
    ok: bool,
    update: Update,
}

fn update_in(answer: &str) -> Update {
    let answered: Answered = serde_json::from_str(answer).unwrap();
    assert!(answered.ok, "{answer}");
    answered.update
}

fn asked(computer: &Computer, request: &str) -> Update {
    update_in(&computer.host().ask_for_the_text(request))
}

fn server_with_a_release() -> (Server, Computer) {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    server.now_answers(computer.release("1.1.9").answers());
    (server, computer)
}

fn date_the_last_check(computer: &Computer, age: time::Duration) {
    let file = computer
        .world
        .folders()
        .of_the_configuration
        .join("update-check.json");
    let text = fs::read_to_string(&file).unwrap();
    let (before, after) = text.split_once("\"checkedAt\": \"").unwrap();
    let (_moment, after) = after.split_once('"').unwrap();
    let moment = (OffsetDateTime::now_utc() - age).format(&Rfc3339).unwrap();
    fs::write(file, format!("{before}\"checkedAt\": \"{moment}\"{after}")).unwrap();
}

#[test]
fn a_second_request_gets_the_check_of_the_first_and_a_refresh_asks_again() {
    let (server, computer) = server_with_a_release();
    let mut host = computer.host();

    let first = update_in(&host.ask_for_the_text(STATUS));
    assert_eq!(server.paths(), [LATEST_JSON]);
    thread::sleep(Duration::from_millis(1100));
    let second = update_in(&host.ask_for_the_text(STATUS));
    assert_eq!(server.paths(), NO_REQUEST);
    let third = update_in(&host.ask_for_the_text(STATUS_AGAIN));
    assert_eq!(server.paths(), [LATEST_JSON]);

    assert_eq!(
        first,
        Update {
            current: String::from("1.1.7"),
            latest: String::from("1.1.9"),
            available: true,
            checked_at: first.checked_at.clone(),
            source: server.address(),
            error: String::new(),
        }
    );
    assert_eq!(second, first);
    assert!(third.checked_at > first.checked_at, "{third:?}");
}

#[test]
fn a_failure_counts_for_a_minute() {
    let server = Server::that_answers(|_| Answer::of(500));
    let computer = Computer::with_the_source(&server);
    let first = asked(&computer, STATUS);
    assert!(first.error.ends_with("HTTP 500"), "{first:?}");
    server.requests();

    date_the_last_check(&computer, time::Duration::seconds(30));
    let second = asked(&computer, STATUS);
    assert_eq!(second.error, first.error);
    assert_eq!(server.paths(), NO_REQUEST);

    date_the_last_check(&computer, time::Duration::seconds(61));
    asked(&computer, STATUS);
    assert_eq!(server.paths(), [LATEST_JSON]);
}

#[test]
fn a_success_counts_for_six_hours_and_not_from_the_future() {
    let (server, computer) = server_with_a_release();
    asked(&computer, STATUS);
    server.requests();

    date_the_last_check(&computer, time::Duration::minutes(359));
    asked(&computer, STATUS);
    assert_eq!(server.paths(), NO_REQUEST);

    for age in [time::Duration::hours(6), time::Duration::hours(-2)] {
        date_the_last_check(&computer, age);
        asked(&computer, STATUS);
        assert_eq!(server.paths(), [LATEST_JSON], "{age}");
    }
}

#[test]
fn a_check_of_another_source_or_another_version_of_the_program_counts_for_nothing() {
    let (server, mut computer) = server_with_a_release();
    asked(&computer, STATUS);
    server.requests();

    computer.build.version = String::from("1.1.8");
    let update = asked(&computer, STATUS);
    assert_eq!(update.current, "1.1.8");
    assert_eq!(server.paths(), [LATEST_JSON]);

    let another = Server::that_answers(|_| Answer::of(500));
    computer.trust(&another);
    computer.set_the_source(&another);
    let update = asked(&computer, STATUS);
    assert_eq!(another.paths(), [LATEST_JSON]);
    assert_eq!((update.latest.as_str(), update.available), ("", false));
}

#[test]
fn a_check_that_fails_keeps_the_version_that_was_found() {
    let (server, computer) = server_with_a_release();
    asked(&computer, STATUS);
    server.now_answers(|_| Answer::of(500));

    let update = asked(&computer, STATUS_AGAIN);

    assert_eq!((update.latest.as_str(), update.available), ("1.1.9", false));
    assert!(update.error.ends_with("HTTP 500"), "{update:?}");
}
