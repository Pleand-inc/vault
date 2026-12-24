#![cfg(test)]

use crate::both_languages::{open_with, Extension};
use crate::software_passkey::{list_of, Passkey};
use crate::support::{
    entries_from, fields_in, fields_of, json_of, raw, vault_from, vault_with, FieldsAsWritten,
    World,
};
use serde::Deserialize;
use std::fs;
use std::path::Path;
use vault_file::changing::with_entries;
use vault_file::entry::Field;
use vault_file::form;
use vault_file::opening::{entries_of, key_from_recovery_key};
use vault_file::stored::{vault_in, write_the_vault};

const PASSWORD_OF_THE_EXTENSION: &str = "made by the extension";
const WRITTEN_HERE: &str = r#"[{"id":"here","title":"github","password":"p@ss"}]"#;
const WRITTEN_BY_THE_EXTENSION: &str = r#"[{"id":"js","title":"메일","password":"p@ss"}]"#;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MadeByTheExtension {
    recovery_key: String,
    passkeys: Vec<Passkey>,
}

fn vault_of_the_extension_with_two_passkeys(file: &Path) -> MadeByTheExtension {
    let made = Extension::does("create-with-passkeys", file).with(&[PASSWORD_OF_THE_EXTENSION]);
    serde_json::from_str(&made).unwrap()
}

fn fields_of_the_file(file: &Path) -> FieldsAsWritten {
    fields_in(&fs::read_to_string(file).unwrap())
}

fn slots_in_the_order_of_their_names(file: &Path) -> String {
    let slots: Vec<FieldsAsWritten> =
        serde_json::from_str(fields_of_the_file(file)["passkeys"].get()).unwrap();
    let slots: Vec<FieldsAsWritten> = slots
        .into_iter()
        .map(|mut slot| {
            let wrapped = json_of(&fields_in(slot["wrapped"].get()));
            slot.insert("wrapped".to_owned(), raw(&wrapped));
            slot
        })
        .collect();
    serde_json::to_string(&slots).unwrap()
}

fn titles_in(entries: &str) -> Vec<String> {
    entries_from(entries)
        .iter()
        .map(|entry| entry.text(Field::Title).to_owned())
        .collect()
}

fn titles_that_the_extension_opens_with(passkey: &Passkey, file: &Path) -> Vec<String> {
    titles_in(&Extension::does("open-passkey", file).with(&[&passkey.credential, &passkey.output]))
}

