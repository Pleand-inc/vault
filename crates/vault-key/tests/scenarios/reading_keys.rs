#![cfg(test)]

use crate::support::{
    asked, entries_of, key_entry, maker, value_of, with_fields, World, PASSWORD, RECOVERY_KEY,
    RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE,
};
use crate::vault_on_disk::VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD;
use ::vault_file::asked_keys::Importance;
use std::fs;
use std::slice;
use vault_key::keys::{keys_of, Key, Level, Scheme};
use vault_key::vault_file::{self, Entry, VaultKey};

fn keys_by_the_six_types(entries: Vec<Entry>) -> Vec<Key> {
    keys_of(entries, &|_owner: Option<&str>| {
        Importance::of_the_six_types()
    })
    .into_iter()
    .map(|held| held.key)
    .collect()
}

pub fn keys_in(entries: &[String]) -> Vec<Key> {
    let world = World::new();
    world.write_vault(&entries_of(entries));
    let vault = vault_file::read(&fs::read_to_string(world.places().vault_file).unwrap()).unwrap();
    let key = VaultKey::from_bytes(&world.vault_key).unwrap();
    keys_by_the_six_types(vault.entries(&key).unwrap())
}

const NO_NAMES: [&str; 0] = [];

fn names_in(entries: &[String]) -> Vec<String> {
    keys_in(entries).into_iter().map(|key| key.name).collect()
}

fn entry_with(kind_and_scheme: &str, address: &str) -> String {
    format!(
        r#"{{"id":"1","title":"measuring-1","url":"{address}","username":"","password":"secret"{kind_and_scheme}}}"#
    )
}

#[test]
fn an_entry_without_a_kind_is_no_key() {
    assert_eq!(
        names_in(&[entry_with("", "https://api.anthropic.com/v1/")]),
        NO_NAMES
    );
}

