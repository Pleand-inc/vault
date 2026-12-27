#![cfg(test)]

use crate::standing::{failure_of_a_stand_of, standing_of_names};
use crate::starting_to_stand::{has_no_listener, home_with_a_standing};
use crate::support::{
    command_of_the_part_at, error_of, key_entry, key_entry_in, names_in, names_of, no_service,
    order_of, program_whose_presence_marks_a_file, service, value_in, value_of, Recorded, Reply,
    Service, World,
};
use std::ffi::OsString;
use vault_key::client::Failure;
use vault_key::command::{act_from, Act};
use vault_key::protocol::{Names, Why};

const AN_ADDRESS: &str = "https://localhost:1/";

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn full_for_the_first_of_staging(request: &Recorded) -> Reply {
    if request.header("authorization") == bearer_in("staging", "first") {
        Reply::of(429, "full")
    } else {
        Reply::of(200, "the answer of the service")
    }
}

fn bearer_in(environment: &str, name: &str) -> String {
    format!("Bearer {}", value_in(environment, name))
}

fn value_received_from_a_run_of(world: &World, names: &Names, service: &Service) -> String {
    let run = world.grant_of(names).unwrap();
    let got = run.sends_after_bearer("/v1/models").unwrap();
    assert_eq!(got.status, 200, "{names:?}");
    service.received().header("authorization")
}

fn failure_of_a_run_of(world: &World, names: Names) -> Failure {
    let started = world.folder.join("started");
    let failure = world
        .run(&order_of(names, &format!("touch '{}'", started.display())))
        .unwrap_err();
    assert!(!started.exists());
    failure
}

fn world_of(entries: &[String]) -> World {
    let world = World::with_keys(entries);
    world.start_agent(no_service());
    world
}

#[test]
fn a_run_is_given_the_key_of_its_environment_and_one_without_an_environment_the_key_without() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry_in("production", "records", &address),
        key_entry("records", &address, "bearer"),
        key_entry_in("staging", "records", &address),
    ]);
    world.start_agent_for(&service);

    for (names, bearer) in [
        (
            names_in("staging", &["records"]),
            bearer_in("staging", "records"),
        ),
        (
            names_in("production", &["records"]),
            bearer_in("production", "records"),
        ),
        (
            names_of(&["records"]),
            format!("Bearer {}", value_of("records")),
        ),
    ] {
        assert_eq!(
            value_received_from_a_run_of(&world, &names, &service),
            bearer,
            "{names:?}"
        );
    }
}

fn names_that_are_read(arguments: &[&str]) -> Names {
    let arguments: Vec<OsString> = ["part", "run"]
        .iter()
        .chain(arguments)
        .chain(&["ADDRESS", "TOKEN", "--", "true"])
        .map(OsString::from)
        .collect();
    let Ok(Act::Run(order)) = act_from(&arguments) else {
        panic!("no run was read: {arguments:?}");
    };
    assert_eq!(order.variable_of_the_address, "ADDRESS");
    order.names
}

#[test]
fn the_environment_stands_before_or_after_the_names_after_then_and_holds_for_each() {
    let service = service(full_for_the_first_of_staging);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry("first", &address, "bearer"),
        key_entry("second", &address, "bearer"),
        key_entry_in("staging", "first", &address),
        key_entry_in("staging", "second", &address),
    ]);
    world.start_agent_for(&service);

    for arguments in [
        ["first", "--environment", "staging", "--then", "second"],
        ["first", "--then", "second", "--environment", "staging"],
    ] {
        let names = names_that_are_read(&arguments);
        let run = world.grant_of(&names).unwrap();
        let got = run.sends_after_bearer("/v1/models").unwrap();
        let received =
            [service.received(), service.received()].map(|tried| tried.header("authorization"));

        assert_eq!(names, names_in("staging", &["first", "second"]));
        assert_eq!(got.status, 200, "{arguments:?}");
        assert_eq!(
            received,
            [
                bearer_in("staging", "first"),
                bearer_in("staging", "second")
            ],
            "{arguments:?}"
        );
    }
}

#[test]
fn the_option_of_the_environment_without_an_environment_ends_a_run_and_a_stand_with_2_before_a_presence(
) {
    let (home, port) = home_with_a_standing();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);
    let started = home.folder.join("started").display().to_string();
    let command = ["ADDRESS", "TOKEN", "--", "touch", &started];
    let misuses: [(&[&str], &str); 5] = [
        (
            &["--environment"],
            "--environment 뒤에는 환경이 있어야 합니다",
        ),
        (
            &["--environment", "--then", "second"],
            "--environment 뒤에는 환경이 있어야 합니다",
        ),
        (
            &["--environment", "staging", "--environment", "production"],
            "--environment 옵션은 한 번만 적습니다",
        ),
        (
            &["--environment", "Production"],
            "Production 는 환경이 될 수 없습니다",
        ),
        (&["--environment", ""], " 는 환경이 될 수 없습니다"),
    ];

    for (words, what_is_wrong) in misuses {
        let in_a_run = if words == ["--environment"] {
            [&["run", "records", "--environment"], &command[2..]].concat()
        } else {
            [&["run", "records"], words, &command].concat()
        };
        let in_a_stand = [&["stand", "records"], words].concat();
        for arguments in [in_a_run, in_a_stand] {
            let output = command_of_the_part_at(&marking.program, &home, &arguments)
                .output()
                .unwrap();

            assert_eq!(output.status.code(), Some(2), "{arguments:?}");
            assert!(error_of(&output).contains(what_is_wrong), "{arguments:?}");
        }
    }
    assert!(!marking.asked.exists());
    assert!(!home.folder.join("started").exists());
    assert!(has_no_listener(port));
}

