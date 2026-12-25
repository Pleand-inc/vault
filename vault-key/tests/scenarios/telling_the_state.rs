#![cfg(test)]

use crate::support::{
    asked, command_of_the_program_at, command_of_vault_key, entries_of, error_of,
    holding_with_its_line, key_entry, no_service, program_whose_presence_marks_a_file, Home, World,
    LINE_OF_OPEN_KEYS,
};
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

    assert_eq!(words, "쓸 때마다 묻는 키는 09:15 까지 열려 있습니다.");
    assert_eq!(asked_keys_of(&world), Some(AskedKeys::Closed));
    assert!(WORDS_OF_CLOSED_ASKED_KEYS.contains("닫혔습니다"));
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
fn a_code_writes_a_second_line_for_a_vault_with_an_asked_key_alone() {
    let without_an_asked_key = Home::with_a_vault();
    let with_an_asked_key = Home::with_a_vault();
    with_an_asked_key
        .world
        .write_vault(&entries_of(&a_key().map(|key| asked(&key))));

    for (home, begins_of_the_lines) in [
        (without_an_asked_key, &["키가 "][..]),
        (with_an_asked_key, &["키가 ", "쓸 때마다 묻는 키는 "]),
    ] {
        let (_holding, _line) = holding_with_its_line(&home);

        let output = command_of_vault_key(&home, &["state"]).output().unwrap();

        let said = String::from_utf8_lossy(&output.stdout).into_owned();
        assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
        assert_eq!(said.lines().count(), begins_of_the_lines.len(), "{said}");
        for (line, begin) in said.lines().zip(begins_of_the_lines) {
            assert!(line.starts_with(begin), "{said}");
            assert!(line.ends_with(" 까지 열려 있습니다."), "{said}");
        }
    }
}

#[test]
fn a_window_that_ends_on_another_day_is_written_with_its_date() {
    let words = words_of_open_keys(
        datetime!(2026-12-22 09:00 UTC),
        datetime!(2026-12-21 10:00 UTC),
    )
    .unwrap();

    assert_eq!(words, "키가 2026-12-22 09:00 까지 열려 있습니다.");
}

#[test]
fn keys_that_no_process_holds_are_closed_with_3_without_a_process_or_a_presence() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);

    let output = command_of_the_program_at(&marking.program, &home, &["state"])
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(3), "{}", error_of(&output));
    assert_eq!(
        String::from_utf8_lossy(&output.stdout),
        "키가 닫혀 있습니다.\n"
    );
    assert!(!home.socket().exists());
    assert!(!marking.asked.exists());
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

#[test]
fn keys_that_a_process_holds_open_end_with_0_and_say_until_when() {
    let home = Home::with_a_vault();
    let (_holding, line) = holding_with_its_line(&home);
    assert_eq!(line, LINE_OF_OPEN_KEYS);

    let output = command_of_vault_key(&home, &["state"]).output().unwrap();

    let said = String::from_utf8_lossy(&output.stdout).into_owned();
    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(said.starts_with("키가 "), "{said}");
    assert!(said.ends_with(" 까지 열려 있습니다.\n"), "{said}");
}
