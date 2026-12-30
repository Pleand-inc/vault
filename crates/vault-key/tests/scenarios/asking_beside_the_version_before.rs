#![cfg(test)]

use crate::key_of_a_device::{handed, key_from_a_device};
use crate::process_of_the_version_before::{ProcessOfTheVersionBefore, WhenToldToClose};
use crate::run_that_asks::{ConnectedMac, EndedRun, EACH_USE};
use crate::support::{names_of, when};
use std::time::{Duration, Instant};
use vault_key::news::News;

const MINUTES_THAT_IT_TAKES: &str = r#"{"minutes":480}"#;
const MINUTES_THAT_IT_DOES_NOT_TAKE: &str = r#"{"minutes":43200}"#;
const MESSAGE_OF_A_PROCESS_THAT_GOES_ON: &str =
    "업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.";

fn mac_with_second_open_in(
    when_told_to_close: WhenToldToClose,
) -> (ConnectedMac, ProcessOfTheVersionBefore) {
    let mac = ConnectedMac::new();
    let before = ProcessOfTheVersionBefore::starts_in(&mac.world, when_told_to_close);
    mac.world.take(vec![handed(key_from_a_device(
        "second",
        &mac.address_of_the_keys,
    ))]);
    (mac, before)
}

fn run_that_is_given(mac: &ConnectedMac, times: &[(&str, &str)]) -> EndedRun {
    let names: Vec<&str> = times.iter().map(|(name, _)| *name).collect();
    let run = mac.starts(&names);
    mac.press_yes_that_opens_for(times);
    run.ended()
}

#[test]
fn a_time_that_the_version_before_does_not_take_ends_it_and_the_run_goes_on_with_its_approval() {
    for opens_for in [MINUTES_THAT_IT_DOES_NOT_TAKE, EACH_USE] {
        let (mac, before) = mac_with_second_open_in(WhenToldToClose::Ends);

        let ended = run_that_is_given(&mac, &[("first", opens_for)]);

        ended.succeeded();
        assert_eq!(ended.lines.len(), 2, "{:?}", ended.lines);
        assert_eq!(ended.lines[1], News::KeysClosedByTheUpdate.to_string());
        when(|| before.has_ended());
        assert_eq!(mac.approvals().len(), 1, "{opens_for}");
        assert!(mac.asks_a_device_for(names_of(&["second"])));
    }
}

#[test]
fn a_key_with_minutes_beside_one_for_each_use_is_still_open_after_the_version_before_ended() {
    let (mac, before) = mac_with_second_open_in(WhenToldToClose::Ends);

    let times = [("first", MINUTES_THAT_IT_TAKES), ("third", EACH_USE)];
    run_that_is_given(&mac, &times).succeeded();

    when(|| before.has_ended());
    assert_eq!(mac.approvals().len(), 1);
    assert!(!mac.asks_a_device_for(names_of(&["first"])));
}

#[test]
fn the_version_before_goes_on_with_a_time_that_it_takes() {
    let (mac, before) = mac_with_second_open_in(WhenToldToClose::Ends);

    let ended = run_that_is_given(&mac, &[("first", MINUTES_THAT_IT_TAKES)]);

    ended.succeeded();
    assert!(!ended
        .lines
        .contains(&News::KeysClosedByTheUpdate.to_string()));
    assert!(!mac.asks_a_device_for(names_of(&["second"])));
    assert!(!before.has_ended());
}

#[test]
fn a_run_gives_up_within_15_seconds_on_the_version_before_that_goes_on() {
    let (mac, before) = mac_with_second_open_in(WhenToldToClose::GoesOn);
    let run = mac.starts(&["first"]);
    mac.press_yes_that_opens_for(&[("first", MINUTES_THAT_IT_DOES_NOT_TAKE)]);
    let pressed_at = Instant::now();

    let ended = run.ended();

    assert!(pressed_at.elapsed() < Duration::from_secs(15));
    ended.failed_with(MESSAGE_OF_A_PROCESS_THAT_GOES_ON);
    assert!(!before.has_ended());
}
