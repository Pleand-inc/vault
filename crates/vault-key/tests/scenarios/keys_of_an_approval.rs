#![cfg(test)]

use crate::key_of_a_device::{key_from_a_device, value_from_a_device};
use crate::keys_of_devices_in_the_process::words_of_the_state;
use crate::run_that_asks::ConnectedMac;
use crate::standing::standing_of;
use crate::support::{names_in, names_of, service, value_of, Recorded, Reply};
use time::macros::datetime;
use vault_key::protocol::{Act, Answer, Ask, Names};

const MINUTES_OF_A_DAY: u64 = 24 * 60;
const MINUTES_OF_9_HOURS: u64 = 540;
const SENDS_ONE_REQUEST: &str =
    r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#;

fn first() -> Names {
    names_of(&["first"])
}

fn third() -> Names {
    names_of(&["third"])
}

fn records() -> Names {
    names_in("production", &["records"])
}

fn stand_opens_the_keys(mac: &ConnectedMac) {
    let opening = Ask::OpenFor {
        act: Act::Stand,
        names: first(),
        program: None,
    };
    assert_eq!(mac.world.ask(&opening), Answer::Opened);
}

fn assert_it_asks_from(mac: &ConnectedMac, names: &Names, (before, after): (u64, u64)) {
    mac.world.set_minutes_after_the_start(before);
    assert!(!mac.asks_a_device_for(names.clone()), "after {before}");
    mac.world.set_minutes_after_the_start(after);
    assert!(mac.asks_a_device_for(names.clone()), "after {after}");
}

#[test]
fn a_run_asks_nobody_within_the_minutes_of_a_key_and_a_device_after_them() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    assert_it_asks_from(&mac, &first(), (470, 481));

    let mac = ConnectedMac::new();
    mac.is_given_the_asked_key();
    assert_it_asks_from(&mac, &records(), (14, 16));
}

