#![cfg(test)]

use crate::code::base32_of;
use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_hold_none, assert_refused_with, base64_of, code_of,
    key_of_the_vault_in, parts_of_8_characters, set_mode, PASSWORD, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use std::fs;
use std::process::Output;
use vault_key::escapes::hex_of;

fn assert_hold_no_secret_and_none_of(codes: &[String], mac: &Mac, outputs: &[Output]) {
    let key = key_of_the_vault_in(&mac.vault_file);
    let mut secrets = parts_of_8_characters([
        String::from(PASSWORD),
        base64_of(&key),
        hex_of(&key),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        base32_of(SECRET),
        base64_of(SECRET),
        hex_of(SECRET),
    ]);
    secrets.extend_from_slice(codes);
    assert_hold_none(outputs, &secrets);
}

#[test]
fn the_output_of_enroll_adopt_open_and_forget_holds_no_secret_and_no_code() {
    let mac = Mac::new();
    let codes = [STEP_100, STEP_100 + 5, STEP_100 + 1].map(|step| code_of(SECRET, step));
    let [_first, wrong, right] = &codes;

    let outputs = [
        mac.enroll_at(SECONDS_IN_THE_STEP_100),
        mac.run(SECONDS_IN_THE_STEP_100, &["adopt"]),
        mac.open_at(SECONDS_IN_THE_STEP_100 + 30, wrong),
        mac.open_at(SECONDS_IN_THE_STEP_100 + 30, right),
        mac.run(SECONDS_IN_THE_STEP_100 + 30, &["forget"]),
    ];

    for (status, output) in [0, 0, 1, 0, 0].into_iter().zip(&outputs) {
        assert_ended_with(status, output);
    }
    assert_hold_no_secret_and_none_of(&codes, &mac, &outputs);
}

#[test]
fn the_output_of_acts_that_fail_holds_no_secret_and_no_code() {
    let mac = Mac::new();
    let codes = [STEP_100, STEP_100 + 2].map(|step| code_of(SECRET, step));
    let [right, wrong] = &codes;
    let after_a_wrong_password =
        mac.enroll_typing(SECONDS_IN_THE_STEP_100, &["not the password", right]);
    let after_a_wrong_first_code = mac.enroll_typing(SECONDS_IN_THE_STEP_100, &[PASSWORD, wrong]);
    mac.write_an_enrollment(0, 0);
    mac.makes_it_refuse("hold");
    let after_hold_refused = mac.open_at(SECONDS_IN_THE_STEP_100, right);
    set_mode(&mac.rule_folder, 0o500);
    let after_no_rules_were_written = mac.run(SECONDS_IN_THE_STEP_100, &["adopt"]);
    set_mode(&mac.rule_folder, 0o755);
    let text = fs::read(mac.enrollment_file()).unwrap();
    fs::write(mac.enrollment_file(), &text[..text.len() - 1]).unwrap();
    let after_half_an_enrollment = mac.run(SECONDS_IN_THE_STEP_100, &["adopt"]);

    let outputs = [
        after_a_wrong_password,
        after_a_wrong_first_code,
        after_hold_refused,
        after_no_rules_were_written,
        after_half_an_enrollment,
    ];

    for output in &outputs {
        assert_ended_with(1, output);
    }
    assert_refused_with(mac.rule_folder.to_str().unwrap(), &outputs[3]);
    assert_hold_no_secret_and_none_of(&codes, &mac, &outputs);
}