fn assert_message_holds(failure: &Failure, words: &[&str]) {
    let message = failure.to_string();
    for word in words {
        assert!(message.contains(word), "{word} in {message}");
    }
}

#[test]
fn an_environment_that_the_name_does_not_have_is_refused_with_those_that_it_has() {
    let world = world_of(&[
        key_entry_in("production", "records", AN_ADDRESS),
        key_entry_in("staging", "records", AN_ADDRESS),
    ]);

    let failure = failure_of_a_run_of(&world, names_in("preview", &["records"]));

    assert!(matches!(
        &failure,
        Failure::Refused(Why::NoKeyForTheEnvironment { .. })
    ));
    assert_message_holds(
        &failure,
        &[
            "records",
            "preview",
            "production",
            "staging",
            "vault key lock",
        ],
    );
}

#[test]
fn a_run_without_an_environment_of_a_name_whose_keys_have_one_is_told_of_the_option() {
    let world = world_of(&[key_entry_in("production", "records", AN_ADDRESS)]);

    let failure = failure_of_a_run_of(&world, names_of(&["records"]));

    assert_message_holds(
        &failure,
        &["records", "production", "--environment", "vault key lock"],
    );
}

#[test]
fn a_key_without_an_environment_is_told_of_when_a_run_asks_for_one() {
    let entries = [
        key_entry("records", AN_ADDRESS, "bearer"),
        key_entry_in("staging", "records", AN_ADDRESS),
    ];

    let alone = failure_of_a_run_of(
        &world_of(&entries[..1]),
        names_in("production", &["records"]),
    );
    let beside_another =
        failure_of_a_run_of(&world_of(&entries), names_in("production", &["records"]));

    assert_message_holds(&alone, &["열린 records 키에는 환경이 없습니다"]);
    assert_message_holds(&beside_another, &["staging", "환경이 없는 키도 있습니다"]);
}

#[test]
fn a_later_name_without_a_key_of_the_environment_is_refused_by_its_name() {
    let world = world_of(&[
        key_entry_in("staging", "first", AN_ADDRESS),
        key_entry_in("production", "second", AN_ADDRESS),
    ]);

    let failure = failure_of_a_run_of(&world, names_in("staging", &["first", "second"]));

    assert_message_holds(&failure, &["second", "production"]);
}

#[test]
fn two_keys_of_one_name_and_one_environment_are_refused() {
    let world = world_of(&[
        key_entry_in("staging", "measuring-1", AN_ADDRESS),
        key_entry_in("staging", "measuring-1", AN_ADDRESS),
    ]);

    let failure = failure_of_a_run_of(&world, names_in("staging", &["measuring-1"]));

    assert!(
        matches!(&failure, Failure::Refused(Why::TwoKeys { .. })),
        "{failure}"
    );
    assert_message_holds(&failure, &["measuring-1 이름의 키가 둘입니다"]);
}

#[test]
fn the_reason_of_the_presence_that_opens_the_keys_holds_the_name_and_the_environment() {
    let world = world_of(&[key_entry_in("staging", "records", AN_ADDRESS)]);

    let status = world
        .run(&order_of(names_in("staging", &["records"]), "exit 0"))
        .unwrap();

    let prompts = world.prompts();
    assert_eq!(status, 0);
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("records"), "{prompts:?}");
    assert!(prompts[0].contains("staging"), "{prompts:?}");
}

#[test]
fn a_standing_address_serves_the_keys_of_its_environment_after_a_presence_that_names_it() {
    let service = service(full_for_the_first_of_staging);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry("first", &address, "bearer"),
        key_entry("second", &address, "bearer"),
        key_entry_in("staging", "first", &address),
        key_entry_in("staging", "second", &address),
    ]);
    let (stood, watch) =
        standing_of_names(&world, names_in("staging", &["first", "second"]), &service);
    watch.until_it_stands();

    let got = stood.send_with_the_token("/v1/models").unwrap();
    let received =
        [service.received(), service.received()].map(|tried| tried.header("authorization"));

    let prompts = world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first"), "{prompts:?}");
    assert!(prompts[0].contains("staging"), "{prompts:?}");
    assert_eq!(got.status, 200);
    assert_eq!(
        received,
        [
            bearer_in("staging", "first"),
            bearer_in("staging", "second")
        ]
    );
}

#[test]
fn a_standing_address_of_an_environment_that_the_name_does_not_have_ends_with_the_message_of_a_run()
{
    let entries = [key_entry_in("production", "records", AN_ADDRESS)];
    let world = World::with_keys(&entries);
    let world_of_the_runs = world_of(&entries);

    for names in [names_in("staging", &["records"]), names_of(&["records"])] {
        let (failure, port_has_no_listener) =
            failure_of_a_stand_of(&world, names.clone(), &service(ok));

        assert_eq!(
            failure.to_string(),
            failure_of_a_run_of(&world_of_the_runs, names.clone()).to_string(),
            "{names:?}"
        );
        assert!(port_has_no_listener, "{names:?}");
    }
}
