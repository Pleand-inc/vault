#![cfg(test)]

use crate::run_that_asks::{ConnectedMac, EndedRun, RunThatGoesOn};
use crate::server_of_the_tests::{Doing, Kept, StateOfAnApproval};
use crate::support::{names_in, names_of, no_service, numbered_lines, order_of};
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::thread;
use time::macros::datetime;
use vault_key::protocol::{Act, Names};
use vault_key::record::{FirstLine, KeyOfALine, Refusal};

const LINES_KEPT: usize = 10_000;
const RUNS_OF_EACH_PROGRAM: usize = 100;
const MESSAGE_OF_A_REFUSAL: &str = "키를 열지 못했습니다. 승인이 거절됐습니다.";
const ANSWER_WITHOUT_THE_KEY: &str =
    r#"{"notGiven":[{"name":"first","environment":null,"reason":"no-key"}]}"#;

type EndOfARun = fn(&ConnectedMac) -> EndedRun;

fn starts_curl_with(mac: &ConnectedMac, names: Names) -> RunThatGoesOn {
    let mut order = order_of(names, "");
    order.command = ["/usr/bin/curl", "--fail", "https://localhost:1/"]
        .map(String::from)
        .to_vec();
    mac.starts_the_order(order, mac.file_of_a_command())
}

fn ends_by(mac: &ConnectedMac, act: fn(&mut Kept)) -> EndedRun {
    let run = starts_curl_with(mac, names_of(&["first"]));
    mac.until_an_approval_of(&["first"]);
    mac.server.with(act);
    run.ended()
}

fn ends_too_soon_after_a_refusal(mac: &ConnectedMac) -> EndedRun {
    let ended = starts_curl_with(mac, names_of(&["first"])).ended();
    mac.server.with(Kept::forget_the_refusal);
    ended
}

fn ends_by_a_signal(mac: &ConnectedMac) -> EndedRun {
    let run = starts_curl_with(mac, names_of(&["first"]));
    mac.until_an_approval_of(&["first"]);
    run.cut()
}

fn ends_by_a_lock_of_the_screen(mac: &ConnectedMac) -> EndedRun {
    let run = starts_curl_with(mac, names_of(&["first"]));
    mac.until_an_approval_of(&["first"]);
    mac.screen.locks();
    let ended = run.ended();
    mac.screen.unlocks();
    mac.server
        .with(|kept| kept.waiting().unwrap().state = StateOfAnApproval::Ended);
    ended
}

fn key_that_was_not_given(name: &str) -> KeyOfALine {
    KeyOfALine {
        name: name.to_owned(),
        level: None,
        by: None,
        account: None,
    }
}

fn last_line_of(mac: &ConnectedMac) -> FirstLine {
    mac.world.first_lines().pop().unwrap()
}

