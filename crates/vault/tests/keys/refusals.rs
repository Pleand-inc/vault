#![cfg(test)]

use crate::commands::{command_of_vault_key, error_of, input_of, vault_key};
use crate::home::Home;
use std::process::Output;

const FORMS_OF_VAULT_KEY: [&str; 9] = [
    "  vault key add <이름> --scheme <방식> [--url <주소>] [--environment <환경>]",
    "  vault key list\n",
    "  vault key remove <이름> [--environment <환경>]\n",
    "  vault key run <이름> [--environment <환경>] [--then <이름> …] <주소 변수> <토큰 변수> -- <명령>\n",
    "  vault key stand <이름> [--environment <환경>] [--then <이름> …]\n",
    "  vault key record [--last <줄 수>]\n",
    "  vault key state\n",
    "  vault key lock\n",
    "  vault key enroll\n",
];
const OLD_COMMANDS_AND_OPTIONS: [&str; 11] = [
    "vault-key add",
    "vault-key added",
    "vault-key remove",
    "vault-key run",
    "vault-key stand",
    "vault-key record",
    "vault-key state",
    "vault-key lock",
    "vault-key enroll",
    "--key",
    "--in",
];

fn assert_ended_with(status: i32, output: &Output) {
    assert_eq!(output.status.code(), Some(status), "{}", error_of(output));
}

#[test]
fn a_refusal_names_the_commands_and_the_options_of_vault_key() {
    let home = Home::with_a_vault();
    home.is_given_each_presence();

    let of_no_key = vault_key(&home, &["run", "records", "ADDRESS", "TOKEN", "--", "true"]);
    let without_a_scheme = command_of_vault_key(&home, &["add", "records"])
        .stdin(input_of(&home, "the-value"))
        .output()
        .unwrap();
    let without_a_command = vault_key(&home, &["run", "records"]);

    assert_ended_with(1, &of_no_key);
    assert!(error_of(&of_no_key).contains("vault key lock"));
    for misuse in [&without_a_scheme, &without_a_command] {
        assert_ended_with(2, misuse);
        for form in FORMS_OF_VAULT_KEY {
            assert!(error_of(misuse).contains(form), "{form}");
        }
    }
    for refusal in [of_no_key, without_a_scheme, without_a_command] {
        for old in OLD_COMMANDS_AND_OPTIONS {
            assert!(!error_of(&refusal).contains(old), "{old}");
        }
    }
}
