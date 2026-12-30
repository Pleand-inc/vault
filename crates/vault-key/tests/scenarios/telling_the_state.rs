#![cfg(test)]

use crate::keys_of_devices_in_the_process::words_of_the_state;
use crate::support::{asked, key_entry, no_service, World};
use time::macros::{datetime, time};
use time::OffsetDateTime;
use vault_key::client::{self, State};
use vault_key::protocol::{Answer, Ask, AskedKeys};
use vault_key::state::{words_of_open_asked_keys, words_of_open_keys, WORDS_OF_CLOSED_ASKED_KEYS};

fn a_key() -> [String; 1] {
    [key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]
}

fn open_of_the_key() -> Ask {
    Ask::Open {
        name: String::from("measuring-1"),
    }
}

fn time_of(world: &World) -> OffsetDateTime {
    OffsetDateTime::from(world.now())
}

fn time_in_utc(unix_time: u64) -> OffsetDateTime {
    OffsetDateTime::from_unix_timestamp(i64::try_from(unix_time).unwrap()).unwrap()
}

#[test]
fn keys_opened_at_9_without_key_minutes_are_open_until_17_at_10() {
    let world = World::with_keys(&a_key());
    world.start_agent(no_service());
    world.set_minutes_after_the_start(60);
    assert_eq!(time_of(&world).time(), time!(09:00));
    assert_eq!(world.ask(&open_of_the_key()), Answer::Opened);

    world.set_minutes_after_the_start(120);
    let State::Open {
        window: Some(window),
        ..
    } = client::state(&world.places().socket).unwrap()
    else {
        panic!("the keys are not open");
    };
    let until = time_in_utc(window.unix_time);

    assert_eq!(
        words_of_open_keys(until, time_of(&world)).unwrap(),
        "키가 17:00 까지 열려 있습니다."
    );
}

fn asked_keys_of(world: &World) -> Option<AskedKeys> {
    match client::state(&world.places().socket).unwrap() {
        State::Open {
            window: Some(window),
            ..
        } => window.asked_keys,
        State::Open { window: None, .. }
        | State::Closed
        | State::HeldForALoginAlone
        | State::HeldForARunAlone
        | State::HeldByAProcessThatTakesNoKeys(_)
        | State::HeldByAnOlderProcess => panic!("the keys are not open"),
    }
}

#[test]
fn asked_keys_that_a_code_opened_at_9_are_open_until_9_15_and_then_closed() {
    let world = World::with_keys(&a_key().map(|key| asked(&key)));
    world.set_minutes_after_the_start(60);
    world.start_holding(no_service());

    world.set_minutes_after_the_start(70);
    let Some(AskedKeys::OpenUntil { unix_time }) = asked_keys_of(&world) else {
        panic!("the asked keys are not open");
    };
    let until = time_in_utc(unix_time);
    let words = words_of_open_asked_keys(until, time_of(&world)).unwrap();
    world.set_minutes_after_the_start(80);

    assert_eq!(words, "중요한 키는 09:15 까지 열려 있습니다.");
    assert_eq!(asked_keys_of(&world), Some(AskedKeys::Closed));
    assert!(WORDS_OF_CLOSED_ASKED_KEYS.contains("중요한 키는 닫혔습니다"));
    assert!(!WORDS_OF_CLOSED_ASKED_KEYS.contains("쓸 때마다"));
    assert!(WORDS_OF_CLOSED_ASKED_KEYS.contains("새 코드"));
}

#[test]
fn asked_keys_where_a_presence_opened_the_keys_are_not_told() {
    let world = World::with_keys(&a_key().map(|key| asked(&key)));
    world.start_agent(no_service());
    assert_eq!(world.ask(&open_of_the_key()), Answer::Opened);

    assert_eq!(asked_keys_of(&world), None);
}

#[test]
fn a_window_that_ends_on_another_day_is_told_with_its_date() {
    let world = World::with_keys(&a_key());
    world.set_key_minutes(1440);
    world.start_agent(no_service());
    world.set_the_time(datetime!(2026-12-21 09:00 UTC));
    assert_eq!(world.ask(&open_of_the_key()), Answer::Opened);

    world.set_the_time(datetime!(2026-12-21 10:00 UTC));

    assert_eq!(
        words_of_the_state(&world),
        ["키가 2026-12-22 09:00 까지 열려 있습니다."]
    );
}

#[test]
fn asked_keys_that_a_code_opened_until_another_day_are_told_with_its_date_after_the_window() {
    let world = World::with_keys(&a_key().map(|key| asked(&key)));
    world.write_the_settings(r#"{"keyMinutes":1440,"askedMinutes":480}"#);
    world.set_the_time(datetime!(2026-12-21 20:00 UTC));
    world.start_holding(no_service());

    world.set_the_time(datetime!(2026-12-21 20:10 UTC));

    assert_eq!(
        words_of_the_state(&world),
        [
            "키가 2026-12-22 20:00 까지 열려 있습니다.",
            "중요한 키는 2026-12-22 04:00 까지 열려 있습니다."
        ]
    );
}

#[test]
fn keys_whose_window_ended_while_a_run_goes_on_are_closed_without_a_presence() {
    let world = World::with_keys(&a_key());
    world.start_agent(no_service());
    let _going = world.grant("measuring-1");

    world.set_minutes_after_the_start(481);
    let state = client::state(&world.places().socket).unwrap();

    assert!(matches!(state, State::Closed));
    assert_eq!(world.prompts().len(), 1);
}
