#![cfg(test)]

#[path = "scenarios/folder_of_a_test.rs"]
mod folder_of_a_test;

use std::env;
use std::ffi::OsString;
use vault_key::acts::{status_when_a_needed_program_is_found, Failure};
use vault_key::command::{act_of_a_part, act_on_keys, Act};

#[derive(Debug, PartialEq, Eq)]
struct NotFound;

fn status_of(act: Act) -> Result<Result<u8, Failure>, NotFound> {
    status_when_a_needed_program_is_found(act, || Err(NotFound))
}

fn words_of(line: &str) -> Vec<OsString> {
    line.split(' ').map(OsString::from).collect()
}

fn act_of_vault_key(line: &str) -> Act {
    act_on_keys(&words_of(line)).unwrap()
}

fn part(line: &str) -> Act {
    act_of_a_part(&words_of(line)).unwrap().unwrap()
}

#[test]
fn each_act_that_starts_no_program_and_reads_no_input_is_done_when_the_program_is_not_found() {
    let home = folder_of_a_test::new_folder_in(&env::temp_dir(), "acts-");
    env::set_var("HOME", &home);
    env::set_var("VAULT_FILE", home.join("vault.json"));

    let done = ["list", "record", "lock"].map(|line| status_of(act_of_vault_key(line)));
    let state = status_of(act_of_vault_key("state"));
    let removal = status_of(act_of_vault_key("remove records"));
    let lock_of_the_part = status_of(part("lock"));
    folder_of_a_test::remove(&home);

    for status in done.into_iter().chain([lock_of_the_part]) {
        assert_eq!(status.unwrap().unwrap(), 0);
    }
    assert_eq!(state.unwrap().unwrap(), 3);
    assert!(matches!(removal, Ok(Err(Failure::Adding(_)))));
}

#[test]
fn each_act_that_may_start_a_program_is_refused_when_the_program_is_not_found() {
    let of_vault_key = [
        "enroll",
        "add records --scheme variable",
        "run records ADDRESS TOKEN -- true",
        "run records VALUE -- true",
        "stand records",
    ]
    .map(act_of_vault_key);
    let parts = [
        "agent",
        "asking-device keys",
        "asking-device connect",
        "login ask",
        "hold vault.json",
    ]
    .map(part);

    for act in of_vault_key.into_iter().chain(parts) {
        assert_eq!(status_of(act).unwrap_err(), NotFound);
    }
}
