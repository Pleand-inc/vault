#![cfg(test)]

use crate::command_that_goes_on::Command;
use crate::mac_that_follows::{ok_of_the_service, MacThatFollows, OfAnOwner};
use crate::standing::{answer_and_time_while_closed, answer_to_wait_for_the_keys, standing_of};
use crate::support::{service, when, Reply, Service, SurroundingsOfARun};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;
use vault_key::client::{self, State};

const TIME_OF_A_REFUSAL: Duration = Duration::from_secs(5);

impl MacThatFollows {
    fn with_an_hour_for_the_company(service: &Service) -> Self {
        let mac = Self::for_the(service);
        mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
        mac
    }

    fn with_a_command_on_panel_for_this_use(service: &Service) -> (Self, Command) {
        let mac = Self::for_the(service);
        mac.person_follows(&OfAnOwner::with_each_use());
        let command = mac.starts_a_command_with(&["panel"]);
        assert_eq!(mac.world().prompts().len(), 1);
        mac.is_after(9 * 60);
        (mac, command)
    }

    fn lets_a_code_end_the_process(&self) -> bool {
        let (told, _told_of_the_test) = mpsc::channel();
        let surroundings = SurroundingsOfARun {
            start: || Ok(()),
            told,
        };
        client::end_an_older_process_at(&self.world().places().socket, &surroundings).unwrap()
    }
}

fn is_sent_on(command: &Command, service: &Service) -> bool {
    let answer = command.at.sends();
    let is_answered = answer.is_some_and(|got| got.status == 200);
    assert_eq!(is_answered, !service.received_nothing());
    is_answered
}

fn is_refused_for_closed_keys(command: &Command, service: &Service) {
    let got = command.at.sends().unwrap();
    assert_eq!(got.status, 403);
    assert!(got.text().contains("키가 닫혔습니다"));
    assert!(service.received_nothing());
}

#[test]
fn a_run_is_served_until_the_first_of_its_keys_ends() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::with_an_hour_for_the_company(&service);
    let command = mac.starts_a_command_with(&["first", "ledger"]);

    mac.is_after(59);
    assert!(is_sent_on(&command, &service));
    mac.is_after(61);
    is_refused_for_closed_keys(&command, &service);
    command.ends();
}

#[test]
fn a_run_keeps_its_end_when_its_key_is_opened_anew() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::with_an_hour_for_the_company(&service);
    let command = mac.starts_a_command_with(&["first"]);
    mac.is_after(120);
    mac.asks_for_a_presence_for("ledger");

    mac.is_after(9 * 60);

    is_refused_for_closed_keys(&command, &service);
    mac.asks_nobody_for(&["first"]);
    command.ends();
}

#[test]
fn an_answer_that_goes_on_when_the_period_ends_reaches_the_command_whole() {
    let service = service(|_request| Reply {
        parts: ["one ", "two ", "three"].map(Vec::from).to_vec(),
        pause: Duration::from_millis(400),
        ..Reply::of(200, "")
    });
    let mac = MacThatFollows::for_the(&service);
    mac.both_follow(&OfAnOwner::with_usual(1, "hour"));
    let command = mac.starts_a_command_with(&["first"]);
    let at = command.at.clone();
    let answer = thread::spawn(move || at.sends().unwrap().text());
    service.received();

    mac.is_after(61);

    assert_eq!(answer.join().unwrap(), "one two three");
    command.ends();
}

#[test]
fn a_command_with_a_key_for_each_use_is_served_until_it_ends() {
    let service = service(ok_of_the_service);
    let (_mac, command) = MacThatFollows::with_a_command_on_panel_for_this_use(&service);
    let left_behind = command.at.clone();

    assert!(is_sent_on(&command, &service));
    command.ends();

    assert!(left_behind.sends().is_none());
    assert!(service.received_nothing());
}