#[test]
fn a_run_that_a_device_gave_no_key_leaves_one_line_with_the_word_of_the_reason() {
    let ends: [(EndOfARun, &str); 8] = [
        (|mac| ends_by(mac, Kept::refuse), "device-refused"),
        (ends_too_soon_after_a_refusal, "device-not-asked"),
        (
            |mac| {
                ends_by(mac, |kept| {
                    kept.waiting().unwrap().state = StateOfAnApproval::Ended;
                })
            },
            "device-did-not-answer",
        ),
        (
            |mac| ends_by(mac, |kept| kept.answer_with(ANSWER_WITHOUT_THE_KEY)),
            "device-cannot-give",
        ),
        (
            |mac| ends_by(mac, |kept| kept.answer_with("{}")),
            "answer-not-opened",
        ),
        (ends_by_a_signal, "withdrawn"),
        (ends_by_a_lock_of_the_screen, "screen-locked"),
        (
            |mac| ends_by(mac, |kept| kept.device_is_ended = true),
            "connection-ended",
        ),
    ];
    let mac = ConnectedMac::new();
    for (count, (end, word)) in ends.into_iter().enumerate() {
        let ended = end(&mac);

        assert!(ended.status.is_err(), "{word}");
        let lines = mac.world.lines_of_the_record();
        assert_eq!(lines.len(), count + 1, "{word}");
        assert!(
            lines[count].contains(&format!(r#""refused":"{word}""#)),
            "{word}: {}",
            lines[count]
        );
        let line = last_line_of(&mac);
        assert_eq!(line.keys, [key_that_was_not_given("first")], "{word}");
        assert_eq!(line.program.as_deref(), Some("curl"), "{word}");
    }
}

#[test]
fn a_run_that_could_not_ask_because_the_screen_was_locked_leaves_one_line_that_says_so() {
    let mac = ConnectedMac::new();
    mac.screen.locks();

    let ended = starts_curl_with(&mac, names_of(&["first"])).ended();

    assert!(ended.status.is_err());
    assert_eq!(mac.world.lines_of_the_record().len(), 1);
    let line = last_line_of(&mac);
    assert_eq!(line.refused, Some(Refusal::ScreenLocked));
    assert_eq!(line.keys, [key_that_was_not_given("first")]);
    assert_eq!(line.program.as_deref(), Some("curl"));
}

#[test]
fn a_run_that_asked_at_the_mac_after_all_leaves_the_line_of_that_refusal_alone() {
    let mac = ConnectedMac::new();
    mac.world.refuse_the_next_prompts();
    mac.server.does(|_request| Doing::NotReached);

    assert!(mac.starts(&["first"]).ended().status.is_err());

    let refusals: Vec<_> = mac
        .world
        .first_lines()
        .into_iter()
        .map(|line| line.refused)
        .collect();
    assert_eq!(refusals, [Some(Refusal::PresenceRefused)]);
}

#[test]
fn the_line_of_a_refused_approval_holds_the_time_the_environment_the_key_and_the_program() {
    let mac = ConnectedMac::new();
    mac.world.set_the_time(datetime!(2026-12-25 09:00 UTC));
    let run = starts_curl_with(&mac, names_in("production", &["records"]));
    mac.until_an_approval_of(&["records"]);

    mac.world.set_the_time(datetime!(2026-12-25 09:03 UTC));
    mac.server.with(Kept::refuse);

    run.ended().failed_with(MESSAGE_OF_A_REFUSAL);
    let line = last_line_of(&mac);
    assert_eq!(line.keys, [key_that_was_not_given("records")]);
    assert_eq!(line.program.as_deref(), Some("curl"));
    assert_eq!(line.id.len(), 16);
    assert!(line.id.chars().all(|digit| digit.is_ascii_hexdigit()));
    assert_eq!(line.time, "2026-12-25T09:03:00Z");
    assert_eq!(line.act, Act::Run);
    assert_eq!(line.environment.as_deref(), Some("production"));
    assert_eq!(line.refused, Some(Refusal::DeviceRefused));
}

#[test]
fn a_run_keeps_the_newest_10000_lines_and_closes_the_record_file_to_others() {
    let mac = ConnectedMac::new();
    let record_file = mac.world.places().record_file;
    fs::write(&record_file, numbered_lines(1..=LINES_KEPT)).unwrap();
    fs::set_permissions(&record_file, Permissions::from_mode(0o644)).unwrap();
    let run = mac.starts(&["first"]);

    mac.press_no_at(&["first"]);

    assert!(run.ended().status.is_err());
    let lines = mac.world.lines_of_the_record();
    assert_eq!(lines.len(), LINES_KEPT);
    assert_eq!(lines[0], "line 2");
    assert_eq!(
        mac.world.first_lines()[0].refused,
        Some(Refusal::DeviceRefused)
    );
    let mode = fs::metadata(record_file).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);
}

#[test]
fn a_run_that_cannot_be_recorded_says_so_and_ends_as_one_that_is() {
    let mac = ConnectedMac::new();
    let record_file = mac.world.places().record_file;
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    fs::remove_file(&record_file).unwrap_or_default();
    fs::create_dir(&record_file).unwrap();

    mac.server.with(Kept::refuse);

    let ended = run.ended();
    ended.failed_with(MESSAGE_OF_A_REFUSAL);
    assert_eq!(ended.lines.len(), 2);
    assert!(ended.lines[1].starts_with("실행을 기록하지 못했습니다."));
    assert!(ended.lines[1].contains(&record_file.display().to_string()));
}

#[test]
fn no_process_holds_the_keys_after_a_refused_approval() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);

    mac.press_no_at(&["first"]);

    run.ended().failed_with(MESSAGE_OF_A_REFUSAL);
    assert_eq!(mac.world.lines_of_the_record().len(), 1);
    assert!(!mac.world.places().socket.exists());
}

#[test]
fn no_line_is_lost_when_the_process_and_runs_that_ask_write_at_one_time() {
    let mac = ConnectedMac::new();
    let record_file = mac.world.places().record_file;
    fs::write(&record_file, numbered_lines(1..=LINES_KEPT)).unwrap();
    mac.world.start_holding(no_service());
    let too_long = "a".repeat(5000);

    thread::scope(|programs| {
        programs.spawn(|| {
            for _ in 0..RUNS_OF_EACH_PROGRAM {
                mac.world.grant("first");
            }
        });
        for _ in 0..RUNS_OF_EACH_PROGRAM {
            assert!(mac.starts(&[&too_long]).ended().status.is_err());
        }
    });

    assert_eq!(mac.world.lines_of_the_record().len(), LINES_KEPT);
    let lines = mac.world.first_lines();
    let let_through = lines.iter().filter(|line| line.refused.is_none()).count();
    let too_long = lines
        .iter()
        .filter(|line| line.refused == Some(Refusal::DeviceNotAsked))
        .count();
    assert_eq!(
        (let_through, too_long),
        (RUNS_OF_EACH_PROGRAM, RUNS_OF_EACH_PROGRAM)
    );
}
