#![cfg(test)]

use crate::command_that_goes_on::Command;
use crate::device_that_answers::{asked_key_from_a_device, key_from_a_device};
use crate::permissions_of_a_mac::value_that_is_allowed;
use crate::permissions_that_are_kept::plaintext_of;
use crate::run_that_asks::{ConnectedMac, LINE_OF_THE_SERVER};
use crate::server_of_approvals::Done;
use crate::server_of_the_tests::{Doing, Kept, ServerOfTheTests};
use crate::support::{names_in, names_of, service, Recorded, Reply};
use std::time::{Duration, SystemTime};
use vault_key::keys_of_a_device::KeyOfADevice;

const LINE_OF_A_RUN_THAT_WAITS: &str =
    "first의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.";

fn of_the_environment(environment: &str, key: KeyOfADevice) -> KeyOfADevice {
    KeyOfADevice {
        environment: Some(environment.to_owned()),
        ..key
    }
}

fn asks_after(changes: impl FnOnce(&mut Kept) + Send + 'static) -> bool {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("other");
    mac.server.with(changes);
    mac.asks_a_device_for(names_of(&["first"]))
}

fn asks_with_the_copy(plaintext: String) -> bool {
    asks_after(move |kept| {
        let permission = kept.allowed[0].clone();
        let of = (
            permission.id.as_str(),
            permission.entry.as_str(),
            permission.version,
        );
        kept.allowed[0].sealed_key = kept.device.copied(&plaintext, of);
    })
}

#[test]
fn a_run_takes_the_key_of_its_environment_alone() {
    let mac = ConnectedMac::new();
    let of_production = of_the_environment("production", mac.key_that_is_allowed("records"));
    mac.server.allow(of_production);
    let in_no_environment = names_of(&["records"]);

    assert!(!mac.asks_a_device_for(names_in("production", &["records"])));
    assert!(mac.asks_a_device_for(names_in("staging", &["records"])));
    assert!(mac.asks_a_device_for(in_no_environment));
}

#[test]
fn a_run_takes_none_of_two_permissions_of_one_name() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("first");

    assert!(mac.asks_a_device_for(names_of(&["first"])));

    assert_eq!(mac.server.copies_that_were_read(), 0);
}

#[test]
fn a_run_takes_a_copy_that_holds_the_key_of_its_description() {
    assert!(!asks_after(|_kept| {}));
}

#[test]
fn a_run_takes_no_copy_that_holds_another_thing_than_the_key_of_its_description() {
    let address = "https://localhost:1/";
    let first = key_from_a_device("first", address);
    let no_key = KeyOfADevice {
        kind: String::from("login"),
        ..first.clone()
    };
    let asked = KeyOfADevice {
        environment: None,
        ..asked_key_from_a_device("production", "first", address)
    };
    for other in [
        key_from_a_device("other", address),
        of_the_environment("production", first),
        asked,
        no_key,
    ] {
        assert!(asks_with_the_copy(plaintext_of(&other)), "{other:?}");
    }
    assert!(asks_with_the_copy(String::from("no JSON")));
}

#[test]
fn a_run_takes_no_bytes_that_were_sealed_for_another_permission_or_version_or_were_changed() {
    assert!(asks_after(|kept| {
        kept.allowed[0].sealed_key = kept.allowed[1].sealed_key.clone();
    }));
    assert!(asks_after(|kept| {
        let permission = kept.allowed[0].clone();
        let today = (permission.id.as_str(), permission.entry.as_str(), 2);
        let first = key_from_a_device("first", "https://localhost:1/");
        kept.allowed[0].version = 2;
        kept.allowed[0].description = kept.device.described(&first, today);
    }));
    assert!(asks_after(|kept| {
        kept.allowed.swap(0, 1);
        kept.allowed[0].description = kept.allowed[1].description.clone();
        kept.allowed.remove(1);
    }));
    assert!(asks_after(|kept| {
        *kept.allowed[0].sealed_key.last_mut().unwrap() ^= 1;
    }));
    assert!(asks_after(|kept| {
        *kept.allowed[0].description.last_mut().unwrap() ^= 1;
    }));
}

#[test]
fn a_run_takes_a_copy_of_an_earlier_version_that_is_sent_with_its_version() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server.with(|kept| {
        let first = key_from_a_device("first", "https://localhost:1/");
        kept.seal_again(&first);
    });

    mac.starts(&["first"]).ended().succeeded();

    assert!(mac.approvals().is_empty());
}

