#![cfg(test)]

use crate::key_of_a_device::{key_from_a_device, run_without_a_person, value_from_a_device};
use crate::support::{
    granted_on, key_entry, names_of, no_service, sender_to, service, Recorded, Reply, World,
};
use vault_key::keys::Level;
use vault_key::keys_of_a_device::{KeyForTheRun, KeyOfADevice};
use vault_key::protocol::{Act, Answer, Ask, Why};
use vault_key::record::{By, KeyOfALine};

const AN_ADDRESS: &str = "https://localhost:1/";

fn run_with(keys: Vec<KeyOfADevice>, names: &[&str]) -> Ask {
    Ask::WithKeysOfTheRun {
        keys: keys
            .into_iter()
            .map(|key| KeyForTheRun { key, account: None })
            .collect(),
        wrapped: Box::new(run_without_a_person(&names_of(names))),
    }
}

fn first() -> Vec<KeyOfADevice> {
    vec![key_from_a_device("first", AN_ADDRESS)]
}

#[test]
fn a_key_that_comes_with_a_request_serves_its_run_and_is_open_to_no_other_program() {
    let world = World::with_keys(&[key_entry("first", AN_ADDRESS, "bearer")]);
    world.start_agent(no_service());

    let _run = granted_on(world.connect(), &run_with(first(), &["first"])).unwrap();

    let of_first = names_of(&["first"]);
    assert_eq!(world.names_that_need_a_person(&of_first), ["first"]);
    assert_eq!(world.prompts(), Vec::<String>::new());
    assert_eq!(
        world.first_lines()[0].keys,
        [KeyOfALine {
            name: String::from("first"),
            level: Some(Level::Open),
            by: Some(By::Device),
            account: None,
        }]
    );
}

#[test]
fn a_request_with_a_key_that_is_none_gets_no_address_and_leaves_no_key_open() {
    let world = World::with_keys(&[key_entry("first", AN_ADDRESS, "bearer")]);
    world.start_agent(no_service());
    let in_the_clear = vec![key_from_a_device("first", "http://localhost:1/")];

    let answer = world.ask(&run_with(in_the_clear, &["first"]));

    assert!(
        matches!(
            answer,
            Answer::Refused {
                why: Why::Trouble { .. }
            }
        ),
        "{answer:?}"
    );
    let of_first = names_of(&["first"]);
    assert_eq!(world.names_that_need_a_person(&of_first), ["first"]);
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn a_request_with_keys_of_its_run_may_be_longer_than_64_kib() {
    let world = World::new();
    world.start_agent(no_service());
    let keys = (0..500)
        .map(|number| key_from_a_device(&format!("key-{number}"), AN_ADDRESS))
        .collect();

    let run = granted_on(world.connect(), &run_with(keys, &["key-0", "key-499"]));

    assert!(run.is_ok());
}

#[test]
fn a_run_uses_the_key_that_came_with_its_request_before_the_open_one_of_the_vault_file() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let address = service.address("/v1/");
    let world = World::with_keys(&[key_entry("first", &address, "bearer")]);
    world.start_holding(sender_to(&service));

    let with_its_own = run_with(vec![key_from_a_device("first", &address)], &["first"]);
    let run = granted_on(world.connect(), &with_its_own).unwrap();

    assert_eq!(run.sends_after_bearer("/v1/models").unwrap().status, 200);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_from_a_device("first"))
    );
}

#[test]
fn a_process_that_a_code_opened_opens_the_vault_after_its_window_beside_such_a_run() {
    let world = World::with_keys(&[key_entry("first", AN_ADDRESS, "bearer")]);
    world.start_holding(no_service());
    let _run = granted_on(world.connect(), &run_with(first(), &["first"])).unwrap();
    world.set_minutes_after_the_start(481);

    let opening = Ask::OpenFor {
        act: Act::Stand,
        names: names_of(&["first"]),
        program: None,
    };

    assert_eq!(world.ask(&opening), Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}
