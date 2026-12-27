#![cfg(test)]

use crate::support::{
    self, key_entry, names_of, request, send, service, value_of, Recorded, Reply, World,
};
use std::ffi::OsString;
use std::fs;
use std::path::Path;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client::{Failure, Order};
use vault_key::command::{act_from, Act};
use vault_key::protocol::Why;
use vault_key::sender::Sender;

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn order_of(names: &[&str], script: &str) -> Order {
    support::order_of(names_of(names), script)
}

fn script_that_marks(file: &Path) -> String {
    format!("touch '{}'", file.display())
}

fn refusal_of(world: &World, names: &[&str]) -> Failure {
    let file = world.folder.join("started");
    let failure = world
        .run(&order_of(names, &script_that_marks(&file)))
        .unwrap_err();
    assert!(!file.exists(), "{names:?}");
    failure
}

fn world_of(entries: &[String]) -> World {
    let world = World::with_keys(entries);
    world.start_agent(Sender::with_roots(Vec::new()).unwrap());
    world
}

fn lines_when_written(file: &Path) -> Vec<String> {
    let deadline = Instant::now() + Duration::from_secs(5);
    while !file.exists() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    fs::read_to_string(file)
        .unwrap()
        .lines()
        .map(str::to_owned)
        .collect()
}

#[test]
fn the_names_after_then_are_the_later_keys_of_the_run_in_their_order() {
    let arguments = [
        "part", "run", "first", "--then", "second", "--then", "third", "ADDRESS", "TOKEN", "--",
        "true",
    ]
    .map(OsString::from);

    let Ok(Act::Run(order)) = act_from(&arguments) else {
        panic!("no run was read");
    };

    assert_eq!(order.names, names_of(&["first", "second", "third"]));
    assert_eq!(order.variable_of_the_address, "ADDRESS");
    assert_eq!(order.variable_of_the_token, "TOKEN");
    assert_eq!(order.command, ["true"]);
}

#[test]
fn a_run_with_three_keys_gives_one_address_and_one_token_and_sends_its_first_request_with_the_first(
) {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(
        &["first", "second", "third"].map(|name| key_entry(name, &address, "bearer")),
    );
    world.start_agent_for(&service);
    let variables = world.folder.join("variables");
    let done = world.folder.join("done");
    let script = format!(
        r#"printf '%s\n%s\n' "$ADDRESS" "$TOKEN" > '{variables}.part' && mv '{variables}.part' '{variables}'; while [ ! -e '{done}' ]; do sleep 0.05; done"#,
        variables = variables.display(),
        done = done.display(),
    );

    let status = thread::scope(|scope| {
        let run = scope.spawn(|| world.run(&order_of(&["first", "second", "third"], &script)));
        let lines = lines_when_written(&variables);
        let address_of_the_run = lines[0].strip_prefix("http://").unwrap_or_default();
        let got = send(
            address_of_the_run,
            &request(
                "GET",
                "/v1/models",
                &[
                    ("host", address_of_the_run),
                    ("authorization", &format!("Bearer {}", lines[1])),
                ],
            ),
        );
        fs::write(&done, "").unwrap();
        assert!(lines[0].starts_with("http://127.0.0.1:"));
        assert_eq!(lines.len(), 2);
        assert_eq!(lines[1].len(), 64);
        assert_eq!(got.unwrap().status, 200);
        run.join().unwrap().unwrap()
    });

    assert_eq!(status, 0);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("first"))
    );
}

#[test]
fn a_later_name_that_no_key_has_starts_no_command() {
    let world = world_of(&[key_entry("first", "https://localhost:1/", "bearer")]);

    let failure = refusal_of(&world, &["first", "absent"]);

    assert!(matches!(
        &failure,
        Failure::Refused(Why::NoKey { name }) if name == "absent"
    ));
    assert!(failure.to_string().contains("absent"));
}

#[test]
fn a_later_name_that_two_keys_have_starts_no_command() {
    let world = world_of(&[
        key_entry("first", "https://localhost:1/", "bearer"),
        key_entry("second", "https://localhost:1/", "bearer"),
        key_entry("second", "https://localhost:1/", "bearer"),
    ]);

    let failure = refusal_of(&world, &["first", "second"]);

    assert!(matches!(
        &failure,
        Failure::Refused(Why::TwoKeys { name }) if name == "second"
    ));
    assert!(failure.to_string().contains("second 이름의 키가 둘입니다"));
}

#[test]
fn one_key_named_twice_starts_no_command() {
    let world = world_of(&[
        key_entry("first", "https://localhost:1/", "bearer"),
        key_entry("second", "https://localhost:1/", "bearer"),
    ]);

    for names in [["first", "first", "second"], ["first", "second", "second"]] {
        let failure = refusal_of(&world, &names);

        assert!(
            matches!(&failure, Failure::Refused(Why::NamedTwice { .. })),
            "{names:?}"
        );
    }
    assert!(refusal_of(&world, &["first", "first"])
        .to_string()
        .contains("first 키를 두 번 적었습니다"));
}

#[test]
fn keys_of_another_host_another_path_or_another_scheme_start_no_command() {
    let world = world_of(&[
        key_entry("first", "https://localhost:1/v1/", "bearer"),
        key_entry("other-host", "https://localhost:2/v1/", "bearer"),
        key_entry("other-path", "https://localhost:1/v2/", "bearer"),
        key_entry("other-scheme", "https://localhost:1/v1/", "x-api-key"),
        key_entry("alike", "https://localhost:1/v1/", "bearer"),
    ]);

    for other in ["other-host", "other-path", "other-scheme"] {
        let failure = refusal_of(&world, &["first", "alike", other]);

        assert!(
            matches!(&failure, Failure::Refused(Why::KeysDiffer { name }) if name == other),
            "{other}"
        );
        assert!(failure
            .to_string()
            .contains("한 실행의 키는 주소 하나와 방식 하나를 씁니다"));
    }
}
