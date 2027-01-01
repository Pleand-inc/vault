#![cfg(test)]

use crate::permissions_that_are_kept::is_of_a_look;
use crate::run_that_asks::{ConnectedMac, EndedRun};
use crate::server_of_the_tests::{answer_from_a_vault, Doing, StateOfAnApproval};
use crate::support::names_of;
use vault_key::client;
use vault_key::record::Refusal;

const MESSAGE_OF_A_LOCKED_SCREEN: &str = "키를 열지 못했습니다. 이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.";

fn lock_the_screen_at_the_next(method: &'static str, mac: &ConnectedMac) {
    let screen = mac.screen.clone();
    mac.server.does(move |request| {
        if request.method == method && !is_of_a_look(request) {
            screen.locks();
        }
        Doing::AsAlways
    });
}

fn press_yes_and_lock_the_screen_after(uses_of_a_key: u32, mac: &ConnectedMac) {
    mac.until_an_approval_of(&["first"]);
    let screen = mac.screen.clone();
    let vault = mac.vault_of_the_device();
    mac.server.with(move |kept| {
        let question = kept.waiting().unwrap().question();
        kept.answer_with(&answer_from_a_vault(&question, &vault));
        kept.does_from_now_on(move |request| {
            if request.method == "GET" {
                screen.locks_after(uses_of_a_key);
            }
            Doing::AsAlways
        });
    });
}

fn assert_it_ended_for_the_lock_alone(mac: &ConnectedMac, ended: &EndedRun) {
    ended.failed_with(MESSAGE_OF_A_LOCKED_SCREEN);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert!(mac.is_connected());
    let last_line = mac.world.first_lines().pop().unwrap();
    assert_eq!(last_line.refused, Some(Refusal::ScreenLocked));
}

#[test]
fn a_run_sends_nothing_when_the_screen_is_locked_at_its_start_or_before_its_first_signature() {
    for uses_before_the_lock in [0, 1] {
        let mac = ConnectedMac::new();
        mac.screen.locks_after(uses_before_the_lock);

        let ended = mac.starts(&["first"]).ended();

        assert_it_ended_for_the_lock_alone(&mac, &ended);
        assert_eq!(ended.lines, Vec::<String>::new());
        assert_eq!(mac.server.requests(), Vec::<String>::new());
    }
}

#[test]
fn a_run_after_the_unlock_asks_a_device() {
    let mac = ConnectedMac::new();
    mac.screen.locks();
    mac.starts(&["first"])
        .ended()
        .failed_with(MESSAGE_OF_A_LOCKED_SCREEN);

    mac.screen.unlocks();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);

    assert!(mac.is_connected());
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    run.cut();
}

#[test]
fn a_run_of_open_keys_asks_nobody_while_the_screen_is_locked() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    let requests = mac.server.requests();
    mac.screen.locks();

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.server.requests(), requests);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_that_waits_ends_at_a_lock_and_leaves_its_approval_waiting() {
    let mac = ConnectedMac::new();
    lock_the_screen_at_the_next("GET", &mac);

    let ended = mac.starts(&["first"]).ended();

    assert_it_ended_for_the_lock_alone(&mac, &ended);
    let states = mac.server.requests_about_approvals();
    let states = states.iter().filter(|line| line.starts_with("GET"));
    assert_eq!(states.count(), 1);
    assert_eq!(mac.server.count_of("DELETE"), 0);
    assert_eq!(mac.names_that_wait(), ["first"]);
}

#[test]
fn a_run_ends_at_a_lock_before_it_withdraws_the_approval_of_a_run_before_it() {
    let mac = ConnectedMac::new();
    mac.leave_an_approval_of(&["second"]);
    lock_the_screen_at_the_next("POST", &mac);

    let ended = mac.starts(&["first"]).ended();

    assert_it_ended_for_the_lock_alone(&mac, &ended);
    assert_eq!(mac.server.count_of("POST"), 2);
    assert_eq!(mac.server.count_of("DELETE"), 0);
    assert_eq!(mac.names_that_wait(), ["second"]);
}

#[test]
fn a_run_that_read_its_answer_ends_at_a_lock_before_it_opens_it() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    press_yes_and_lock_the_screen_after(0, &mac);

    let ended = run.ended();

    assert_it_ended_for_the_lock_alone(&mac, &ended);
    assert_eq!(mac.server.count_of("DELETE"), 0);
    assert!(matches!(
        client::state(&mac.world.places().socket),
        Ok(client::State::Closed)
    ));
}

#[test]
fn a_run_that_opened_its_answer_starts_its_command_at_a_lock_before_the_removal() {
    let mac = ConnectedMac::new();
    let run = mac.starts_a_script(names_of(&["first"]), "exit 7");
    press_yes_and_lock_the_screen_after(1, &mac);

    let ended = run.ended();

    assert_eq!(ended.status, Ok(7));
    assert!(ended.started.exists());
    assert_eq!(mac.server.count_of("DELETE"), 0);
    let state = mac.approvals()[0].state.clone();
    assert!(matches!(state, StateOfAnApproval::Given(_)));
}
