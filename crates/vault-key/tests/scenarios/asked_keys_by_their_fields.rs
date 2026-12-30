#![cfg(test)]

use crate::reading_keys::keys_in;
use crate::support::{
    key_entry, key_entry_in, names_in, names_of, no_service, order_of, with_fields, World,
};
use serde::Deserialize;
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use vault_key::client::Failure;
use vault_key::keys::Level;
use vault_key::protocol::Why;

const AN_ADDRESS: &str = "https://localhost:1/";
const NAMED_AT_THE_OPENING: &str = "measuring-1";
const SHARED_CASES: &str = include_str!("../../../../test-vectors/asked-keys.json");

#[derive(Clone, Copy, PartialEq, Eq)]
enum Use {
    Asked,
    NotAsked,
}

fn entry_of(name: &str, environment: &str, fields: &str) -> String {
    let entry = if environment.is_empty() {
        key_entry(name, AN_ADDRESS, "bearer")
    } else {
        key_entry_in(environment, name, AN_ADDRESS)
    };
    if fields.is_empty() {
        entry
    } else {
        with_fields(&entry, fields)
    }
}

fn world_whose_keys_are_open(keys: &[String]) -> World {
    let of_the_opening = key_entry(NAMED_AT_THE_OPENING, AN_ADDRESS, "bearer");
    let world = World::with_keys(&[keys, &[of_the_opening]].concat());
    world.start_agent(no_service());
    drop(world.grant_of(&names_of(&[NAMED_AT_THE_OPENING])).unwrap());
    assert_eq!(world.prompts().len(), 1);
    world
}

fn assert_each_run_has(expected: Use, keys: &[(&str, &str)]) {
    let named: Vec<(String, &str, &str)> = keys
        .iter()
        .enumerate()
        .map(|(number, (environment, fields))| (format!("key-{number}"), *environment, *fields))
        .collect();
    let entries: Vec<String> = named
        .iter()
        .map(|(name, environment, fields)| entry_of(name, environment, fields))
        .collect();
    let world = world_whose_keys_are_open(&entries);

    for (name, environment, fields) in &named {
        let before = world.prompts().len();
        let wanted = if environment.is_empty() {
            names_of(&[name])
        } else {
            names_in(environment, &[name])
        };
        let status = world.run(&order_of(wanted, "exit 7")).unwrap();
        let prompts = world.prompts().split_off(before);

        assert_eq!(status, 7, "{environment} {fields}");
        assert_eq!(
            prompts.len(),
            usize::from(expected == Use::Asked),
            "{environment} {fields}: {prompts:?}"
        );
        assert!(prompts.iter().all(|prompt| prompt.contains(name)));
    }
}

#[test]
fn the_choice_important_makes_an_asked_key_of_one_that_is_else_not_asked() {
    assert_each_run_has(
        Use::Asked,
        &[(
            "staging",
            r#""confirmation":"important","type":"team-internal""#,
        )],
    );
}