#[test]
fn a_vault_of_the_extension_that_is_written_here_keeps_its_two_passkeys() {
    let world = World::new();
    let file = world.vault_file();
    let made = vault_of_the_extension_with_two_passkeys(&file);
    let slots_at_first = slots_in_the_order_of_their_names(&file);
    assert!(slots_at_first.contains(r#""label":"내 맥북""#));

    let (vault, key) = open_with(&file, PASSWORD_OF_THE_EXTENSION);
    let id = vault.id().to_owned();
    let written = with_entries(vault, &key, &entries_from(WRITTEN_HERE)).unwrap();
    write_the_vault(&file, &written).unwrap();

    assert_eq!(slots_in_the_order_of_their_names(&file), slots_at_first);
    assert_eq!(made.passkeys.len(), 2);
    for passkey in &made.passkeys {
        assert_eq!(
            passkey.key_in(&id, &fields_of_the_file(&file)["passkeys"]),
            key.bytes()
        );
        assert_eq!(
            titles_that_the_extension_opens_with(passkey, &file),
            ["github"]
        );
    }
}

#[test]
fn a_vault_of_this_crate_that_the_extension_writes_keeps_its_two_passkeys() {
    let world = World::new();
    let file = world.vault_file();
    let made = vault_with("[]");
    let passkeys = [Passkey::new(), Passkey::new()];
    let mut slot_with_an_unknown_field = passkeys[1].slot_in(&made);
    slot_with_an_unknown_field.insert("label".to_owned(), raw(r#""내 맥북""#));
    let mut fields = fields_of(&made.vault);
    fields.insert(
        "passkeys".to_owned(),
        list_of(&[passkeys[0].slot_in(&made), slot_with_an_unknown_field]),
    );
    write_the_vault(&file, &vault_from(&fields)).unwrap();
    let slots_at_first = slots_in_the_order_of_their_names(&file);

    Extension::does("write-rk", &file)
        .with(&[made.recovery_key.as_str(), WRITTEN_BY_THE_EXTENSION]);

    assert_eq!(slots_in_the_order_of_their_names(&file), slots_at_first);
    for passkey in &passkeys {
        assert_eq!(
            titles_that_the_extension_opens_with(passkey, &file),
            ["메일"]
        );
    }
}

#[test]
fn a_vault_without_a_master_password_stays_without_one_after_a_write_of_each_side() {
    let world = World::new();
    let file = world.vault_file();
    let made = vault_of_the_extension_with_two_passkeys(&file);
    let mut fields = fields_of_the_file(&file);
    fields.remove("password").unwrap();
    fs::write(&file, json_of(&fields)).unwrap();

    let vault = vault_in(&file).unwrap().unwrap();
    let key = key_from_recovery_key(&vault, &made.recovery_key).unwrap();
    let written = with_entries(vault, &key, &entries_from(WRITTEN_HERE)).unwrap();
    write_the_vault(&file, &written).unwrap();
    assert!(!fields_of_the_file(&file).contains_key("password"));
    let read = Extension::does("open-rk", &file).with(&[&made.recovery_key]);
    assert_eq!(titles_in(&read), ["github"]);

    Extension::does("write-rk", &file)
        .with(&[made.recovery_key.as_str(), WRITTEN_BY_THE_EXTENSION]);
    assert!(!fields_of_the_file(&file).contains_key("password"));
    let vault = vault_in(&file).unwrap().unwrap();
    let key = key_from_recovery_key(&vault, &made.recovery_key).unwrap();
    let entries = entries_of(&vault, &key).unwrap();
    assert_eq!(entries.len(), 1);
    assert_eq!(entries[0].text(Field::Title), "메일");
}

struct Case {
    name: &'static str,
    is_accepted: bool,
    fields: FieldsAsWritten,
}

fn cases_from(fields: &FieldsAsWritten) -> Vec<Case> {
    let without_a_password = || {
        let mut changed = fields.clone();
        changed.remove("password").unwrap();
        changed
    };
    let with = |mut changed: FieldsAsWritten, name: &str, value: &str| {
        changed.insert(name.to_owned(), raw(value));
        changed
    };
    let with_the_first_slot = |name: &str, value: &str| {
        let mut slots: Vec<FieldsAsWritten> =
            serde_json::from_str(fields["passkeys"].get()).unwrap();
        slots[0].insert(name.to_owned(), raw(value));
        with(fields.clone(), "passkeys", list_of(&slots).get())
    };
    let accepted = |name, fields| Case {
        name,
        is_accepted: true,
        fields,
    };
    let refused = |name, fields| Case {
        name,
        is_accepted: false,
        fields,
    };
    vec![
        accepted("as it is", fields.clone()),
        accepted("passkeys without a master password", without_a_password()),
        accepted(
            "a master password and an empty list",
            with(fields.clone(), "passkeys", "[]"),
        ),
        refused(
            "passkeys as an object",
            with(fields.clone(), "passkeys", "{}"),
        ),
        refused("passkeys as null", with(fields.clone(), "passkeys", "null")),
        refused(
            "passkeys as a text",
            with(fields.clone(), "passkeys", r#""none""#),
        ),
        refused("null as a slot", with(fields.clone(), "passkeys", "[null]")),
        refused(
            "a slot of another kdf",
            with_the_first_slot("kdf", r#""PBKDF2-SHA256""#),
        ),
        refused(
            "a number as credential",
            with_the_first_slot("credential", "7"),
        ),
        refused("a short salt", with_the_first_slot("salt", r#""AAAA""#)),
        refused("an empty wrapped", with_the_first_slot("wrapped", "{}")),
        refused(
            "neither a master password nor a passkey",
            with(without_a_password(), "passkeys", "[]"),
        ),
        refused("password as null", with(fields.clone(), "password", "null")),
    ]
}

#[test]
fn both_sides_accept_and_refuse_the_same_files() {
    let world = World::new();
    vault_of_the_extension_with_two_passkeys(&world.vault_file());
    let cases = cases_from(&fields_of_the_file(&world.vault_file()));
    let files: Vec<_> = (0..cases.len())
        .map(|number| world.folder.join(format!("{number}.json")))
        .collect();
    for (case, file) in cases.iter().zip(&files) {
        fs::write(file, json_of(&case.fields)).unwrap();
    }

    let by_the_extension = Extension::does("accepts", &files[0]).with(&files[1..]);
    let by_the_extension: Vec<bool> = serde_json::from_str(&by_the_extension).unwrap();

    assert_eq!(by_the_extension.len(), cases.len());
    for (case, is_accepted_there) in cases.iter().zip(by_the_extension) {
        let is_accepted_here = form::read(json_of(&case.fields).as_bytes()).is_ok();
        assert_eq!(
            [is_accepted_here, is_accepted_there],
            [case.is_accepted; 2],
            "{}",
            case.name
        );
    }
}
