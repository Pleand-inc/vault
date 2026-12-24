#![cfg(test)]

use crate::support::{entries_of, key_entry, World, PASSWORD};
use std::fs;
use std::io;
use std::os::unix::fs::PermissionsExt;
use vault_key::enroll::{enroll, Failure};
use vault_key::presence;
use vault_key::protocol::{Answer, Ask};
use vault_key::sender::Sender;
use vault_key::vault_file;

fn world_with_a_vault() -> World {
    let world = World::new();
    world.write_vault(&entries_of(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]));
    world
}

const ANOTHER_PASSWORD: &str = "another password";

#[test]
fn the_right_password_writes_a_presence_file_for_its_owner_alone_with_the_id_of_the_vault() {
    let world = world_with_a_vault();

    world.enroll_with(PASSWORD).unwrap();

    let file = world.places().presence_file;
    assert_eq!(
        fs::metadata(&file).unwrap().permissions().mode() & 0o777,
        0o600
    );
    assert_eq!(presence::read(&file).unwrap().unwrap().vault_id, world.id);
}

#[test]
fn the_keys_open_after_the_presence_was_given_and_not_before() {
    let world = world_with_a_vault();
    world.enroll_with(PASSWORD).unwrap();
    assert_eq!(world.prompts(), Vec::<String>::new());
    world.start_agent(Sender::with_roots(Vec::new()).unwrap());

    let answer = world.ask(&Ask::Open {
        name: String::from("measuring-1"),
    });

    assert_eq!(answer, Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_wrong_password_writes_no_presence_file() {
    let world = world_with_a_vault();

    let failure = world.enroll_with(ANOTHER_PASSWORD).unwrap_err();

    assert!(matches!(
        failure,
        Failure::Vault(vault_file::Failure::WrongPassword(_))
    ));
    assert!(!world.places().presence_file.exists());
}

#[test]
fn a_wrong_password_leaves_a_presence_file_that_exists_as_it_was() {
    let world = world_with_a_vault();
    world.enroll_with(PASSWORD).unwrap();
    let before = fs::read(world.places().presence_file).unwrap();

    world.enroll_with(ANOTHER_PASSWORD).unwrap_err();

    assert_eq!(fs::read(world.places().presence_file).unwrap(), before);
}

#[test]
fn without_a_terminal_it_writes_no_presence_file() {
    let world = world_with_a_vault();

    let failure = enroll(&world.places(), &world.enclave(), &|_prompt| {
        Err(io::Error::new(io::ErrorKind::NotFound, "no terminal"))
    })
    .unwrap_err();

    assert!(matches!(failure, Failure::NoTerminal(_)));
    assert!(!world.places().presence_file.exists());
}

fn presence_file_of_an_earlier_build() -> presence::PresenceFile {
    serde_json::from_str(include_str!("../fixtures/presence-of-a-software-key.json")).unwrap()
}

#[test]
fn a_presence_file_that_an_earlier_build_wrote_gives_the_key_of_its_vault() {
    let world = World::new();

    let key = presence::unwrap(
        &presence_file_of_an_earlier_build(),
        &world.enclave(),
        "a reason",
    )
    .ok()
    .unwrap();

    assert_eq!(key.bytes(), [7_u8; 32].as_slice());
}

#[test]
fn a_presence_file_with_the_id_of_another_vault_written_into_it_gives_no_key() {
    let world = World::new();
    let mut file = presence_file_of_an_earlier_build();
    file.vault_id = String::from("another-vault");

    let failure = presence::unwrap(&file, &world.enclave(), "a reason")
        .err()
        .unwrap();

    assert!(failure
        .to_string()
        .contains("금고 키가 풀리지 않았습니다: 암호문이 열리지 않았습니다"));
}

#[test]
fn a_folder_in_the_place_of_the_presence_file_is_a_failure_and_no_mac_without_enrollment() {
    let world = World::new();
    fs::create_dir_all(world.places().presence_file).unwrap();

    let failure = presence::read(&world.places().presence_file).err().unwrap();

    assert!(
        matches!(failure, presence::Failure::NotRead(_)),
        "{failure}"
    );
}

#[test]
fn a_mac_that_was_enrolled_before_gets_a_newly_wrapped_key_that_opens_the_keys() {
    let world = world_with_a_vault();
    world.enroll_with(PASSWORD).unwrap();
    let before = fs::read(world.places().presence_file).unwrap();

    world.enroll_with(PASSWORD).unwrap();

    assert_ne!(fs::read(world.places().presence_file).unwrap(), before);
    world.start_agent(Sender::with_roots(Vec::new()).unwrap());
    let answer = world.ask(&Ask::Open {
        name: String::from("measuring-1"),
    });
    assert_eq!(answer, Answer::Opened);
}
