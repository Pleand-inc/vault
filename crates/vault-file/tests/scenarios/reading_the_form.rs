#![cfg(test)]

use crate::software_passkey::{list_of, Passkey};
use crate::support::{
    fields_in, fields_of, json_of, raw, vault_from, vault_with, FieldsAsWritten, ONE_LOGIN,
};
use serde_json::value::RawValue;
use vault_file::form::{self, Failure};
use vault_file::{fields, passkeys, slots};

fn refusal_of(fields: &FieldsAsWritten) -> Failure {
    form::read(json_of(fields).as_bytes()).err().unwrap()
}

fn with(fields: &FieldsAsWritten, name: &str, value: &str) -> FieldsAsWritten {
    let mut changed = fields.clone();
    changed.insert(name.to_owned(), raw(value));
    changed
}

fn without(fields: &FieldsAsWritten, name: &str) -> FieldsAsWritten {
    let mut changed = fields.clone();
    changed.remove(name).unwrap();
    changed
}

fn within(
    fields: &FieldsAsWritten,
    name: &str,
    changed: impl FnOnce(&FieldsAsWritten) -> FieldsAsWritten,
) -> FieldsAsWritten {
    let inner = changed(&fields_in(fields[name].get()));
    with(fields, name, &json_of(&inner))
}

fn names_the_field(failure: &fields::Failure, name: &str) -> bool {
    match failure {
        fields::Failure::NotAnObject(_) => false,
        fields::Failure::Missing(field)
        | fields::Failure::Empty(field)
        | fields::Failure::OfAnotherKind(field, _) => field == name,
    }
}

#[test]
fn a_text_that_is_no_json_object_is_no_vault() {
    for text in ["not json", "", "[1]", "null", "7", r#"["chrome-vault",1]"#] {
        let failure = form::read(text.as_bytes()).err().unwrap();

        assert!(matches!(failure, Failure::NotAnObject(_)), "{text}");
    }
}

