#![cfg(test)]

use crate::asking_that_goes_on::{
    answer_with_the_login_at, line_with_the_error, EVENT_OF_THE_APPROVAL, EVENT_OF_THE_TURN, PAGE,
};
use crate::run_that_asks::{as_always, ConnectedMac, LINE_OF_ANOTHER_RUN};
use crate::server_of_the_tests::{Doing, StateOfAnApproval};
use crate::support::{when, Reply};
use std::fs::File;
use std::thread;
use std::time::{Duration, Instant};

const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(400);
const MOST_TIME_OF_A_WITHDRAWAL: Duration = Duration::from_secs(5);
const LEAST_TIME_WITHOUT_AN_ANSWER: Duration = Duration::from_secs(20);
const MOST_TIME_WITHOUT_AN_ANSWER: Duration = Duration::from_secs(25);

fn minutes_of_each_question(mac: &ConnectedMac) -> Vec<u64> {
    mac.approvals()
        .iter()
        .map(|approval| approval.question_of_a_login().minutes)
        .collect()
}

fn press_yes_for_the_login(mac: &ConnectedMac) {
    mac.answer_at(&[PAGE], &answer_with_the_login_at(PAGE));
}

#[test]
fn two_askings_for_one_page_have_questions_with_different_nonces() {
    let mac = ConnectedMac::new();

    mac.asks_a_device_for_the_login_of(PAGE);
    mac.asks_a_device_for_the_login_of(PAGE);

    let nonces: Vec<String> = mac
        .approvals()
        .iter()
        .map(|approval| approval.question_of_a_login().nonce)
        .collect();
    assert_eq!(nonces.len(), 2);
    assert_ne!(nonces[0], nonces[1]);
}