#[test]
fn a_code_takes_the_place_of_a_process_that_serves_a_key_for_each_use_alone() {
    let service = service(ok_of_the_service);
    let (mac, command) = MacThatFollows::with_a_command_on_panel_for_this_use(&service);
    assert!(matches!(mac.state(), State::HeldForARunAlone));

    assert!(mac.lets_a_code_end_the_process());
    mac.takes_a_code();

    assert!(matches!(mac.state(), State::Open { .. }));
    assert!(!is_sent_on(&command, &service));
    command.ends();
}

#[test]
fn a_process_whose_only_open_key_is_an_approved_one_stays_beside_a_code() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(1, "hour").and_important(1, "day"));
    mac.asks_for_a_presence_for("panel");

    mac.is_after(120);

    assert!(!mac.lets_a_code_end_the_process());
    mac.asks_nobody_for(&["panel"]);
}

#[test]
fn a_standing_address_leaves_a_run_with_a_key_for_each_use_and_a_lock_ends_it() {
    let service = service(ok_of_the_service);
    let (mac, command) = MacThatFollows::with_a_command_on_panel_for_this_use(&service);

    let (stood, watch) = standing_of(mac.world(), &["first"], &service);
    watch.until_it_stands();
    assert_eq!(mac.world().prompts().len(), 2);
    assert_eq!(stood.send_with_the_token("/v1/models").unwrap().status, 200);
    service.received();
    assert!(is_sent_on(&command, &service));
    stood.end_by_a_signal(mac.world());
    mac.mac.lock();

    assert!(!is_sent_on(&command, &service));
    command.ends();
}

#[test]
fn a_run_with_a_key_for_each_use_ends_with_the_period_of_another_of_its_keys() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::for_the(&service);
    mac.follows(
        &OfAnOwner::with_each_use(),
        &OfAnOwner::with_usual(1, "hour"),
    );
    let command = mac.starts_a_command_with(&["ledger", "panel"]);
    assert_eq!(mac.world().prompts().len(), 2);

    mac.is_after(61);

    is_refused_for_closed_keys(&command, &service);
    command.ends();
}

#[test]
fn the_end_of_the_key_of_a_standing_address_asks_for_presence_and_closes_no_other_key() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::for_the(&service);
    mac.follows(
        &OfAnOwner::with_important(1, "day"),
        &OfAnOwner::with_usual(1, "hour"),
    );
    mac.asks_for_a_presence_for("panel");
    let (stood, watch) = standing_of(mac.world(), &["ledger"], &service);
    watch.until_it_stands();
    mac.world().hold_the_next_prompts();

    mac.is_after(61);
    when(|| mac.world().prompts().len() == 2);
    let (answer, elapsed) = answer_and_time_while_closed(&stood);
    mac.world().let_the_held_prompts_end();
    watch.until_it_stands();

    assert_eq!(answer, Some(answer_to_wait_for_the_keys()));
    assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
    assert_eq!(stood.send_with_the_token("/v1/after").unwrap().status, 200);
    assert_eq!(service.received().target, "/v1/after");
    let prompts = mac.world().prompts();
    assert_eq!(prompts.len(), 2);
    assert!(prompts[1].contains("ledger"), "{prompts:?}");
    mac.asks_nobody_for(&["panel"]);
}

#[test]
fn a_standing_address_asks_again_at_the_first_end_of_its_keys() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::with_an_hour_for_the_company(&service);
    let (_stood, watch) = standing_of(mac.world(), &["first", "ledger"], &service);
    watch.until_it_stands();

    mac.is_after(61);
    watch.until_it_stands();

    assert_eq!(mac.world().prompts().len(), 2);
}

#[test]
fn a_standing_address_on_the_keys_of_a_code_asks_for_a_presence_at_the_end_of_its_key() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::with_an_hour_for_the_company(&service);
    mac.takes_a_code();
    let (stood, watch) = standing_of(mac.world(), &["ledger"], &service);
    watch.until_it_stands();
    assert_eq!(mac.world().prompts(), Vec::<String>::new());

    mac.is_after(61);
    watch.until_it_stands();

    assert_eq!(mac.world().prompts().len(), 1);
    assert_eq!(stood.send_with_the_token("/v1/models").unwrap().status, 200);
    mac.asks_nobody_for(&["first"]);
}
