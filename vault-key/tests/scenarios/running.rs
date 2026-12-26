#![cfg(test)]

use crate::support::{self, key_entry, maker, names_of, value_of, World};
use std::env;
use std::fs;
use std::io;
use std::net::TcpStream;
use std::path::Path;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client::{self, Failure, Order};
use vault_key::protocol::Why;
use vault_key::sender::Sender;

fn no_service() -> Sender {
    Sender::with_roots(Vec::new()).unwrap()
}

fn world_with_a_key() -> World {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    world.start_agent(no_service());
    world
}

fn order_of(name: &str, script: &str) -> Order {
    support::order_of(names_of(&[name]), script)
}

fn script_that_writes_its_variables_to(file: &Path) -> String {
    format!(
        r#"printf '%s\n%s\n%s\n' "$ADDRESS" "$TOKEN" "$PATH" > '{}'"#,
        file.display()
    )
}

fn lines_of(file: &Path) -> Vec<String> {
    fs::read_to_string(file)
        .unwrap()
        .lines()
        .map(str::to_owned)
        .collect()
}

#[test]
fn the_command_gets_an_address_a_token_that_is_not_the_value_and_the_environment_of_the_run() {
    let world = world_with_a_key();
    let file = world.folder.join("variables");

    let status = world
        .run(&order_of(
            "measuring-1",
            &script_that_writes_its_variables_to(&file),
        ))
        .unwrap();

    let lines = lines_of(&file);
    assert_eq!(status, 0);
    assert!(lines[0].starts_with("http://127.0.0.1:"));
    assert_eq!(lines[1].len(), 64);
    assert_ne!(lines[1], value_of("measuring-1"));
    assert_eq!(lines[2], env::var("PATH").unwrap());
}

#[test]
fn two_runs_at_one_time_have_different_ports_and_different_tokens() {
    let world = world_with_a_key();

    let first = world.grant("measuring-1");
    let second = world.grant("measuring-1");

    assert_ne!(first.address, second.address);
    assert_ne!(first.token, second.token);
}

#[test]
fn a_run_starts_the_process_that_holds_the_keys_when_none_answers() {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    let start = || {
        world.start_agent(no_service());
        Ok(())
    };

    let status = world
        .run_that_starts(&order_of("measuring-1", "exit 0"), start)
        .0
        .unwrap();

    assert_eq!(status, 0);
}

#[test]
fn a_run_fails_when_the_process_that_holds_the_keys_cannot_be_started() {
    let world = World::new();
    let start = || Err(io::Error::other("not started"));

    let failure = world
        .run_that_starts(&order_of("measuring-1", "exit 0"), start)
        .0
        .unwrap_err();

    assert!(matches!(failure, Failure::AgentNotStarted(_)));
}

#[test]
fn a_run_has_ended_with_the_status_of_its_command_within_one_second_after_it() {
    let world = world_with_a_key();
    let started = Instant::now();

    let status = world.run(&order_of("measuring-1", "exit 7")).unwrap();

    assert_eq!(status, 7);
    assert!(started.elapsed() < Duration::from_secs(1));
}

#[test]
fn a_command_that_a_signal_ended_gives_128_and_the_number_of_the_signal() {
    let world = world_with_a_key();

    let status = world
        .run(&order_of("measuring-1", "kill -TERM $$"))
        .unwrap();

    assert_eq!(status, 143);
}

#[test]
fn a_run_whose_keys_were_closed_ends_with_its_command_and_not_before() {
    let world = world_with_a_key();
    let socket = world.places().socket;
    let started = Instant::now();

    let status = thread::scope(|scope| {
        let run = scope.spawn(|| world.run(&order_of("measuring-1", "sleep 2")));
        thread::sleep(Duration::from_millis(500));
        client::lock(&socket).unwrap();
        run.join().unwrap().unwrap()
    });

    assert_eq!(status, 0);
    assert!(started.elapsed() >= Duration::from_secs(2));
}

#[test]
fn a_run_of_a_name_that_no_open_key_has_starts_no_command() {
    let world = world_with_a_key();
    let file = world.folder.join("variables");

    let failure = world
        .run(&order_of(
            "absent",
            &script_that_writes_its_variables_to(&file),
        ))
        .unwrap_err();

    assert!(matches!(
        &failure,
        Failure::Refused(Why::NoKey { name }) if name == "absent"
    ));
    assert!(failure.to_string().contains("absent"));
    assert!(!file.exists());
}

#[test]
fn a_run_that_names_a_maker_starts_no_command() {
    let world = World::with_keys(&[
        key_entry("records", "https://localhost:1/v1/", "bearer"),
        maker(&key_entry(
            "records-maker",
            "https://localhost:1/v1/",
            "bearer",
        )),
    ]);
    world.start_agent(no_service());
    let file = world.folder.join("variables");

    let failure = world
        .run(&order_of(
            "records-maker",
            &script_that_writes_its_variables_to(&file),
        ))
        .unwrap_err();

    assert!(matches!(
        &failure,
        Failure::Refused(Why::NoKey { name }) if name == "records-maker"
    ));
    assert!(failure.to_string().contains("records-maker"));
    assert!(!file.exists());
}

#[test]
fn a_run_whose_presence_was_refused_starts_no_command() {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    world.refuse_the_next_prompts();
    world.start_agent(no_service());
    let file = world.folder.join("variables");

    let failure = world
        .run(&order_of(
            "measuring-1",
            &script_that_writes_its_variables_to(&file),
        ))
        .unwrap_err();

    assert!(matches!(failure, Failure::Refused(Why::PresenceRefused)));
    assert!(!file.exists());
}

#[test]
fn a_run_without_a_command_is_refused_before_the_keys_are_asked_for() {
    let world = world_with_a_key();
    let order = Order {
        command: Vec::new(),
        ..order_of("measuring-1", "")
    };

    let failure = world.run(&order).unwrap_err();

    assert!(matches!(failure, Failure::NoCommand));
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn a_command_that_cannot_be_started_is_a_failure_of_the_run() {
    let world = world_with_a_key();
    let order = Order {
        command: vec![String::from("/no/such/program")],
        ..order_of("measuring-1", "")
    };

    let failure = world.run(&order).unwrap_err();

    assert!(matches!(failure, Failure::CommandNotStarted(_)));
}

#[test]
fn the_address_of_a_run_refuses_a_connection_after_its_command_ended() {
    let world = world_with_a_key();
    let file = world.folder.join("variables");
    world
        .run(&order_of(
            "measuring-1",
            &script_that_writes_its_variables_to(&file),
        ))
        .unwrap();
    let address = lines_of(&file)[0]
        .strip_prefix("http://")
        .unwrap()
        .to_owned();

    let deadline = Instant::now() + Duration::from_secs(1);
    while TcpStream::connect(&address).is_ok() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }

    assert!(TcpStream::connect(&address).is_err());
}