#[test]
fn a_file_without_the_format_or_with_another_one_is_no_vault() {
    let fields = fields_of(&vault_with(ONE_LOGIN).vault);

    assert!(matches!(
        refusal_of(&without(&fields, "format")),
        Failure::NoFormat(_)
    ));
    assert!(matches!(
        refusal_of(&with(&fields, "format", r#""other""#)),
        Failure::AnotherFormat(format) if format == "other"
    ));
}

#[test]
fn another_version_is_told_with_its_number_also_when_the_rest_has_a_form_of_its_own() {
    for text in [
        r#"{"format":"chrome-vault","version":2}"#,
        r#"{"format":"chrome-vault","version":2,"id":7,"password":["new"],"recovery":null}"#,
    ] {
        let failure = form::read(text.as_bytes()).err().unwrap();

        assert!(matches!(failure, Failure::AnotherVersion(2)), "{text}");
    }
    assert!(matches!(
        form::read(br#"{"format":"chrome-vault"}"#),
        Err(Failure::NoVersion(_))
    ));
}

#[test]
fn a_field_that_a_vault_needs_is_told_when_it_is_missing_empty_or_of_another_kind() {
    let fields = fields_of(&vault_with(ONE_LOGIN).vault);
    let part_without = |part: &str, name: &str| within(&fields, part, |inner| without(inner, name));
    let wrapped_without = |slot: &str, name: &str| {
        within(&fields, slot, |inner| {
            within(inner, "wrapped", |wrapped| without(wrapped, name))
        })
    };

    for (faulty, name) in [
        (without(&fields, "id"), "id"),
        (with(&fields, "id", r#""""#), "id"),
        (with(&fields, "password", "null"), "password"),
        (part_without("password", "kdf"), "kdf"),
        (part_without("password", "salt"), "salt"),
        (part_without("password", "wrapped"), "wrapped"),
        (part_without("password", "iterations"), "iterations"),
        (wrapped_without("password", "iv"), "iv"),
        (wrapped_without("password", "ct"), "ct"),
        (without(&fields, "recovery"), "recovery"),
        (with(&fields, "recovery", "null"), "recovery"),
        (part_without("recovery", "kdf"), "kdf"),
        (part_without("recovery", "salt"), "salt"),
        (part_without("recovery", "wrapped"), "wrapped"),
        (wrapped_without("recovery", "iv"), "iv"),
        (wrapped_without("recovery", "ct"), "ct"),
        (part_without("data", "iv"), "iv"),
        (part_without("data", "ct"), "ct"),
        (with(&fields, "createdAt", "7"), "createdAt"),
        (with(&fields, "updatedAt", "7"), "updatedAt"),
    ] {
        let failure = refusal_of(&faulty);

        assert!(
            matches!(&failure, Failure::Field(field) if names_the_field(field, name)),
            "{name}: {failure:?}"
        );
    }
}

#[test]
fn a_slot_of_another_kdf_is_refused_with_its_name() {
    let fields = fields_of(&vault_with(ONE_LOGIN).vault);
    let of_scrypt = |slot: &str| within(&fields, slot, |inner| with(inner, "kdf", r#""scrypt""#));

    assert!(matches!(
        refusal_of(&of_scrypt("password")),
        Failure::Slot(slots::Failure::AnotherPasswordKdf(kdf)) if kdf == "scrypt"
    ));
    assert!(matches!(
        refusal_of(&of_scrypt("recovery")),
        Failure::Slot(slots::Failure::AnotherRecoveryKdf(kdf)) if kdf == "scrypt"
    ));
}

#[test]
fn from_100_000_to_10_000_000_iterations_are_accepted() {
    let fields = fields_of(&vault_with(ONE_LOGIN).vault);
    let with_iterations = |iterations: u32| {
        within(&fields, "password", |slot| {
            with(slot, "iterations", &iterations.to_string())
        })
    };

    for iterations in [100_000, 10_000_000] {
        assert!(vault_from(&with_iterations(iterations)).has_a_master_password());
    }
    for iterations in [99_999, 10_000_001] {
        assert!(matches!(
            refusal_of(&with_iterations(iterations)),
            Failure::Slot(slots::Failure::IterationsOutOfRange(told)) if told == iterations
        ));
    }
}

#[test]
fn a_vault_without_a_master_password_needs_a_passkey() {
    let made = vault_with(ONE_LOGIN);
    let without_a_password = without(&fields_of(&made.vault), "password");
    let slots = list_of(&[Passkey::new().slot_in(&made)]);

    let with_a_passkey = vault_from(&with(&without_a_password, "passkeys", slots.get()));

    assert!(!with_a_passkey.has_a_master_password());
    for fields in [
        without_a_password.clone(),
        with(&without_a_password, "passkeys", "[]"),
    ] {
        assert!(matches!(
            refusal_of(&fields),
            Failure::NoPasswordAndNoPasskey
        ));
    }
}

#[test]
fn a_list_of_slots_with_a_field_more_or_of_another_domain_is_accepted() {
    let made = vault_with(ONE_LOGIN);
    let fields = fields_of(&made.vault);
    let slot = Passkey::new().slot_in(&made);

    for slots in [
        vec![],
        vec![slot.clone(), slot.clone()],
        vec![with(&slot, "name", r#""이 맥""#)],
        vec![with(&slot, "rpId", r#""localhost""#)],
    ] {
        let read = vault_from(&with(&fields, "passkeys", list_of(&slots).get()));

        assert!(read.has_a_master_password());
    }
}

#[test]
fn passkeys_that_are_no_list_of_objects_are_refused() {
    let fields = fields_of(&vault_with(ONE_LOGIN).vault);

    for passkeys in ["{}", "null", r#""x""#] {
        assert!(matches!(
            refusal_of(&with(&fields, "passkeys", passkeys)),
            Failure::Passkeys(passkeys::Failure::NotAList(_))
        ));
    }
    assert!(matches!(
        refusal_of(&with(&fields, "passkeys", "[null]")),
        Failure::Passkeys(passkeys::Failure::Slot(_))
    ));
}

#[test]
fn a_slot_of_a_passkey_with_a_fault_is_refused_also_after_one_without() {
    let made = vault_with(ONE_LOGIN);
    let fields = fields_of(&made.vault);
    let slot = Passkey::new().slot_in(&made);
    let of_31_bytes = format!("\"{}A==\"", "A".repeat(41));
    let without_padding = format!("\"{}\"", "A".repeat(43));
    let with_a_line_end = format!("\"{}=\\n\"", "A".repeat(43));
    let refused = |slot: &FieldsAsWritten, faulty: FieldsAsWritten| -> Box<RawValue> {
        list_of(&[slot.clone(), faulty])
    };
    let mut lists = Vec::new();
    for name in [
        "kdf",
        "credential",
        "rpId",
        "salt",
        "accountSalt",
        "wrapped",
        "addedAt",
    ] {
        lists.push((format!("no {name}"), refused(&slot, without(&slot, name))));
    }
    for (name, value) in [
        ("kdf", r#""PBKDF2-SHA256""#),
        ("credential", r#""""#),
        ("credential", "7"),
        ("rpId", r#""""#),
        ("addedAt", r#""""#),
        ("salt", &of_31_bytes),
        ("salt", &without_padding),
        ("salt", &with_a_line_end),
        ("accountSalt", &of_31_bytes),
        ("accountSalt", &without_padding),
        ("wrapped", r#"{"ct":"AAAA"}"#),
        ("wrapped", r#"{"iv":"AAAA"}"#),
    ] {
        lists.push((
            format!("{name}: {value}"),
            refused(&slot, with(&slot, name, value)),
        ));
    }

    for (fault, slots) in lists {
        let failure = refusal_of(&with(&fields, "passkeys", slots.get()));

        assert!(
            matches!(failure, Failure::Passkeys(_)),
            "{fault}: {failure:?}"
        );
    }
}
