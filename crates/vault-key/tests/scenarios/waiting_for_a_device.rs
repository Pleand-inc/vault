#![cfg(test)]

use crate::connected_mac::asking_device;
use crate::key_of_a_device::{handed, key_from_a_device};
use crate::permissions_that_are_kept::is_of_a_look;
use crate::run_that_asks::{ConnectedMac, AN_ADDRESS, LINE_OF_ANOTHER_RUN};
use crate::server_of_the_tests::{answer_from_a_vault, Doing, StateOfAnApproval};
use crate::support::{
    names_in, names_of, no_service, time_in, when, Recorded, Reply, SECONDS_AT_THE_START,
};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use std::fs;
use std::mem;
use std::path::Path;
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::client;

const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(400);
const MESSAGE_OF_NO_ANSWER: &str =
    "키를 열지 못했습니다. 10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요.";

fn is_for_the_state(request: &Recorded) -> bool {
    request.method == "GET" && !is_of_a_look(request)
}

fn requests_for_the_state(mac: &ConnectedMac) -> usize {
    mac.server.with(|kept| {
        kept.received
            .iter()
            .filter(|received| is_for_the_state(&received.request))
            .count()
    })
}

#[test]
fn a_run_says_once_which_keys_it_waits_for_with_their_environment() {
    let mac = ConnectedMac::new();
    for (names, waiting, line) in [
        (
            names_of(&["first", "second"]),
            ["first", "second"].as_slice(),
            "first, second의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.",
        ),
        (
            names_in("production", &["records"]),
            &["records"],
            "records (production)의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.",
        ),
    ] {
        let run = mac.starts_a_run_of(names);
        mac.press_yes_at(waiting);
        assert_eq!(run.ended().lines, [line]);
    }
}

#[test]
fn a_run_takes_an_answer_that_comes_after_9_minutes() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    mac.world.set_minutes_after_the_start(9);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(run.goes_on());

    mac.press_yes();
    let pressed_at = Instant::now();

    run.ended().succeeded();
    assert!(pressed_at.elapsed() < Duration::from_secs(5));
}

