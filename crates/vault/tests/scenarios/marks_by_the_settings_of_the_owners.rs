#![cfg(test)]

use crate::connecting_the_commands::success;
use crate::entries_of_other_programs::with;
use crate::keeping_the_settings_of_the_owners::settings_for;
use crate::keys::{adds_a_key, key_of, shown_by, COUNTS_LATER};
use crate::mac_with_commands::{answered_to, Mac, DEVICE};
use crate::support::{list_of, vault_with};
use crate::without_a_master_password::{
    put_passkeys_in_the_place_of_the_password, PROMPT_FOR_A_KEY,
};
use std::fs;
use vault_file::changing::NewVault;
use vault_file::sealed::seal;

const COMPANY: &str = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
const USAGE_FEES_ALONE_FOR_THE_PERSON: &str = r#"{"person":{"usual":{"count":8,"unit":"hour"},"important":{"count":15,"unit":"minute"},"importantTypes":["usage-fees"]},"companies":[{"company":"bbbbbbbb-cccc-4ddd-8eee-ffffffffffff","usual":{"count":8,"unit":"hour"},"important":{"count":15,"unit":"minute"},"importantTypes":["sending-and-malls","customer-data","server-secrets","service-management"]}]}"#;
const LIST: [&str; 3] = ["key", "list", "--vault"];
const MARK: &str = "[중요한 키]";

fn key_named(name: &str, fields: &[&str]) -> String {
    let key = key_of("", "")
        .replace("key of ", name)
        .replace("records", name);
    if fields.is_empty() {
        key
    } else {
        with(&key, fields)
    }
}

fn keys_of_two_owners() -> String {
    let of_the_company = format!(r#""company":"{COMPANY}""#);
    let runs_a_service = r#""type":"service-management""#;
    list_of(&[
        &key_named("first", &[]),
        &key_named("panel", &[runs_a_service]),
        &key_named("board", &[runs_a_service]),
        &key_named("meter", &[r#""type":"usage-fees""#]),
        &key_named("ledger", &[&of_the_company]),
        &key_named("site", &[runs_a_service, &of_the_company]),
    ])
}

fn copy_for(made: &NewVault) -> String {
    let bound_to = format!(
        "vault-key/settings-of-the-keys/v1/{}/{DEVICE}",
        made.vault.id()
    );
    let copy = seal(
        made.key.bytes(),
        USAGE_FEES_ALONE_FOR_THE_PERSON.as_bytes(),
        &bound_to,
    );
    serde_json::to_string(&copy.unwrap()).unwrap()
}

fn connected_mac_that_follows_its_copy() -> (Mac, NewVault) {
    let (mac, mut host, _keys) = Mac::connected();
    let made = vault_with(&keys_of_two_owners());
    mac.world.write(&made.vault);
    let answered = answered_to(&mut host, &settings_for(DEVICE, &copy_for(&made)));
    assert_eq!(answered, success());
    (mac, made)
}

fn marked_in(list: &str) -> Vec<&str> {
    list.lines()
        .filter(|line| line.contains(MARK))
        .filter_map(|line| line.split_whitespace().next())
        .collect()
}

#[test]
fn the_list_marks_each_key_by_the_settings_of_its_owner() {
    let (mac, made) = connected_mac_that_follows_its_copy();

    let with_the_password = shown_by(&mac.world, &LIST);
    put_passkeys_in_the_place_of_the_password(&mac.world);
    let mut terminal = mac.world.runs(&LIST);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    terminal.ends_with(0);

    assert_eq!(marked_in(&with_the_password), ["meter", "site"]);
    assert_eq!(marked_in(&terminal.screen()), ["meter", "site"]);
}

#[test]
fn a_key_that_leaves_the_important_types_of_its_owner_counts_from_the_next_opening() {
    let (mac, _made) = connected_mac_that_follows_its_copy();

    let said = adds_a_key(
        &mac.world,
        &[
            "key",
            "add",
            "meter",
            "--vault",
            "--scheme",
            "bearer",
            "--url",
            "https://old.example.com/",
            "--type",
            "team-internal",
        ],
        true,
    );

    assert_eq!(said, format!("수정했습니다: meter.{COUNTS_LATER}"));
}

#[test]
fn a_mac_without_a_connection_marks_by_the_six_types_beside_the_file_of_a_copy() {
    let mac = Mac::new();
    let made = vault_with(&keys_of_two_owners());
    mac.world.write(&made.vault);
    fs::create_dir_all(mac.folder_of_the_settings()).unwrap();
    fs::write(mac.settings_of_the_owners_file(), copy_for(&made)).unwrap();

    assert_eq!(
        marked_in(&shown_by(&mac.world, &LIST)),
        ["board", "panel", "site"]
    );
}
