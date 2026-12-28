#![cfg(test)]

use crate::secrets::{answers_of_its_own, keys_that_the_answers_are_about};
use crate::standing::standing_of;
use crate::support::{
    key_entry, names_of, no_service, order_of, parts_of_8_characters, service, value_of, Reply,
    Service, World, PASSWORD, RECOVERY_KEY,
    RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE as RECOVERY_KEY_OF_ANOTHER_VAULT,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::sync::mpsc;
use vault_key::enroll::enroll;
use vault_key::escapes::hex_of;
use vault_key::presence;
use vault_key::protocol::{Answer, Ask};

fn world_without_a_master_password() -> World {
    world_without_a_master_password_with(&keys_that_the_answers_are_about(
        "https://localhost:1/v1/",
    ))
}

fn world_without_a_master_password_with(entries: &[String]) -> World {
    let world = World::with_keys(entries);
    fs::remove_file(world.places().presence_file).unwrap();
    world.add_a_passkey();
    world.take_the_master_password_out();
    world
}

fn typed_in_lower_case_with_spaces(recovery_key: &str) -> String {
    recovery_key.to_lowercase().replace('-', " ")
}

fn open_the_key(world: &World) -> Answer {
    world.ask(&Ask::Open {
        name: String::from("measuring-1"),
    })
}

#[test]
fn the_recovery_key_enrolls_after_its_own_prompt_and_the_keys_open_with_the_presence() {
    let world = world_without_a_master_password();
    let (shown, prompts) = mpsc::channel();

    enroll(&world.places(), &world.enclave(), &|prompt| {
        shown.send(prompt.to_owned()).unwrap();
        Ok(typed_in_lower_case_with_spaces(RECOVERY_KEY))
    })
    .unwrap();

    assert_eq!(prompts.try_iter().collect::<Vec<String>>(), ["복구 키: "]);
    let file = presence::read(&world.places().presence_file)
        .unwrap()
        .unwrap();
    assert_eq!(file.vault_id, world.id);
    assert_eq!(world.prompts(), Vec::<String>::new());
    world.start_agent(no_service());
    assert_eq!(open_the_key(&world), Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_standing_address_sends_a_key_of_the_vault_on_after_the_recovery_key_and_a_presence() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let world = world_without_a_master_password_with(&[key_entry(
        "first",
        &service.address("/v1/"),
        "bearer",
    )]);
    world.enroll_with(RECOVERY_KEY).unwrap();

    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("first"))
    );
}

#[test]
fn a_vault_with_a_passkey_and_a_master_password_is_enrolled_after_the_prompt_for_the_password() {
    let world = World::with_keys(&[]);
    world.add_a_passkey();
    let (shown, prompts) = mpsc::channel();

    enroll(&world.places(), &world.enclave(), &|prompt| {
        shown.send(prompt.to_owned()).unwrap();
        Ok(String::from(PASSWORD))
    })
    .unwrap();

    assert_eq!(
        prompts.try_iter().collect::<Vec<String>>(),
        ["마스터 비밀번호: "]
    );
}

#[test]
fn a_wrong_recovery_key_writes_no_presence_file_and_changes_none() {
    let world = world_without_a_master_password();
    let presence_file = world.places().presence_file;
    let wrong = [
        (RECOVERY_KEY_OF_ANOTHER_VAULT, "복구 키가 맞지 않습니다"),
        (PASSWORD, "복구 키 형식이 올바르지 않습니다"),
    ];

    for (typed, message) in wrong {
        let failure = world.enroll_with(typed).unwrap_err().to_string();
        assert!(failure.contains(message), "{failure}");
        assert!(!presence_file.exists());
    }
    world.enroll_with(RECOVERY_KEY).unwrap();
    let before = fs::read(&presence_file).unwrap();
    for (typed, _message) in wrong {
        world.enroll_with(typed).unwrap_err();
        assert_eq!(fs::read(&presence_file).unwrap(), before);
    }
}

#[test]
fn what_an_enrollment_with_a_recovery_key_writes_holds_no_part_of_a_key() {
    let world = world_without_a_master_password();
    let secrets: Vec<String> = [
        String::from(RECOVERY_KEY),
        RECOVERY_KEY.replace('-', ""),
        String::from(RECOVERY_KEY_OF_ANOTHER_VAULT),
        RECOVERY_KEY_OF_ANOTHER_VAULT.replace('-', ""),
        STANDARD.encode(world.vault_key),
        hex_of(&world.vault_key),
    ]
    .iter()
    .flat_map(|secret| parts_of_8_characters(secret))
    .collect();

    let written = world
        .enroll_with(RECOVERY_KEY_OF_ANOTHER_VAULT)
        .unwrap_err()
        .to_string();
    world.enroll_with(RECOVERY_KEY).unwrap();

    assert_eq!(written, "복구 키가 맞지 않습니다");
    for part in secrets {
        assert!(
            !written.to_lowercase().contains(&part.to_lowercase()),
            "{part} in {written}"
        );
    }
}

#[test]
fn no_answer_after_an_enrollment_with_a_recovery_key_holds_a_part_of_it() {
    let world = world_without_a_master_password();
    world.enroll_with(RECOVERY_KEY).unwrap();

    let answers = answers_of_its_own(&world).to_lowercase();

    for recovery_key in [RECOVERY_KEY.to_owned(), RECOVERY_KEY.replace('-', "")] {
        for part in parts_of_8_characters(&recovery_key.to_lowercase()) {
            assert!(!answers.contains(&part), "{part} in {answers}");
        }
    }
}

fn world_enrolled_with_the_master_password(service: &Service) -> World {
    World::with_keys(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )])
}

fn run_that_sends_a_request(world: &World) -> u8 {
    let order = order_of(
        names_of(&["measuring-1"]),
        r#"curl -sf -H "x-api-key: $TOKEN" "$ADDRESS/v1/models""#,
    );
    world.run(&order).unwrap()
}

#[test]
fn a_mac_enrolled_with_the_master_password_opens_the_keys_after_a_passkey_was_added() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let world = world_enrolled_with_the_master_password(&service);
    world.add_a_passkey();
    world.start_agent_for(&service);

    assert_eq!(open_the_key(&world), Answer::Opened);
}

#[test]
fn a_mac_enrolled_with_the_master_password_sends_the_value_on_after_the_password_was_taken_out() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let world = world_enrolled_with_the_master_password(&service);
    world.add_a_passkey();
    world.take_the_master_password_out();
    world.start_agent_for(&service);

    let status = run_that_sends_a_request(&world);

    assert_eq!(status, 0);
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(
        service.received().header("x-api-key"),
        value_of("measuring-1")
    );
}

#[test]
fn the_key_that_a_code_gives_opens_a_vault_whose_master_password_was_taken_out() {
    let world = world_without_a_master_password();
    world.start_holding(no_service());

    let status = world.run(&order_of(names_of(&["measuring-1"]), "true"));

    assert_eq!(status.unwrap(), 0);
    assert_eq!(world.prompts(), Vec::<String>::new());
}