#[test]
fn a_run_asks_for_no_copy_of_a_key_that_it_does_not_name() {
    let mac = ConnectedMac::new();
    mac.may_use("other");

    assert!(mac.asks_a_device_for(names_of(&["first"])));

    let list = mac
        .server
        .with(|kept| format!("GET {}", kept.path_of_the_permissions()));
    assert_eq!(mac.server.requests()[0], list);
    assert_eq!(mac.server.copies_that_were_read(), 0);
}

#[test]
fn a_run_takes_the_copy_that_replaced_another_after_the_look_at_the_permissions() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    let next = KeyOfADevice {
        password: value_that_is_allowed("the next first").into(),
        ..mac.key_that_is_allowed("first")
    };
    mac.server.with(move |kept| {
        kept.does = Box::new(move |kept, request, address| {
            let reply = kept.reply_to(request, address);
            if request.target == kept.path_of_the_permissions() {
                kept.seal_again(&next);
            }
            Some(Done {
                reply: Some(reply),
                after: Duration::ZERO,
                keeps_the_connection: true,
            })
        });
    });

    let command = Command::started_after(|_mac| {}, (&mac, names_of(&["first"])));

    assert_eq!(command.at.sends().unwrap().status, 200);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_that_is_allowed("the next first"))
    );
    assert!(mac.approvals().is_empty());
    command.ends();
}

#[test]
fn a_command_uses_a_copy_that_holds_a_time_for_longer_than_that_time() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    let plaintext = plaintext_of(&mac.key_that_is_allowed("first"));
    let plaintext = format!(
        r#"{},"opensFor":{{"minutes":1}}}}"#,
        plaintext.strip_suffix('}').unwrap()
    );
    mac.server.with(move |kept| {
        let permission = kept.allowed[0].clone();
        let of = (permission.id.as_str(), permission.entry.as_str(), 1);
        kept.allowed[0].sealed_key = kept.device.copied(&plaintext, of);
    });
    let command = Command::started_after(|_mac| {}, (&mac, names_of(&["first"])));

    mac.world.set_minutes_after_the_start(2);

    assert_eq!(command.at.sends().unwrap().status, 200);
    command.ends();
}

fn waits_with_its_line_alone(
    is_asked: fn(&str) -> bool,
    mut doing: impl FnMut() -> Doing + Send + 'static,
) {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server.does(move |request| {
        if is_asked(&request.target) {
            doing()
        } else {
            Doing::AsAlways
        }
    });

    let run = mac.starts(&["first"]);
    mac.press_yes_at(&["first"]);

    let ended = run.ended();
    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_A_RUN_THAT_WAITS]);
}

pub const IS_OF_A_REQUEST_OF_THE_LOOK: [fn(&str) -> bool; 2] = [
    |target| target.ends_with("/allowed-keys"),
    |target| target.contains("/allowed-keys/"),
];

#[test]
fn an_answer_of_no_use_to_the_look_leaves_the_run_as_it_is_without_a_permission() {
    for is_asked in IS_OF_A_REQUEST_OF_THE_LOOK {
        for (status, body) in [(404, "{}"), (503, ""), (200, "no JSON"), (200, "{}")] {
            waits_with_its_line_alone(is_asked, move || Doing::Instead(Reply::of(status, body)));
        }
        let elsewhere = ServerOfTheTests::with_the_clock(SystemTime::now);
        let location = elsewhere.address();
        waits_with_its_line_alone(is_asked, move || {
            Doing::Instead(Reply {
                headers: vec![(String::from("location"), location.clone())],
                ..Reply::of(307, "")
            })
        });
        assert_eq!(elsewhere.requests(), Vec::<String>::new());
    }
}

#[test]
fn a_look_without_an_answer_leaves_the_run_as_it_is_without_a_permission() {
    for is_asked in IS_OF_A_REQUEST_OF_THE_LOOK {
        waits_with_its_line_alone(is_asked, || Doing::NotReached);
    }
}

#[test]
fn a_run_without_a_network_tells_once_that_it_reached_no_server() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server.does(|_request| Doing::NotReached);

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(
        ended
            .lines
            .iter()
            .filter(|line| *line == LINE_OF_THE_SERVER)
            .count(),
        1
    );
    assert_eq!(mac.world.prompts().len(), 1);
}
