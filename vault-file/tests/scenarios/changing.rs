#![cfg(test)]

use crate::software_passkey::{list_of, Passkey};
use crate::support::{
    data_in, entries_from, fields_of, json_of_entries, raw, slot_in, text_in, vault_from,
    vault_with, FieldsAsWritten, ONE_LOGIN, PASSWORD,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::collections::HashSet;
use std::thread;
use std::time::Duration;
use vault_file::changing::{
    new_vault, with_a_new_recovery_key, with_entries, with_password, with_the_password_of,
    with_the_recovery_key_of, Failure,
};
use vault_file::entry::Entry;
use vault_file::form::{self, Vault};
use vault_file::opening::{entries_of, key_from_password, key_from_recovery_key};

const ANOTHER_PASSWORD: &str = "new password 123";

fn names_in_the_text_of(vault: &Vault) -> Vec<String> {
    vault
        .text()
        .unwrap()
        .lines()
        .filter_map(|line| line.strip_prefix("  \""))
        .filter_map(|line| line.split_once("\": "))
        .map(|(name, _value)| name.to_owned())
        .collect()
}

fn the_same_in(one: &FieldsAsWritten, other: &FieldsAsWritten) -> Vec<String> {
    one.iter()
        .filter(|(name, value)| other[name.as_str()].get() == value.get())
        .map(|(name, _value)| name.clone())
        .collect()
}

#[test]
fn a_new_vault_is_written_with_two_spaces_before_each_field_in_the_order_of_the_form() {
    let vault = new_vault(PASSWORD).unwrap().vault;

    let text = vault.text().unwrap();

    assert_eq!(
        names_in_the_text_of(&vault),
        [
            "format",
            "version",
            "id",
            "createdAt",
            "updatedAt",
            "password",
            "recovery",
            "data"
        ]
    );
    assert!(text.starts_with("{\n  \"format\": \"chrome-vault\",\n  \"version\": 1,\n"));
    assert!(text.ends_with("\n}\n"));
}

#[test]
fn a_new_vault_has_an_identifier_of_16_bytes_one_time_and_no_entry() {
    let made = new_vault(PASSWORD).unwrap();
    let fields = fields_of(&made.vault);

    assert_eq!(STANDARD.decode(made.vault.id()).unwrap().len(), 16);
    assert_eq!(text_in(&fields["createdAt"]), text_in(&fields["updatedAt"]));
    assert!(entries_of(&made.vault, &made.key).unwrap().is_empty());
}

#[test]
fn the_fields_of_a_file_are_written_in_the_order_of_the_form_whatever_order_they_had() {
    let made = vault_with(ONE_LOGIN);
    let mut fields = fields_of(&made.vault);
    fields.insert(
        "connectedAt".to_owned(),
        raw(r#""2026-12-20T01:02:03.004Z""#),
    );
    fields.insert(
        "passkeys".to_owned(),
        list_of(&[Passkey::new().slot_in(&made)]),
    );

    let written = with_password(vault_from(&fields), &made.key, ANOTHER_PASSWORD).unwrap();

    assert_eq!(
        names_in_the_text_of(&written),
        [
            "format",
            "version",
            "id",
            "createdAt",
            "updatedAt",
            "connectedAt",
            "password",
            "recovery",
            "passkeys",
            "data"
        ]
    );
}

#[test]
fn a_write_keeps_a_field_that_no_program_knows_in_a_slot_of_a_passkey_and_drops_one_of_the_file() {
    let made = vault_with(ONE_LOGIN);
    let mut slot = Passkey::new().slot_in(&made);
    slot.insert("label".to_owned(), raw(r#"{"order":12345678901234567890}"#));
    let mut fields = fields_of(&made.vault);
    fields.insert("later".to_owned(), raw("true"));
    fields.insert("passkeys".to_owned(), list_of(&[slot]));

    let written = with_entries(vault_from(&fields), &made.key, &[]).unwrap();

    let fields = fields_of(&written);
    let slots: Vec<FieldsAsWritten> = serde_json::from_str(fields["passkeys"].get()).unwrap();
    let label: FieldsAsWritten = serde_json::from_str(slots[0]["label"].get()).unwrap();
    assert!(!fields.contains_key("later"));
    assert_eq!(label["order"].get(), "12345678901234567890");
}

#[test]
fn an_entry_that_is_added_and_taken_out_again_gives_three_files_with_values_of_their_own() {
    let made = vault_with(ONE_LOGIN);
    let first = fields_of(&made.vault);
    thread::sleep(Duration::from_millis(5));
    let mut entries = entries_from(ONE_LOGIN);
    entries.push(Entry::new_at("2026-12-24T01:02:03.004Z").unwrap());
    let vault = with_entries(made.vault, &made.key, &entries).unwrap();
    let second = fields_of(&vault);
    thread::sleep(Duration::from_millis(5));
    let vault = with_entries(vault, &made.key, &entries_from(ONE_LOGIN)).unwrap();
    let third = fields_of(&vault);

    for (one, other) in [(&first, &second), (&second, &third), (&first, &third)] {
        assert_ne!(data_in(one).iv, data_in(other).iv);
        assert_ne!(data_in(one).ct, data_in(other).ct);
        assert_eq!(
            the_same_in(one, other),
            [
                "createdAt",
                "format",
                "id",
                "password",
                "recovery",
                "version"
            ]
        );
    }
}

#[test]
fn a_new_password_and_a_new_recovery_key_each_wrap_the_key_anew_and_leave_the_other_values() {
    let made = vault_with(ONE_LOGIN);
    let first = fields_of(&made.vault);
    thread::sleep(Duration::from_millis(5));
    let vault = with_password(made.vault, &made.key, ANOTHER_PASSWORD).unwrap();
    let second = fields_of(&vault);
    thread::sleep(Duration::from_millis(5));
    let (vault, _recovery_key) = with_a_new_recovery_key(vault, &made.key).unwrap();
    let third = fields_of(&vault);

    let ivs: HashSet<String> = [
        slot_in(&first, "password").wrapped.iv,
        slot_in(&first, "recovery").wrapped.iv,
        data_in(&first).iv,
        slot_in(&second, "password").wrapped.iv,
        slot_in(&third, "recovery").wrapped.iv,
    ]
    .into();
    assert_eq!(ivs.len(), 5);
    assert_eq!(
        the_same_in(&first, &second),
        ["createdAt", "data", "format", "id", "recovery", "version"]
    );
    assert_eq!(
        the_same_in(&second, &third),
        ["createdAt", "data", "format", "id", "password", "version"]
    );
}

#[test]
fn the_same_password_set_twice_gets_a_salt_of_its_own_and_600_000_iterations_each_time() {
    let made = vault_with(ONE_LOGIN);
    let once = with_password(made.vault, &made.key, ANOTHER_PASSWORD).unwrap();
    let slot_after_the_first = slot_in(&fields_of(&once), "password");
    assert!(key_from_password(&once, ANOTHER_PASSWORD).is_ok());

    let twice = with_password(once, &made.key, ANOTHER_PASSWORD).unwrap();
    let slot_after_the_second = slot_in(&fields_of(&twice), "password");

    assert!(key_from_password(&twice, ANOTHER_PASSWORD).is_ok());
    assert_ne!(slot_after_the_first.salt, slot_after_the_second.salt);
    assert_ne!(
        slot_after_the_first.wrapped.ct,
        slot_after_the_second.wrapped.ct
    );
    assert_eq!(
        [
            slot_after_the_first.iterations,
            slot_after_the_second.iterations
        ],
        [Some(600_000), Some(600_000)]
    );
}

#[test]
fn a_new_secret_opens_the_vault_and_the_one_before_it_does_not() {
    let made = vault_with(ONE_LOGIN);
    let vault = with_password(made.vault, &made.key, ANOTHER_PASSWORD).unwrap();
    assert!(key_from_password(&vault, PASSWORD).is_err());
    assert!(key_from_recovery_key(&vault, &made.recovery_key).is_ok());

    let (vault, recovery_key) = with_a_new_recovery_key(vault, &made.key).unwrap();

    assert!(key_from_recovery_key(&vault, &made.recovery_key).is_err());
    let key = key_from_recovery_key(&vault, &recovery_key).unwrap();
    assert_eq!(
        json_of_entries(&entries_of(&vault, &key).unwrap()),
        ONE_LOGIN
    );
}

#[test]
fn a_new_secret_goes_onto_a_vault_that_got_an_entry_meanwhile() {
    let made = vault_with("[]");
    let changed = with_password(made.vault.clone(), &made.key, ANOTHER_PASSWORD).unwrap();
    let (changed, recovery_key) = with_a_new_recovery_key(changed, &made.key).unwrap();
    let latest = with_entries(made.vault, &made.key, &entries_from(ONE_LOGIN)).unwrap();

    let latest = with_the_password_of(&changed, latest);
    assert!(key_from_password(&latest, ANOTHER_PASSWORD).is_ok());
    assert!(key_from_recovery_key(&latest, &made.recovery_key).is_ok());

    let latest = with_the_recovery_key_of(&changed, latest);
    let key = key_from_recovery_key(&latest, &recovery_key).unwrap();
    assert_eq!(
        json_of_entries(&entries_of(&latest, &key).unwrap()),
        ONE_LOGIN
    );
}

#[test]
fn a_password_that_is_too_short_makes_no_vault_and_changes_none() {
    let made = vault_with(ONE_LOGIN);

    assert!(matches!(new_vault("short"), Err(Failure::PasswordTooShort)));
    assert!(matches!(
        with_password(made.vault, &made.key, "short"),
        Err(Failure::PasswordTooShort)
    ));
}

#[test]
fn the_text_of_a_vault_holds_no_word_of_its_entries() {
    let made = vault_with(
        r#"[{"id":"e1","password":"S3cret!pw","title":"메일","url":"https://mail.example.com","username":"alice"}]"#,
    );

    let text = made.vault.text().unwrap();

    for word in ["alice", "S3cret", "mail.example.com", "메일"] {
        assert!(!text.contains(word), "{word}");
    }
}

#[test]
fn fields_that_a_later_program_gave_an_entry_stay_when_another_entry_is_added() {
    let of_a_later_program = r#"{"folder":{"name":"일","open":true},"id":"later","notes":["a","list"],"order":12345678901234567890}"#;
    let made = vault_with(&format!("[{of_a_later_program}]"));
    let vault = form::read(made.vault.text().unwrap().as_bytes()).unwrap();
    let mut entries = entries_of(&vault, &made.key).unwrap();
    entries.push(Entry::new_at("2026-12-24T01:02:03.004Z").unwrap());

    let written = with_entries(vault, &made.key, &entries).unwrap();

    let read = entries_of(&written, &made.key).unwrap();
    assert_eq!(read.len(), 2);
    assert_eq!(serde_json::to_string(&read[0]).unwrap(), of_a_later_program);
}
