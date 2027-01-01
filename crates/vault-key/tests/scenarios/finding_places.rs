#![cfg(test)]

use crate::support::World;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;
use vault_key::places::{places, places_with, window, Failure};

fn folder_of_vault_in(home: &Path) -> PathBuf {
    home.join("Library/Application Support/vault")
}

fn world_with_the_config(config: &str) -> World {
    let world = World::new();
    fs::create_dir_all(folder_of_vault_in(&world.folder)).unwrap();
    fs::write(
        folder_of_vault_in(&world.folder).join("config.json"),
        config,
    )
    .unwrap();
    world
}

fn vault_file_of(home: &Path, variable: Option<&str>) -> PathBuf {
    places(home, variable).unwrap().vault_file
}

#[test]
fn without_a_variable_and_without_a_config_everything_is_in_the_folder_of_vault() {
    let world = World::new();

    let found = places(&world.folder, None).unwrap();

    let folder = folder_of_vault_in(&world.folder);
    assert_eq!(found.vault_file, folder.join("vault.json"));
    assert_eq!(found.presence_file, folder.join("vault.json.presence"));
    assert_eq!(found.settings_file, folder.join("vault-key.json"));
    assert_eq!(found.record_file, folder.join("vault-key-record.jsonl"));
    let of_the_first = found.of_the_first_account;
    assert_eq!(
        of_the_first.connection_file,
        folder.join("vault-key-connection.json")
    );
    assert_eq!(
        of_the_first.waiting_keys_file,
        folder.join("vault-key-waiting-keys.json")
    );
    assert_eq!(
        of_the_first.settings_of_the_owners_file,
        folder.join("vault-key-settings-of-the-owners.json")
    );
    assert_eq!(
        of_the_first.kept_copies_file,
        folder.join("vault-key-allowed-keys.json")
    );
    assert_eq!(
        found.folder_of_the_further_accounts,
        folder.join("vault-key-accounts")
    );
    assert_eq!(found.socket, folder.join("key/agent.sock"));
}

#[test]
fn the_variable_comes_before_the_config_and_an_empty_variable_does_not() {
    let world = world_with_the_config(r#"{"vaultFile":"/of/the/config.json"}"#);

    for (variable, vault_file) in [
        (Some("/of/the/variable.json"), "/of/the/variable.json"),
        (Some(""), "/of/the/config.json"),
        (None, "/of/the/config.json"),
    ] {
        assert_eq!(
            vault_file_of(&world.folder, variable),
            PathBuf::from(vault_file)
        );
    }
}

#[test]
fn a_path_that_starts_at_the_home_folder_is_under_it() {
    let world = world_with_the_config(r#"{"vaultFile":"~/Drive/keys.json","other":1}"#);
    let home = &world.folder;

    assert_eq!(vault_file_of(home, None), home.join("Drive/keys.json"));
    assert_eq!(
        vault_file_of(home, Some("~/other.json")),
        home.join("other.json")
    );
}

#[test]
fn a_config_without_a_vault_file_gives_the_vault_of_the_folder() {
    let world = world_with_the_config("{}");

    assert_eq!(
        vault_file_of(&world.folder, None),
        folder_of_vault_in(&world.folder).join("vault.json")
    );
}

#[test]
fn a_config_that_is_no_json_is_a_failure() {
    let world = world_with_the_config("not json");

    let failure = places(&world.folder, None).err().unwrap();

    assert!(matches!(failure, Failure::NotAConfig(_)));
}

#[test]
fn a_vault_file_that_is_given_is_taken_as_it_is_written_and_no_config_is_read() {
    let world = world_with_the_config("not json");
    let vault_file = PathBuf::from("~/a vault.json");

    let found = places_with(vault_file.clone(), &world.folder);

    let folder = folder_of_vault_in(&world.folder);
    assert_eq!(found.vault_file, vault_file);
    assert_eq!(
        found.presence_file,
        PathBuf::from("~/a vault.json.presence")
    );
    assert_eq!(found.settings_file, folder.join("vault-key.json"));
    assert_eq!(found.socket, folder.join("key/agent.sock"));
}

#[test]
fn a_folder_in_the_place_of_the_config_is_a_failure_and_no_missing_config() {
    let world = World::new();
    fs::create_dir_all(folder_of_vault_in(&world.folder).join("config.json")).unwrap();

    let failure = places(&world.folder, None).err().unwrap();

    assert!(matches!(failure, Failure::ConfigNotRead(_)), "{failure}");
}

#[test]
fn the_window_is_480_minutes_without_a_settings_file_and_without_key_minutes() {
    let world = World::new();
    let settings_file = world.places().settings_file;

    let without_a_file = window(&settings_file).unwrap();
    fs::write(&settings_file, "{}").unwrap();
    let without_key_minutes = window(&settings_file).unwrap();

    assert_eq!(without_a_file, Duration::from_mins(480));
    assert_eq!(without_key_minutes, Duration::from_mins(480));
}

#[test]
fn settings_that_are_no_json_are_a_failure() {
    let world = World::new();
    fs::write(world.places().settings_file, "not json").unwrap();

    let failure = window(&world.places().settings_file).unwrap_err();

    assert!(matches!(failure, Failure::NotSettings(_)));
}
