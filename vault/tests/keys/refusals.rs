#![cfg(test)]

use crate::mac_with_added_keys::{program_on_a_mac, text_of};
use crate::support::{
    command_of_the_part_at, error_of, input_of, line_of_the_key, program_whose_presence_is_given,
    Home,
};
use std::io::Seek;
use std::os::unix::ffi::OsStrExt;
use std::{ffi::OsStr, process::Output};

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
fn each_act_behind_the_part_does_its_work() {
    let mac = program_on_a_mac();

    let added = mac.add(&["records", "--scheme", "variable"], "the-value");
    let list = mac.output(&["list"]);
    let run = mac.output(&["run", "records", "VALUE", "--", "true"]);
    let record = mac.output(&["record"]);
    let state = mac.output(&["state"]);
    let lock = mac.output(&["lock"]);
    let stand_of_a_value = mac.output(&["stand", "records"]);
    let stand_without_a_port = mac.output(&["stand", "measuring-1"]);
    let removed = mac.output(&["remove", "records"]);
    let list_after_the_removal = mac.output(&["list"]);

    for done in [
        &added,
        &list,
        &run,
        &record,
        &lock,
        &removed,
        &list_after_the_removal,
    ] {
        assert_ended_with(0, done);
    }
    assert!(text_of(&list.stdout).contains("records"));
    for line in [r#""act":"add""#, r#""act":"run""#] {
        assert!(text_of(&record.stdout).contains(line), "{line}");
    }
    assert_ended_with(3, &state);
    assert_ended_with(2, &stand_of_a_value);
    assert!(error_of(&stand_of_a_value).contains("stand 에는 쓰지 못합니다"));
    assert_ended_with(1, &stand_without_a_port);
    assert!(error_of(&stand_without_a_port).contains("standing 에 port 와 token 을 적으세요"));
    assert!(!text_of(&list_after_the_removal.stdout).contains("records"));
}

#[test]
fn a_word_behind_the_part_that_is_no_act_ends_with_2_and_the_forms_and_opens_nothing() {
    let mac = program_on_a_mac();
    let words: [&[&str]; 4] = [&[], &["hold"], &["agent"], &["added"]];

    for word in words {
        let mut key = input_of(&mac.home, &line_of_the_key(&mac.home));

        let output = mac
            .command(word)
            .stdin(key.try_clone().unwrap())
            .output()
            .unwrap();

        assert_ended_with(2, &output);
        assert_eq!(output.stdout, b"", "{word:?}");
        for form in FORMS_OF_VAULT_KEY {
            assert!(error_of(&output).contains(form), "{word:?}: {form}");
        }
        assert_eq!(key.stream_position().unwrap(), 0, "{word:?}");
        assert!(!mac.home.socket().exists(), "{word:?}");
    }
    assert_eq!(mac.acts_of_the_helper(), Vec::<String>::new());
    assert!(!mac.home.world.places().presence_file.exists());
}

#[test]
fn a_refusal_names_the_commands_and_the_options_of_vault_key() {
    let home = Home::with_a_vault();
    let giving = program_whose_presence_is_given(&home);

    let of_no_key = giving.output(&home, &["run", "records", "ADDRESS", "TOKEN", "--", "true"]);
    let without_a_scheme = command_of_the_part_at(&giving.program, &home, &["add", "records"])
        .stdin(input_of(&home, "the-value"))
        .output()
        .unwrap();
    let without_a_command = giving.output(&home, &["run", "records"]);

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

#[test]
fn a_run_with_a_word_that_is_no_utf_8_ends_with_2_and_starts_nothing() {
    let mac = program_on_a_mac();
    let added = mac.add(&["signer", "--scheme", "variable"], "the-value");
    let started = mac.home.folder.join("started");

    let output = mac
        .command(&["run", "signer", "VALUE", "--", "touch"])
        .arg(&started)
        .arg(OsStr::from_bytes(b"\xff"))
        .output()
        .unwrap();

    assert_ended_with(0, &added);
    assert_ended_with(2, &output);
    assert_eq!(error_of(&output), "UTF-8 이 아닌 단어는 받지 않습니다.\n");
    assert!(!started.exists());
}
