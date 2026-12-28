#![cfg(test)]

use crate::code::base32_of;
use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_hold_none, assert_refused_with, base64_of, code_of,
    key_of_the_vault_in, parts_of_8_characters, PASSWORD, RECOVERY_KEY_OF_ANOTHER_VAULT,
    RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE as RECOVERY_KEY, SECONDS_IN_THE_STEP_100, SECRET,
    SECRET_IN_GROUPS, STEP_100,
};
use crate::vault_on_disk::{add_a_passkey_to, take_the_master_password_out_of};
use std::fs::{self, File};
use std::io::Seek;
use std::process::{Output, Stdio};
use vault_key::escapes::hex_of;

fn enroll_typing(mac: &Mac, typed: &str) -> Output {
    mac.enroll_typing(
        SECONDS_IN_THE_STEP_100,
        &[typed, &code_of(SECRET, STEP_100)],
    )
}

fn open_with_the_next_code(mac: &Mac) -> Output {
    mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1))
}

#[test]
fn the_recovery_key_enrolls_after_its_own_prompt_and_the_next_code_opens() {
    let mac = Mac::without_a_master_password();

    let enrolled = enroll_typing(&mac, &RECOVERY_KEY.to_lowercase().replace('-', " "));
    let opened = open_with_the_next_code(&mac);

    assert_ended_with(0, &enrolled);
    assert!(mac.terminal().contains("복구 키: "));
    assert!(!mac.terminal().contains("마스터 비밀번호: "));
    assert_ended_with(0, &opened);
    assert_eq!(
        mac.key_given_to_hold(),
        base64_of(&key_of_the_vault_in(&mac.vault_file))
    );
}

#[test]
fn a_wrong_recovery_key_ends_with_1_before_a_secret_is_shown_and_changes_no_enrollment() {
    let wrong = [
        (RECOVERY_KEY_OF_ANOTHER_VAULT, "복구 키가 맞지 않습니다"),
        (PASSWORD, "복구 키 형식이 올바르지 않습니다"),
    ];
    for (typed, message) in wrong {
        let mac = Mac::without_a_master_password();

        let output = enroll_typing(&mac, typed);

        assert_refused_with(message, &output);
        assert!(!mac.terminal().contains(SECRET_IN_GROUPS));
        assert!(!mac.enrollment_folder().exists());

        mac.write_an_enrollment(0, 0);
        let before = mac.enrollment();
        assert_refused_with(message, &enroll_typing(&mac, typed));
        assert_eq!(mac.enrollment(), before);
    }
}

#[test]
fn a_recovery_key_on_the_standard_input_is_not_read_while_the_terminal_gives_one() {
    let mac = Mac::without_a_master_password();
    let wrong = mac.path_of("standard-input");
    fs::write(&wrong, format!("{RECOVERY_KEY_OF_ANOTHER_VAULT}\n000000\n")).unwrap();
    let mut standard_input = File::open(wrong).unwrap();
    let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
    mac.type_at_the_terminal(&[RECOVERY_KEY, &code_of(SECRET, STEP_100)]);

    let output = enroll
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    assert_eq!(standard_input.stream_position().unwrap(), 0);
}

#[test]
fn the_output_of_an_enrollment_with_a_recovery_key_holds_no_secret() {
    let mac = Mac::without_a_master_password();
    let key = key_of_the_vault_in(&mac.vault_file);
    let secrets = parts_of_8_characters([
        String::from(RECOVERY_KEY),
        RECOVERY_KEY.replace('-', ""),
        String::from(RECOVERY_KEY_OF_ANOTHER_VAULT),
        RECOVERY_KEY_OF_ANOTHER_VAULT.replace('-', ""),
        base64_of(&key),
        hex_of(&key),
        base32_of(SECRET),
        base64_of(SECRET),
        hex_of(SECRET),
    ]);

    let outputs = [
        enroll_typing(&mac, RECOVERY_KEY_OF_ANOTHER_VAULT),
        enroll_typing(&mac, RECOVERY_KEY),
    ];

    assert_ended_with(1, &outputs[0]);
    assert_ended_with(0, &outputs[1]);
    assert_hold_none(&outputs, &secrets);
}

#[test]
fn a_code_opens_the_keys_after_a_passkey_was_added_and_after_the_master_password_was_taken_out() {
    let mac = Mac::new();
    let key = base64_of(&key_of_the_vault_in(&mac.vault_file));
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));

    add_a_passkey_to(&mac.vault_file);
    let with_a_passkey = open_with_the_next_code(&mac);
    let given_with_a_passkey = mac.key_given_to_hold();
    fs::remove_file(mac.path_of("key-given-to-hold")).unwrap();
    take_the_master_password_out_of(&mac.vault_file);
    let without_a_password =
        mac.open_at(SECONDS_IN_THE_STEP_100 + 60, &code_of(SECRET, STEP_100 + 2));

    assert_ended_with(0, &with_a_passkey);
    assert_eq!(given_with_a_passkey, key);
    assert_ended_with(0, &without_a_password);
    assert_eq!(mac.key_given_to_hold(), key);
}