#[test]
fn a_question_holds_the_login_minutes_of_the_settings_file() {
    let mac = ConnectedMac::new();
    for minutes in [1, 60, 480] {
        mac.world
            .write_the_settings(&format!(r#"{{"loginMinutes":{minutes}}}"#));

        mac.asks_a_device_for_the_login_of(PAGE);
    }

    assert_eq!(minutes_of_each_question(&mac), [1, 60, 480]);
}

#[test]
fn a_question_holds_the_login_minutes_that_were_set_while_the_asking_waited_for_its_turn() {
    let mac = ConnectedMac::new();
    mac.world.write_the_settings(r#"{"loginMinutes":5}"#);
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut asking = mac.presses_the_icon_on(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);
    mac.world.write_the_settings(r#"{"loginMinutes":60}"#);

    mac.press_yes();
    mac.until_an_approval_of(&[PAGE]);

    run.ended().succeeded();
    assert_eq!(mac.approvals()[1].question_of_a_login().minutes, 60);
    asking.withdrawn();
}

#[test]
fn login_minutes_out_of_range_end_an_asking_before_it_sends_a_request() {
    let mac = ConnectedMac::new();
    let settings_file = mac.world.places().settings_file;
    let last_line = line_with_the_error(
        "minutes-out-of-range",
        &format!(
            "설정 파일의 loginMinutes에 1에서 480 사이의 정수를 적어 주세요: {}",
            settings_file.display()
        ),
    );
    for minutes in ["0", "481", "1.5", r#""60""#] {
        mac.world
            .write_the_settings(&format!(r#"{{"loginMinutes":{minutes}}}"#));

        let ended = mac.presses_the_icon_on(PAGE).ended();

        assert_eq!(ended.last_line.as_ref(), Some(&last_line), "{minutes}");
        assert_eq!(ended.faults, Vec::<String>::new());
    }
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn an_asking_asks_twice_with_two_questions_when_no_answer_comes_and_then_ends() {
    let mac = ConnectedMac::new();
    mac.server.does(|_request| Doing::Held);
    let pressed_at = Instant::now();

    let ended = mac.presses_the_icon_on(PAGE).ended();

    let since_the_press = pressed_at.elapsed();
    ended.assert_it_ended_with("server-not-reached");
    let (first_at, nonces) = mac.server.with(|kept| {
        let nonces: Vec<String> = kept
            .received
            .iter()
            .map(|received| received.question_of_a_login().nonce)
            .collect();
        (kept.received[0].at, nonces)
    });
    assert!(
        since_the_press >= LEAST_TIME_WITHOUT_AN_ANSWER,
        "{since_the_press:?}"
    );
    assert!(first_at.elapsed() < MOST_TIME_WITHOUT_AN_ANSWER);
    assert_eq!(nonces.len(), 2);
    assert_ne!(nonces[0], nonces[1]);
    assert_eq!(ended.events, Vec::<String>::new());
}

#[test]
fn an_asking_asks_for_the_state_once_after_10_minutes_and_ends() {
    let mac = ConnectedMac::new();
    mac.server.does(|request| {
        if request.method == "GET" {
            Doing::Instead(Reply::of(200, r#"{"state":"waits","answer":null}"#))
        } else {
            Doing::AsAlways
        }
    });
    let asking = mac.presses_the_icon_on(PAGE);
    when(|| mac.server.count_of("GET") > 0);

    mac.world.set_seconds_after_the_start(599);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(asking.goes_on());
    let before = mac.server.count_of("GET");
    mac.world.set_minutes_after_the_start(10);

    asking.ended().assert_it_ended_with("device-did-not-answer");
    let after = mac.server.count_of("GET") - before;
    assert!((1..=2).contains(&after), "{after}");
}

#[test]
fn an_asking_of_a_mac_whose_clock_is_ahead_gets_its_login() {
    let mac = ConnectedMac::new();
    mac.server
        .with(|kept| kept.is_behind_by = Duration::from_secs(600));

    mac.is_given_the_login_for(PAGE);

    assert!(mac.is_connected());
}

#[test]
fn an_asking_withdraws_the_approval_that_an_asking_before_it_left() {
    let mac = ConnectedMac::new();
    let another_page = "https://pay.shop.example.com";
    mac.server.does(|_request| Doing::DoneAndHeld);
    let left = mac.presses_the_icon_on(another_page);
    mac.until_an_approval_of(&[another_page]);
    left.withdrawn();
    mac.server.does(as_always);

    mac.is_given_the_login_for(PAGE);

    let withdrawn: Vec<bool> = mac
        .approvals()
        .iter()
        .map(|approval| approval.is_withdrawn)
        .collect();
    assert_eq!(withdrawn, [true, true]);
    assert_eq!(mac.server.count_of("POST"), 3);
}

#[test]
fn an_asking_adds_its_approval_after_that_of_the_run_before_it_was_given() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut asking = mac.presses_the_icon_on(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);
    assert_eq!(mac.server.count_of("POST"), 1);

    mac.press_yes();
    press_yes_for_the_login(&mac);

    run.ended().succeeded();
    let ended = asking.ended();
    ended.assert_it_gave_the_login();
    assert_eq!(ended.events, [EVENT_OF_THE_TURN, EVENT_OF_THE_APPROVAL]);
    assert_eq!(mac.server.names_of_each_question(), [["first"], [PAGE]]);
}

#[test]
fn a_run_waits_for_the_asking_before_it_and_asks_after_its_withdrawal() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    let mut run = mac.starts(&["first"]);
    run.until_it_told(LINE_OF_ANOTHER_RUN);
    assert_eq!(mac.server.count_of("POST"), 1);

    asking.withdrawn();
    mac.press_yes_at(&["first"]);

    let ended = run.ended();
    ended.succeeded();
    let lines_of_waiting = ended
        .lines
        .iter()
        .filter(|line| *line == LINE_OF_ANOTHER_RUN);
    assert_eq!(lines_of_waiting.count(), 1);
    assert!(mac.approvals()[0].is_withdrawn);
}

#[test]
fn an_asking_whose_turn_does_not_come_ends_after_10_minutes_without_a_request() {
    let mac = ConnectedMac::new();
    let turn = File::create(mac.world.places().turn_file).unwrap();
    turn.lock().unwrap();
    let mut asking = mac.presses_the_icon_on(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);

    mac.world.set_seconds_after_the_start(599);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(asking.goes_on());
    mac.world.set_minutes_after_the_start(10);

    let ended = asking.ended();
    assert_eq!(
        ended.last_line,
        Some(line_with_the_error(
            "device-not-asked",
            "이 Mac의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요",
        ))
    );
    assert_eq!(ended.events, [EVENT_OF_THE_TURN]);
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn two_askings_of_one_page_are_given_by_one_approval() {
    let mac = ConnectedMac::new();
    let first = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    let mut second = mac.presses_the_icon_on(PAGE);
    second.until_it_told(EVENT_OF_THE_TURN);

    press_yes_for_the_login(&mac);

    first.ended().assert_it_gave_the_login();
    second.ended().assert_it_gave_the_login();
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn a_held_login_is_given_while_a_run_waits_for_its_approval() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);

    let ended = mac.presses_the_icon_on(PAGE).ended();

    ended.assert_it_gave_the_login();
    assert_eq!(ended.events, Vec::<String>::new());
    assert_eq!(mac.names_that_wait(), ["first"]);
    run.cut();
}

#[test]
fn an_asking_ends_when_the_connection_ended_while_it_waited_for_its_turn() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut asking = mac.presses_the_icon_on(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);

    mac.server.with(|kept| kept.device_is_ended = true);

    assert!(run.ended().status.is_err());
    asking.ended().assert_it_ended_with("not-connected");
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn an_asking_withdrawn_before_it_knows_its_approval_leaves_it_to_the_next_request_of_the_mac() {
    let mac = ConnectedMac::new();
    mac.server.does(|_request| Doing::DoneAndHeld);
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    let input_ended_at = Instant::now();
    let ended = asking.withdrawn();
    assert!(input_ended_at.elapsed() < MOST_TIME_OF_A_WITHDRAWAL);
    assert!(!ended.has_given_a_login);
    assert_eq!(mac.server.requests().len(), 1);
    assert_eq!(mac.approvals()[0].state, StateOfAnApproval::Waits);
    mac.server.does(as_always);

    mac.is_given(&["first"]);

    assert!(mac.approvals()[0].is_withdrawn);
}