#[test]
fn an_entry_of_another_kind_or_a_key_without_an_address_is_no_key() {
    let entries = [
        entry_with(r#","kind":"login","scheme":"bearer""#, "https://a.example/"),
        String::from(
            r#"{"id":"1","title":"measuring-1","username":"","password":"secret","kind":"key","scheme":"bearer"}"#,
        ),
    ];

    for entry in entries {
        assert_eq!(names_in(slice::from_ref(&entry)), NO_NAMES, "{entry}");
    }
}

#[test]
fn a_key_of_each_scheme_is_found_by_its_title() {
    let keys = keys_in(&[
        key_entry("one", "https://api.anthropic.com/v1/", "x-api-key"),
        key_entry(
            "two",
            "https://project.supabase.co/rest/v1/",
            "apikey-and-bearer",
        ),
        key_entry(
            "three",
            "https://account.r2.cloudflarestorage.com/records/",
            "sigv4",
        ),
        key_entry("four", "https://api.anthropic.com/", "bearer"),
    ]);

    let found: Vec<(&str, Scheme)> = keys
        .iter()
        .map(|key| (key.name.as_str(), key.scheme))
        .collect();
    assert_eq!(
        found,
        [
            ("one", Scheme::XApiKey),
            ("two", Scheme::ApikeyAndBearer),
            ("three", Scheme::Sigv4),
            ("four", Scheme::Bearer)
        ]
    );
}

#[test]
fn a_key_holds_its_host_its_path_its_access_key_id_and_its_value() {
    let keys = keys_in(&[key_entry(
        "three",
        "https://account.example:8443/records/",
        "sigv4",
    )]);

    let key = keys.first().unwrap();
    assert_eq!(key.host, "account.example:8443");
    assert_eq!(key.path, "/records/");
    assert_eq!(key.access_key_id, "access-key-id-of-three");
    assert_eq!(key.value.as_str(), value_of("three"));
}

#[test]
fn an_address_without_a_path_has_the_path_of_the_root() {
    let keys = keys_in(&[key_entry("one", "https://api.anthropic.com", "x-api-key")]);

    assert_eq!(keys.first().unwrap().path, "/");
}

#[test]
fn a_key_with_an_address_or_a_scheme_of_another_form_is_no_key() {
    let of_another_form = [
        key_entry("one", "http://api.anthropic.com/v1/", "x-api-key"),
        key_entry("one", "https:///v1/", "x-api-key"),
        key_entry("one", "https://user@api.anthropic.com/v1/", "x-api-key"),
        key_entry(
            "one",
            "https://api.anthropic.com/v1/?beta=true",
            "x-api-key",
        ),
        key_entry("one", "https://api.anthropic.com/v1/", "basic"),
        entry_with(r#","kind":"key""#, "https://api.anthropic.com/v1/"),
    ];

    for entry in of_another_form {
        assert_eq!(names_in(slice::from_ref(&entry)), NO_NAMES, "{entry}");
    }
}

fn key_with(fields: &str) -> String {
    with_fields(
        &key_entry("records", "https://api.example.com/", "bearer"),
        fields,
    )
}

#[test]
fn a_key_holds_its_environment_and_its_level() {
    let of_32_letters = "e".repeat(32);
    let environments = ["production", "a", "eu-1", &of_32_letters];
    let mut entries = environments
        .map(|environment| key_with(&format!(r#""environment":"{environment}""#)))
        .to_vec();
    entries[0] = asked(&entries[0]);
    entries.push(key_with(r#""level":"asked""#));

    let found: Vec<(Option<String>, Level)> = keys_in(&entries)
        .into_iter()
        .map(|key| (key.environment, key.level))
        .collect();

    assert_eq!(
        found,
        [
            (Some(String::from("production")), Level::Asked),
            (Some(String::from("a")), Level::Open),
            (Some(String::from("eu-1")), Level::Open),
            (Some(of_32_letters), Level::Open),
            (None, Level::Asked),
        ]
    );
}

#[test]
fn a_key_with_an_environment_or_a_level_of_another_form_is_no_key() {
    let of_another_form = [
        String::from(r#""environment":"Production""#),
        String::from(r#""environment":"""#),
        format!(r#""environment":"{}""#, "e".repeat(33)),
        String::from(r#""environment":"eu_1""#),
        String::from(r#""environment":1"#),
        String::from(r#""level":"open""#),
        String::from(r#""level":"high""#),
        String::from(r#""level":true"#),
    ];

    for fields in of_another_form {
        assert_eq!(names_in(&[key_with(&fields)]), NO_NAMES, "{fields}");
    }
}

#[test]
fn a_key_with_a_type_or_a_choice_of_another_form_is_a_key() {
    for fields in [
        r#""type":"other""#,
        r#""type":7"#,
        r#""confirmation":"high""#,
        r#""confirmation":"""#,
        r#""confirmation":7"#,
    ] {
        assert_eq!(names_in(&[key_with(fields)]), ["records"], "{fields}");
    }
}

#[test]
fn a_maker_is_no_key_and_the_key_beside_it_is_one() {
    let entries = [
        key_entry("records", "https://a.example/", "bearer"),
        maker(&key_entry("records-maker", "https://a.example/", "bearer")),
    ];

    assert_eq!(names_in(&entries), ["records"]);
}

#[test]
fn a_key_that_moved_to_an_entry_of_the_file_is_no_key_and_each_other_is_one() {
    let login = String::from(r#"{"id":"login","title":"portal","password":"secret"}"#);
    let entries = [
        (r#""movedTo":"login""#, false),
        (r#""movedTo":"absent""#, true),
        (r#""movedTo":"""#, true),
        (r#""movedTo":{"id":"login"}"#, true),
    ];

    for (fields, is_a_key) in entries {
        let found = names_in(&[key_with(fields), login.clone()]);
        assert_eq!(found == ["records"], is_a_key, "{fields}: {found:?}");
    }
}

fn key_that_moved(name: &str, target: &str) -> String {
    with_fields(
        &key_entry(name, "https://api.example.com/", "bearer"),
        &format!(r#""movedTo":"{target}""#),
    )
}

#[test]
fn each_key_whose_moves_lead_back_to_it_is_one_and_a_key_that_moved_to_it_is_none() {
    let circles: [&[(&str, &str)]; 3] = [
        &[("a", "a")],
        &[("a", "b"), ("b", "a")],
        &[("a", "b"), ("b", "c"), ("c", "a")],
    ];

    for circle in circles {
        let of_the_circle: Vec<&str> = circle.iter().map(|(name, _)| *name).collect();
        let mut entries = vec![key_that_moved("old", "a")];
        entries.extend(
            circle
                .iter()
                .map(|(name, target)| key_that_moved(name, target)),
        );
        assert_eq!(names_in(&entries), of_the_circle);
    }
}

fn assert_gives_the_key_that_go_wrote(text: &str, typed: &str) {
    let vault = vault_file::read(text).unwrap();

    let keys = keys_by_the_six_types(vault.entries(&vault.key_from(typed).unwrap()).unwrap());

    let key = keys.first().unwrap();
    assert_eq!(keys.len(), 1);
    assert_eq!(key.name, "records");
    assert_eq!(key.host, "example.r2.cloudflarestorage.com");
    assert_eq!(key.path, "/records/");
    assert_eq!(key.scheme, Scheme::Sigv4);
    assert_eq!(key.access_key_id, "access-key-id");
    assert_eq!(key.value.as_str(), "value-of-the-key");
}

#[test]
fn a_vault_that_the_go_code_wrote_gives_its_key_to_the_master_password() {
    assert_gives_the_key_that_go_wrote(include_str!("../fixtures/made-by-go.json"), PASSWORD);
}

#[test]
fn a_vault_that_the_go_code_wrote_without_a_master_password_gives_its_key_to_the_recovery_key() {
    assert_gives_the_key_that_go_wrote(
        VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD,
        RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE,
    );
}

#[test]
fn a_recovery_slot_that_is_missing_or_of_another_kdf_opens_no_vault() {
    let without_a_slot = r#"{"format":"chrome-vault","version":1,"id":"a","passkeys":[{}]}"#;
    let of_another_kdf = r#"{"format":"chrome-vault","version":1,"id":"a","recovery":{"kdf":"scrypt","salt":"","wrapped":{"iv":"","ct":""}},"passkeys":[{}]}"#;

    for (text, failure) in [
        (without_a_slot, "NoRecoverySlot"),
        (of_another_kdf, "AnotherRecoveryKdf"),
    ] {
        let vault = vault_file::read(text).unwrap();
        let refused = format!("{:?}", vault.key_from(RECOVERY_KEY).err().unwrap());
        assert!(refused.starts_with(failure), "{refused}");
    }
}

#[test]
fn a_wrong_password_does_not_open_a_vault_that_the_go_code_wrote() {
    let vault = vault_file::read(include_str!("../fixtures/made-by-go.json")).unwrap();

    let failure = vault.key_from("another password").err().unwrap();

    assert!(matches!(failure, vault_file::Failure::WrongPassword(_)));
    assert!(failure
        .to_string()
        .contains("마스터 비밀번호가 맞지 않습니다"));
}

#[test]
fn a_file_that_is_no_vault_of_this_format_is_refused() {
    let of_another_form = [
        ("not json", "NotAVault"),
        (
            r#"{"format":"other","version":1,"id":"a","password":{"kdf":"PBKDF2-SHA256","iterations":600000,"salt":"","wrapped":{"iv":"","ct":""}}}"#,
            "AnotherFormat",
        ),
        (
            r#"{"format":"chrome-vault","version":2,"id":"a","password":{"kdf":"PBKDF2-SHA256","iterations":600000,"salt":"","wrapped":{"iv":"","ct":""}}}"#,
            "AnotherVersion",
        ),
        (
            r#"{"format":"chrome-vault","version":1,"id":"a","password":{"kdf":"scrypt","iterations":600000,"salt":"","wrapped":{"iv":"","ct":""}}}"#,
            "AnotherKdf",
        ),
        (
            r#"{"format":"chrome-vault","version":1,"id":"a","password":{"kdf":"PBKDF2-SHA256","iterations":99999,"salt":"","wrapped":{"iv":"","ct":""}}}"#,
            "IterationsOutOfRange",
        ),
        (
            r#"{"format":"chrome-vault","version":1,"id":"a","password":{"kdf":"PBKDF2-SHA256","iterations":10000001,"salt":"","wrapped":{"iv":"","ct":""}}}"#,
            "IterationsOutOfRange",
        ),
        (
            r#"{"format":"chrome-vault","version":1,"id":"a"}"#,
            "NoPasswordAndNoPasskey",
        ),
        (
            r#"{"format":"chrome-vault","version":1,"id":"a","passkeys":[]}"#,
            "NoPasswordAndNoPasskey",
        ),
    ];

    for (text, failure) in of_another_form {
        let refused = format!("{:?}", vault_file::read(text).err().unwrap());
        assert!(refused.starts_with(failure), "{refused}");
    }
}
