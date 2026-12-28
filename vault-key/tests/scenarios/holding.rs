#![cfg(test)]

use crate::support::{key_entry, no_service, World};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::protocol::{Answer, Ask, Why};

const TIME_TO_END: Duration = Duration::from_secs(10);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);

fn two_keys() -> [String; 2] {
    [
        key_entry("measuring-1", "https://localhost:1/v1/", "x-api-key"),
        key_entry("records", "https://localhost:1/records/", "sigv4"),
    ]
}

fn open(name: &str) -> Ask {
    Ask::Open {
        name: name.to_owned(),
    }
}

fn has_ended_within_its_time(held: &JoinHandle<()>) -> bool {
    let deadline = Instant::now() + TIME_TO_END;
    while !held.is_finished() && Instant::now() < deadline {
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
    held.is_finished()
}

#[test]
fn the_keys_of_a_hold_stay_open_470_minutes_and_a_run_after_481_asks_for_presence() {
    let world = World::with_keys(&two_keys());
    let held = world.start_holding(no_service());

    world.set_minutes_after_the_start(470);
    let within = world.ask(&open("measuring-1"));
    let prompts_within = world.prompts().len();
    world.set_minutes_after_the_start(481);
    assert!(has_ended_within_its_time(&held));
    world.start_agent_after(held, no_service());
    let after = world.ask(&open("measuring-1"));

    assert_eq!(within, Answer::Opened);
    assert_eq!(prompts_within, 0);
    assert_eq!(after, Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn the_window_of_a_hold_has_the_length_that_the_settings_file_gave_when_it_opened() {
    let world = World::with_keys(&two_keys());
    world.set_key_minutes(60);
    let held = world.start_holding(no_service());
    world.set_key_minutes(600);

    world.set_minutes_after_the_start(59);
    let within = world.ask(&open("measuring-1"));
    let prompts_within = world.prompts().len();
    world.set_minutes_after_the_start(61);
    assert!(has_ended_within_its_time(&held));
    world.start_agent_after(held, no_service());
    let after = world.ask(&open("measuring-1"));

    assert_eq!(within, Answer::Opened);
    assert_eq!(prompts_within, 0);
    assert_eq!(after, Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_hold_that_no_program_spoke_to_ends_with_its_window() {
    let world = World::with_keys(&two_keys());
    let held = world.start_holding(no_service());

    world.set_minutes_after_the_start(481);

    assert!(has_ended_within_its_time(&held));
}

#[test]
fn a_hold_whose_window_ended_while_a_run_goes_on_refuses_to_open_and_asks_no_presence() {
    let world = World::with_keys(&two_keys());
    world.start_holding(no_service());
    let _going = world.grant("measuring-1");

    world.set_minutes_after_the_start(481);
    let answer = world.ask(&open("measuring-1"));

    assert_eq!(
        answer,
        Answer::Refused {
            why: Why::KeysNotOpen
        }
    );
    assert_eq!(world.prompts(), Vec::<String>::new());
}
