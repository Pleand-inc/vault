#![cfg(test)]

use crate::changed_fields::{names_the_field, with, within, without};
use crate::support::{fields_in, json_of, text_in, FieldsAsWritten};
use std::path::Path;
use vault_file::form;
use vault_file::further::{self, Failure, Identifier};

const SHARED_EXAMPLE: &str = include_str!("../../../../test-vectors/further-file.json");

fn fields_of_the_example() -> FieldsAsWritten {
    fields_in(fields_in(SHARED_EXAMPLE)["file"].get())
}

fn refusal_of(fields: &FieldsAsWritten) -> Failure {
    further::read(json_of(fields).as_bytes()).err().unwrap()
}

#[test]
fn the_further_file_of_the_example_is_read_under_the_name_that_the_extension_gives_it() {
    let example = fields_in(SHARED_EXAMPLE);
    let fields = fields_of_the_example();
    let first = Path::new("vault.json");
    let file = Path::new("vault.json.further").join(text_in(&example["nameOfTheFile"]));

    let vault = further::read_from(&file, json_of(&fields).as_bytes()).unwrap();

    assert_eq!(vault.id.text(), text_in(&fields["id"]));
    assert_eq!(further::file_beside(first, &vault.id), file);
    assert_eq!(
        vault.opened_by,
        text_in(&fields_in(fields["openedBy"].get())["vault"])
    );
}

#[test]
fn an_identifier_is_read_from_the_32_lower_case_digits_that_it_is_written_as_and_from_no_other() {
    let digits = "0a3f00000000000000000000000000d1";

    let read = Identifier::read_hexadecimal(digits).unwrap();

    assert_eq!(read.hexadecimal(), digits);
    assert_eq!(read.text(), "Cj8AAAAAAAAAAAAAAAAA0Q==");
    for no_identifier in [
        "",
        "0A3F00000000000000000000000000D1",
        "a3f00000000000000000000000000d1",
        "00a3f00000000000000000000000000d1",
        "+a3f00000000000000000000000000d1",
        "0g3f00000000000000000000000000d1",
    ] {
        assert_eq!(
            Identifier::read_hexadecimal(no_identifier),
            None,
            "{no_identifier}"
        );
    }
}

#[test]
fn a_field_that_a_further_file_needs_is_told_when_it_is_missing_empty_or_of_another_kind() {
    let fields = fields_of_the_example();
    let part_without = |part: &str, name: &str| within(&fields, part, |inner| without(inner, name));
    let wrapped_without = |name: &str| {
        within(&fields, "openedBy", |inner| {
            within(inner, "wrapped", |wrapped| without(wrapped, name))
        })
    };

    for (faulty, name) in [
        (without(&fields, "id"), "id"),
        (with(&fields, "id", r#""""#), "id"),
        (without(&fields, "openedBy"), "openedBy"),
        (part_without("openedBy", "vault"), "vault"),
        (part_without("openedBy", "wrapped"), "wrapped"),
        (wrapped_without("iv"), "iv"),
        (wrapped_without("ct"), "ct"),
        (without(&fields, "account"), "account"),
        (part_without("account", "iv"), "iv"),
        (part_without("account", "ct"), "ct"),
        (part_without("data", "iv"), "iv"),
        (part_without("data", "ct"), "ct"),
        (with(&fields, "createdAt", "7"), "createdAt"),
    ] {
        let failure = refusal_of(&faulty);

        assert!(
            matches!(
                &failure,
                Failure::Form(form::Failure::Field(field)) if names_the_field(field, name)
            ),
            "{name}: {failure:?}"
        );
    }
}

#[test]
fn a_file_that_a_password_a_recovery_key_or_a_passkey_opens_is_no_further_file() {
    let fields = fields_of_the_example();

    for (way, value) in [("password", "{}"), ("recovery", "{}"), ("passkeys", "[]")] {
        let failure = refusal_of(&with(&fields, way, value));

        assert!(
            matches!(failure, Failure::OpenedInAnotherWay(told) if told == way),
            "{way}"
        );
    }
}

#[test]
fn an_identifier_that_names_no_file_is_refused() {
    let fields = fields_of_the_example();

    for id in [
        "../vault",
        "ZGVmZ2hpamtsbW5vcHFy",
        "ZGVmZ2hpamtsbW5vcHFyc3Q=",
    ] {
        let failure = refusal_of(&with(&fields, "id", &format!(r#""{id}""#)));

        assert!(
            matches!(&failure, Failure::AnotherIdentifier(told) if told == id),
            "{id}: {failure:?}"
        );
    }
}

#[test]
fn a_further_file_has_the_format_and_the_version_of_a_vault() {
    let fields = fields_of_the_example();

    assert!(matches!(
        refusal_of(&with(&fields, "format", r#""other""#)),
        Failure::Form(form::Failure::AnotherFormat(format)) if format == "other"
    ));
    assert!(matches!(
        refusal_of(&with(&fields, "version", "2")),
        Failure::Form(form::Failure::AnotherVersion(2))
    ));
    assert!(matches!(
        further::read(b"[1]"),
        Err(Failure::Form(form::Failure::NotAnObject(_)))
    ));
}