#[test]
fn a_run_waits_on_through_answers_that_say_nothing_of_its_approval() {
    let mac = ConnectedMac::new();
    let mut held = 2;
    let mut replies = vec![
        Reply::of(200, "no JSON"),
        Reply::of(200, r#"{"state":"unknown","answer":null}"#),
        Reply::of(429, r#"{"reason":"asked-too-often"}"#),
        Reply::of(503, r#"{"reason":"a-service-is-away"}"#),
    ];
    mac.server.does(move |request| {
        if !is_for_the_state(request) {
            return Doing::AsAlways;
        }
        if held > 0 {
            held -= 1;
            return Doing::Held;
        }
        replies.pop().map_or(Doing::AsAlways, Doing::Instead)
    });
    let run = mac.starts(&["first"]);

    mac.press_yes_at(&["first"]);

    run.ended().succeeded();
    assert!(requests_for_the_state(&mac) >= 7);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_whose_server_stays_away_ends_after_10_minutes() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    when(|| requests_for_the_state(&mac) > 0);
    mac.server.does(|_request| Doing::NotReached);
    mac.world.set_seconds_after_the_start(599);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(run.goes_on());
    mac.server.does(|_request| Doing::Held);

    mac.world.set_seconds_after_the_start(600);
    let ended_at = Instant::now();

    run.ended().failed_with(MESSAGE_OF_NO_ANSWER);
    assert!(ended_at.elapsed() < Duration::from_secs(25));
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_takes_an_answer_that_its_last_request_brings() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let vault = mac.vault_of_the_device();
    let given = mac.server.with(move |kept| {
        let approval = kept.waiting().unwrap();
        let answer = approval.answer_that_holds(&answer_from_a_vault(&approval.question(), &vault));
        URL_SAFE_NO_PAD.encode(answer)
    });
    let folder = mac.world.folder.clone();
    let end = SystemTime::UNIX_EPOCH + Duration::from_secs(SECONDS_AT_THE_START + 600);
    mac.server.does(move |request| {
        if !is_for_the_state(request) {
            Doing::AsAlways
        } else if time_in(&folder) >= end {
            Doing::Instead(Reply::of(
                200,
                &format!(r#"{{"state":"given","answer":"{given}"}}"#),
            ))
        } else {
            Doing::Instead(Reply::of(200, r#"{"state":"waits","answer":null}"#))
        }
    });

    mac.world.set_minutes_after_the_start(10);

    run.ended().succeeded();
}

#[test]
fn a_run_on_a_mac_that_slept_takes_the_answer_that_did_not_end_meanwhile() {
    for (awake_after, is_in_time) in [(8, true), (30, false)] {
        let mac = ConnectedMac::new();
        let run = mac.starts(&["first"]);
        mac.until_an_approval_of(&["first"]);
        let vault = mac.vault_of_the_device();
        let folder = mac.world.folder.clone();
        mac.world.set_minutes_after_the_start(5);

        mac.server.with(move |kept| {
            let question = kept.waiting().unwrap().question();
            kept.answer_with(&answer_from_a_vault(&question, &vault));
            wake_after((awake_after, &folder));
        });

        if is_in_time {
            run.ended().succeeded();
        } else {
            run.ended().failed_with(MESSAGE_OF_NO_ANSWER);
        }
    }
}

fn wake_after((minutes, folder): (u64, &Path)) {
    let written = folder.join("clock-of-the-wake");
    let seconds = SECONDS_AT_THE_START + minutes * 60;
    fs::write(&written, seconds.to_string()).unwrap();
    fs::rename(written, folder.join("clock")).unwrap();
}

#[test]
fn a_request_that_the_mac_signed_before_it_slept_ends_neither_the_run_nor_the_connection() {
    let mac = ConnectedMac::new();
    let folder = mac.world.folder.clone();
    let mut has_slept = false;
    mac.server.does(move |request| {
        if is_for_the_state(request) && !mem::replace(&mut has_slept, true) {
            wake_after((8, &folder));
        }
        Doing::AsAlways
    });
    let run = mac.starts(&["first"]);
    when(|| requests_for_the_state(&mac) > 1);

    mac.press_yes();

    run.ended().succeeded();
    assert!(mac.is_connected());
}

#[test]
fn the_process_answers_every_other_program_while_one_run_waits_for_a_device_and_one_for_its_turn() {
    let mac = ConnectedMac::new();
    mac.world.start_agent(no_service());
    mac.world
        .take(vec![handed(key_from_a_device("first", AN_ADDRESS))]);
    let waits = mac.starts(&["second"]);
    mac.until_an_approval_of(&["second"]);
    let mut waits_for_its_turn = mac.starts(&["third"]);
    waits_for_its_turn.until_it_told(LINE_OF_ANOTHER_RUN);

    mac.starts(&["first"]).ended().succeeded();
    assert!(matches!(
        client::state(&mac.world.places().socket),
        Ok(client::State::Open { .. })
    ));
    mac.lock();

    assert_eq!(mac.names_that_wait(), ["second"]);
    waits_for_its_turn.cut();
    waits.cut();
}

#[test]
fn a_run_sends_the_next_request_for_the_state_10_seconds_after_one_without_an_answer() {
    let mac = ConnectedMac::new();
    let mut has_held = false;
    mac.server.does(move |request| {
        if is_for_the_state(request) && !mem::replace(&mut has_held, true) {
            Doing::Held
        } else {
            Doing::AsAlways
        }
    });
    let started_at = Instant::now();
    let run = mac.starts(&["first"]);

    mac.press_yes_at(&["first"]);

    run.ended().succeeded();
    let times: Vec<Instant> = mac.server.with(|kept| {
        kept.received
            .iter()
            .filter(|received| is_for_the_state(&received.request))
            .map(|received| received.at)
            .collect()
    });
    let since_the_start = times[1] - started_at;
    let between = times[1] - times[0];
    assert!(
        since_the_start >= Duration::from_secs(10),
        "{since_the_start:?}"
    );
    assert!(between < Duration::from_secs(13), "{between:?}");
}

#[test]
fn a_signal_withdraws_the_approval_of_a_run_and_ends_it_soon_when_the_server_is_away() {
    for is_away in [false, true] {
        let mac = ConnectedMac::new();
        let run = mac.starts(&["first"]);
        mac.until_an_approval_of(&["first"]);
        when(|| requests_for_the_state(&mac) > 0);
        if is_away {
            mac.server.does(|_request| Doing::Held);
        }
        let signaled_at = Instant::now();

        let ended = run.cut();

        assert!(signaled_at.elapsed() < Duration::from_secs(5));
        assert!(ended.status.is_err());
        assert!(!ended.started.exists());
        assert_eq!(mac.server.count_of("DELETE"), 1);
        assert_eq!(mac.approvals()[0].is_withdrawn, !is_away);
    }
}

#[test]
fn each_request_of_a_run_names_the_person_and_the_asking_device_and_is_signed_by_it() {
    let mac = ConnectedMac::new();

    mac.is_given(&["first"]);

    let requests = mac.server.with(|kept| {
        kept.received
            .iter()
            .map(|received| {
                (
                    received.request.method.clone(),
                    received.request.header("vault-person"),
                    received.request.header("vault-device"),
                    received.status,
                )
            })
            .collect::<Vec<_>>()
    });
    let device = asking_device();
    for (method, status) in [("POST", 201), ("GET", 200), ("DELETE", 200)] {
        assert!(requests.contains(&(
            method.to_owned(),
            device.person.clone(),
            device.device.clone(),
            Some(status)
        )));
    }
    assert!(requests
        .iter()
        .all(|(_, _, _, status)| *status != Some(401)));
}

#[test]
fn the_end_of_an_approval_is_told_by_the_server_before_the_clock_of_the_mac_says_so() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);

    mac.server.with(|kept| {
        kept.waiting().unwrap().state = StateOfAnApproval::Ended;
    });

    run.ended().failed_with(MESSAGE_OF_NO_ANSWER);
}
