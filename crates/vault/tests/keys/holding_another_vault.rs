#![cfg(test)]

use crate::commands::{command_of_vault_key, error_of};
use crate::home::Home;
use crate::service_with_a_certificate::ServiceWithACertificate;
use crate::starting_a_hold::{line_of, output_when_it_ended};
use crate::world::{entries_of, key_entry, key_entry_with_the_value, World};
use std::fs;
use std::process::Output;
use vault_key::parts::Parts;

const AN_ADDRESS: &str = "https://localhost:1/";
const SENDS_A_REQUEST: &str =
    r#"curl -sf -o /dev/null -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#;

fn configure_the_vault_in_use(home: &Home) {
    fs::write(
        home.settings_file().with_file_name("config.json"),
        format!(
            r#"{{"vaultFile":"{}"}}"#,
            home.world.places().vault_file.display()
        ),
    )
    .unwrap();
}

#[test]
fn a_hold_opens_the_vault_of_its_word_whichever_the_variable_or_the_configuration_names() {
    for is_named_by_the_variable in [true, false] {
        let home = Home::with_a_vault();
        let another = World::new();
        another.write_vault(&entries_of(&[key_entry(
            "of-another-vault",
            AN_ADDRESS,
            "bearer",
        )]));
        if !is_named_by_the_variable {
            configure_the_vault_in_use(&home);
        }
        let hold_with = |vault_key: &[u8]| {
            let mut command = home.command_of_a_hold_of(&another, &line_of(vault_key));
            if is_named_by_the_variable {
                command.env("VAULT_FILE", home.world.places().vault_file);
            }
            command
        };

        let with_the_key_of_the_named_one =
            output_when_it_ended(&mut hold_with(&home.world.vault_key));
        let _holding = home.holds_by(&mut hold_with(&another.vault_key));

        assert_eq!(with_the_key_of_the_named_one.status.code(), Some(1));
        assert!(
            error_of(&with_the_key_of_the_named_one).contains("이 키로는 금고가 열리지 않습니다")
        );
        assert!(home.keys_are_open());
    }
}

fn output_of_a_run_without_the_variable(home: &Home, name: &str) -> Output {
    let run = ["run", name, "ADDRESS", "TOKEN", "--", "sh", "-c"];
    command_of_vault_key(home, &run)
        .arg(SENDS_A_REQUEST)
        .env_remove("VAULT_FILE")
        .output()
        .unwrap()
}

#[test]
fn a_run_beside_the_keys_of_another_vault_uses_those_and_says_nothing_of_the_other_vault() {
    let home = Home::with_a_vault();
    let service = ServiceWithACertificate::new();
    home.world.write_vault(&entries_of(&[
        key_entry("first", &service.address(), "bearer"),
        key_entry("third", &service.address(), "bearer"),
    ]));
    home.world.enroll();
    configure_the_vault_in_use(&home);
    let another = World::new();
    another.write_vault(&entries_of(&[key_entry_with_the_value(
        "first",
        &service.address(),
        ("bearer", "the-value-in-the-other-vault"),
    )]));
    let sender = service.sender_that_trusts_it();
    home.opens_the_keys_of(&another, move |parts| Parts { sender, ..parts });

    let of_a_key_of_both = output_of_a_run_without_the_variable(&home, "first");
    let of_a_key_of_the_vault_in_use = output_of_a_run_without_the_variable(&home, "third");

    assert_eq!(of_a_key_of_both.status.code(), Some(0));
    assert_eq!(error_of(&of_a_key_of_both), "");
    assert_eq!(of_a_key_of_the_vault_in_use.status.code(), Some(1));
    assert!(
        error_of(&of_a_key_of_the_vault_in_use).contains("third 키가 열린 키 가운데 없습니다"),
        "{}",
        error_of(&of_a_key_of_the_vault_in_use)
    );
    assert_eq!(
        service.authorizations_that_came(),
        ["Bearer the-value-in-the-other-vault"]
    );
    assert!(!home.was_asked_for_a_presence());
}