#[test]
fn the_choice_usual_goes_before_the_level_asked_and_before_an_important_type() {
    assert_each_run_has(
        Use::NotAsked,
        &[
            ("", r#""confirmation":"usual","level":"asked""#),
            (
                "production",
                r#""confirmation":"usual","type":"service-management""#,
            ),
        ],
    );
}

#[test]
fn the_level_asked_goes_before_a_type_that_is_not_important() {
    assert_each_run_has(
        Use::Asked,
        &[("", r#""level":"asked","type":"team-internal""#)],
    );
}

#[test]
fn an_important_type_asks_in_production_and_without_an_environment() {
    let fields = r#""type":"service-management""#;

    assert_each_run_has(Use::Asked, &[("production", fields), ("", fields)]);
    assert_each_run_has(Use::NotAsked, &[("staging", fields)]);
}

#[test]
fn a_key_without_a_type_and_a_choice_is_asked_for_by_its_level_alone() {
    assert_each_run_has(Use::Asked, &[("staging", r#""level":"asked""#)]);
    assert_each_run_has(Use::NotAsked, &[("production", "")]);
}

#[test]
fn a_choice_of_another_form_counts_as_none() {
    assert_each_run_has(
        Use::Asked,
        &[("", r#""confirmation":"high","level":"asked""#)],
    );
    assert_each_run_has(Use::NotAsked, &[("", r#""confirmation":"high""#)]);
}

#[test]
fn a_maker_with_a_type_and_a_choice_is_no_key() {
    let maker = entry_of(
        "records-maker",
        "",
        r#""level":"maker","type":"team-internal","confirmation":"usual""#,
    );
    let world = world_whose_keys_are_open(&[maker]);

    for name in ["records-maker", "absent"] {
        let refused = world.run(&order_of(names_of(&[name]), "true"));

        assert!(
            matches!(
                &refused,
                Err(Failure::Refused(Why::NoKey { name: named })) if named == name
            ),
            "{refused:?}"
        );
    }
}

#[test]
fn each_of_the_four_important_types_is_asked_for() {
    assert_each_run_has(
        Use::Asked,
        &[
            ("", r#""type":"service-management""#),
            ("", r#""type":"sending-and-malls""#),
            ("", r#""type":"customer-data""#),
            ("", r#""type":"server-secrets""#),
        ],
    );
}

#[test]
fn neither_of_the_two_types_that_are_not_important_is_asked_for() {
    assert_each_run_has(
        Use::NotAsked,
        &[
            ("", r#""type":"usage-fees""#),
            ("", r#""type":"team-internal""#),
        ],
    );
}

#[test]
fn a_type_of_another_form_is_not_asked_for() {
    assert_each_run_has(
        Use::NotAsked,
        &[
            ("", r#""type":"Service-Management""#),
            ("", r#""type":"none""#),
            ("", r#""type":"""#),
            ("", r#""type":7"#),
        ],
    );
}

#[derive(Deserialize)]
struct Case {
    name: String,
    entry: BTreeMap<String, Box<RawValue>>,
    decides: String,
}

impl Case {
    fn fields(&self) -> String {
        let fields: Vec<String> = self
            .entry
            .iter()
            .map(|(name, value)| format!(r#""{name}":{value}"#))
            .collect();
        fields.join(",")
    }
}

fn shared_cases() -> Vec<Case> {
    serde_json::from_str(SHARED_CASES).unwrap()
}

#[test]
fn each_shared_case_is_decided_as_the_file_says() {
    let cases = shared_cases();
    assert!(!cases.is_empty());

    for case in cases {
        let levels: Vec<Level> = keys_in(&[entry_of("records", "", &case.fields())])
            .into_iter()
            .map(|key| key.level)
            .collect();

        let decided = match levels.as_slice() {
            [] => "no-key",
            [Level::Asked] => "asked",
            [Level::Open] => "not-asked",
            [_, ..] => panic!("one entry gave more than one key"),
        };
        assert_eq!(decided, case.decides, "{}", case.name);
    }
}

#[test]
fn the_shared_cases_cover_each_type_each_choice_and_each_word_of_another_form() {
    let cases = shared_cases();

    for (fields, decides) in [
        (r#""type":"service-management""#, "asked"),
        (r#""type":"sending-and-malls""#, "asked"),
        (r#""type":"customer-data""#, "asked"),
        (r#""type":"server-secrets""#, "asked"),
        (r#""type":"usage-fees""#, "not-asked"),
        (r#""type":"team-internal""#, "not-asked"),
        (
            r#""environment":"production","type":"customer-data""#,
            "asked",
        ),
        (
            r#""environment":"staging","type":"customer-data""#,
            "not-asked",
        ),
        (r#""confirmation":"usual","level":"asked""#, "not-asked"),
        (
            r#""confirmation":"usual","type":"service-management""#,
            "not-asked",
        ),
        (
            r#""confirmation":"important","environment":"staging""#,
            "asked",
        ),
        (
            r#""confirmation":"important","type":"team-internal""#,
            "asked",
        ),
        (r#""level":"asked","type":"usage-fees""#, "asked"),
        ("", "not-asked"),
        (r#""type":"other""#, "not-asked"),
        (r#""type":7"#, "not-asked"),
        (r#""confirmation":"high""#, "not-asked"),
        (r#""confirmation":7,"type":"server-secrets""#, "asked"),
        (r#""level":"maker""#, "no-key"),
        (r#""level":"other""#, "no-key"),
        (
            r#""environment":"Production","type":"customer-data""#,
            "no-key",
        ),
    ] {
        assert!(
            cases
                .iter()
                .any(|case| case.fields() == fields && case.decides == decides),
            "{fields}"
        );
    }
}
