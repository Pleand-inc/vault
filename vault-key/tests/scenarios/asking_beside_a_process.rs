#![cfg(test)]

use crate::key_of_a_device::{handed, key_from_a_device, value_from_a_device};
use crate::older_process::{OlderProcess, REQUESTS_BEFORE_THE_KEYS_OF_DEVICES};
use crate::run_that_asks::ConnectedMac;
use crate::server_of_the_tests::Doing;
use crate::support::{names_in, names_of, no_service, service, value_of, Recorded, Reply};
use std::time::{Duration, Instant};
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::news::News;
use vault_key::protocol::{Act, Answer, Ask};

const MESSAGE_OF_A_PROCESS_THAT_GOES_ON: &str =
    "업데이트하기 전의 vault-key 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.";

#[test]
fn a_run_ends_an_older_process_says_so_and_asks_a_device() {
    for ends_after in [Duration::ZERO, Duration::from_secs(8)] {
        let mac = ConnectedMac::new();
        let older = OlderProcess {
            knows: REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
            ends_after: Some(ends_after),
        }
        .holds_the_keys_at(&mac.world.places().socket);
        let mut run = mac.starts(&["first"]);
        run.until_it_told(&News::KeysClosedByTheUpdate.to_string());
        assert!(older.has_ended());

        mac.press_yes_at(&["first"]);

        run.ended().succeeded();
        assert_eq!(mac.world.prompts(), Vec::<String>::new());
    }
}

#[test]
fn a_run_gives_up_on_an_older_process_that_goes_on_and_asks_nobody() {
    let mac = ConnectedMac::new();
    let older = OlderProcess {
        knows: REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
        ends_after: None,
    }
    .holds_the_keys_at(&mac.world.places().socket);
    let started_at = Instant::now();

    let ended = mac.starts(&["first"]).ended();

    ended.failed_with(MESSAGE_OF_A_PROCESS_THAT_GOES_ON);
    assert!(started_at.elapsed() < Duration::from_secs(15));
    assert_eq!(mac.server.requests(), Vec::<String>::new());
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert!(!older.has_ended());
}

#[test]
fn a_process_with_a_key_of_a_device_alone_opens_the_vault_when_the_server_is_away() {
    for a_code_started_it in [false, true] {
        let mac = ConnectedMac::new();
        if a_code_started_it {
            mac.world.start_holding(no_service());
            mac.world.set_minutes_after_the_start(100);
            mac.is_given(&["third"]);
            mac.world.set_minutes_after_the_start(490);
        } else {
            mac.is_given(&["third"]);
        }
        mac.server.does(|_request| Doing::NotReached);

        mac.starts(&["first"]).ended().succeeded();
        mac.starts(&["third"]).ended().succeeded();

        let prompts = mac.world.prompts();
        assert_eq!(prompts.len(), 1);
        assert!(prompts[0].contains("first"));
    }
}

#[test]
fn a_run_of_an_asked_key_asks_a_device_and_not_the_mac_while_a_presence_holds_the_keys_open() {
    let mac = ConnectedMac::new();
    mac.world.start_agent(no_service());
    let opening = Ask::OpenFor {
        act: Act::Run,
        names: names_of(&["first"]),
        program: None,
    };
    assert_eq!(mac.world.ask(&opening), Answer::Opened);

    mac.is_given_the_asked_key();

    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_run_of_another_environment_gets_an_approval_and_sends_the_value_of_that_environment() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.is_given_the_asked_key();
    let of_staging = KeyOfADevice {
        environment: Some(String::from("staging")),
        password: value_of("of staging").into(),
        ..key_from_a_device("records", &mac.address_of_the_keys)
    };
    let run = mac.starts_a_script(
        names_in("staging", &["records"]),
        r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#,
    );
    mac.until_an_approval_of(&["records"]);

    mac.press_yes_with(vec![of_staging]);

    run.ended().succeeded();
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("of staging"))
    );
    assert!(service.received_nothing());
}

#[test]
fn a_run_sends_the_value_that_a_device_gave_and_not_that_of_the_vault_file() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.world.start_agent_for(&service);
    mac.world.take(vec![handed(key_from_a_device(
        "first",
        &mac.address_of_the_keys,
    ))]);

    let ended = mac
        .starts_a_script(
            names_of(&["first"]),
            r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#,
        )
        .ended();

    ended.succeeded();
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_from_a_device("first"))
    );
}