#[test]
fn the_minutes_of_a_key_are_those_of_its_question() {
    let mac = ConnectedMac::new();
    mac.world.write_the_settings(r#"{"keyMinutes":60}"#);
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    mac.world.write_the_settings(r#"{"keyMinutes":600}"#);
    mac.press_yes();
    run.ended().succeeded();
    assert_it_asks_from(&mac, &first(), (59, 61));

    let mac = ConnectedMac::new();
    mac.world.write_the_settings(r#"{"askedMinutes":5}"#);
    let run = mac.starts_the_asked_key();
    mac.until_an_approval_of(&["records"]);
    mac.world.write_the_settings(r#"{"askedMinutes":60}"#);
    mac.press_yes();
    run.ended().succeeded();
    assert_it_asks_from(&mac, &records(), (4, 6));
}

#[test]
fn the_minutes_of_an_answer_count_in_the_place_of_those_of_its_question() {
    let mac = ConnectedMac::new();
    mac.world
        .write_the_settings(r#"{"keyMinutes":60,"askedMinutes":5}"#);
    let of_first = mac.starts(&["first"]);
    mac.press_yes_that_opens_for(&[("first", r#"{"minutes":43200}"#)]);
    of_first.ended().succeeded();
    let of_records = mac.starts_the_asked_key();
    mac.press_yes_that_opens_for(&[("records", r#"{"minutes":60}"#)]);
    of_records.ended().succeeded();

    assert_it_asks_from(&mac, &records(), (59, 61));
    assert_it_asks_from(
        &mac,
        &first(),
        (29 * MINUTES_OF_A_DAY, 31 * MINUTES_OF_A_DAY),
    );
}

#[test]
fn a_key_that_an_answer_opens_for_3650_days_is_open_until_that_date() {
    let mac = ConnectedMac::new();
    mac.world.set_the_time(datetime!(2026-12-25 09:00 UTC));
    let run = mac.starts(&["first"]);
    mac.press_yes_that_opens_for(&[("first", r#"{"minutes":5256000}"#)]);
    run.ended().succeeded();

    assert_eq!(
        words_of_the_state(&mac.world),
        ["first 키가 2036-12-22 09:00 까지 열려 있습니다."]
    );
}

#[test]
fn the_minutes_in_which_the_mac_slept_count() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.world.set_minutes_after_the_start(MINUTES_OF_9_HOURS);
    assert!(mac.asks_a_device_for(first()));

    let mac = ConnectedMac::new();
    mac.is_given_the_asked_key();
    mac.world.set_minutes_after_the_start(20);
    assert!(mac.asks_a_device_for(records()));
}

#[test]
fn an_approval_opens_neither_another_key_nor_another_environment() {
    let mac = ConnectedMac::new();
    mac.is_given_the_asked_key();

    assert!(mac.asks_a_device_for(first()));
    assert!(mac.asks_a_device_for(names_in("staging", &["records"])));
}

#[test]
fn the_minutes_of_two_approvals_end_each_by_itself() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.world.set_minutes_after_the_start(100);
    mac.is_given(&["second"]);

    mac.world.set_minutes_after_the_start(481);

    assert!(mac.asks_a_device_for(first()));
    assert!(!mac.asks_a_device_for(names_of(&["second"])));
}

#[test]
fn neither_the_end_nor_the_start_of_a_window_moves_the_end_of_an_approved_key() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.world.start_agent_for(&service);
    stand_opens_the_keys(&mac);
    mac.world.set_minutes_after_the_start(100);
    mac.is_given(&["third"]);
    assert_it_asks_from(&mac, &third(), (481, 581));

    let mac = ConnectedMac::for_the(&service);
    mac.is_given(&["third"]);
    mac.world.set_minutes_after_the_start(100);
    stand_opens_the_keys(&mac);
    assert_it_asks_from(&mac, &third(), (470, 481));
}

#[test]
fn a_lock_closes_the_keys_of_an_approval_and_ends_none_that_waits() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.lock();
    assert!(mac.asks_a_device_for(first()));

    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    mac.lock();
    mac.press_yes();
    run.ended().succeeded();
    mac.world.set_minutes_after_the_start(470);
    assert!(!mac.asks_a_device_for(first()));
}

#[test]
fn a_key_of_an_approval_changes_on_the_device_and_serves_with_its_new_value_after_its_minutes() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    let run = mac.starts_a_script(first(), SENDS_ONE_REQUEST);
    mac.press_yes_at(&["first"]);
    run.ended().succeeded();
    let sent = service.received().header("authorization");
    assert_eq!(sent, format!("Bearer {}", value_from_a_device("first")));

    let mut changed = key_from_a_device("first", &mac.address_of_the_keys);
    changed.password = value_of("changed").into();
    mac.starts_a_script(first(), SENDS_ONE_REQUEST)
        .ended()
        .succeeded();
    assert_eq!(service.received().header("authorization"), sent);
    mac.world.set_minutes_after_the_start(481);
    let run = mac.starts_a_script(first(), SENDS_ONE_REQUEST);
    mac.until_an_approval_of(&["first"]);
    mac.press_yes_with(vec![changed]);
    run.ended().succeeded();

    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("changed"))
    );
}

#[test]
fn a_key_of_an_approval_that_the_device_takes_out_serves_for_its_minutes_and_is_then_asked_for() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.is_given(&["first"]);
    let mut without_first = mac.vault_of_the_device();
    without_first.retain(|key| key.name != "first");

    mac.world.set_minutes_after_the_start(60);
    mac.starts_a_script(first(), SENDS_ONE_REQUEST)
        .ended()
        .succeeded();
    let approvals_within_its_minutes = mac.approvals().len();
    mac.world.set_minutes_after_the_start(481);
    let run = mac.starts_a_script(first(), SENDS_ONE_REQUEST);
    mac.until_an_approval_of(&["first"]);
    mac.press_yes_with(without_first);
    let ended = run.ended();

    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_from_a_device("first"))
    );
    assert_eq!(approvals_within_its_minutes, 1);
    assert_eq!(mac.approvals().len(), 2);
    assert!(ended.status.is_err());
    assert!(!ended.started.exists());
    assert!(service.received_nothing());
}

#[test]
fn a_standing_address_on_a_connected_mac_asks_for_a_presence_and_no_device() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.is_given(&["first"]);
    let requests = mac.server.requests();

    let (_stood, watch) = standing_of(&mac.world, &["first"], &service);
    watch.until_it_stands();

    assert_eq!(mac.world.prompts().len(), 1);
    assert_eq!(mac.server.requests(), requests);
}
