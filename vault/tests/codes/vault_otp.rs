#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, text_of, ANOTHER_SECRET, PASSWORD,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::process::Output;

fn assert_wrote_one_line(output: &Output) {
    let written = text_of(&output.stderr);
    assert_eq!(written.lines().count(), 1, "{written}");
}

#[test]
fn a_person_enrolls_opens_and_forgets_with_vault_otp() {
    let mac = Mac::new();
    mac.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100)]);

    let enrolled = mac.vault_otp_at(SECONDS_IN_THE_STEP_100, &["enroll"]);
    assert_ended_with(0, &enrolled);
    assert_eq!(mac.enrollment().vault_file, mac.vault_file);

    let code = code_of(SECRET, STEP_100 + 1);
    let opened = mac.vault_otp_at(SECONDS_IN_THE_STEP_100 + 30, &["open", &code]);
    assert_ended_with(0, &opened);
    assert_eq!(mac.started(), mac.lock_and_hold());

    let forgotten = mac.vault_otp_at(SECONDS_IN_THE_STEP_100, &["forget"]);
    assert_ended_with(0, &forgotten);
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

#[test]
fn nothing_follows_the_message_of_a_wrong_code() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let wrong = code_of(ANOTHER_SECRET, STEP_100);

    let output = mac.vault_otp_at(SECONDS_IN_THE_STEP_100, &["open", &wrong]);

    assert_refused_with("틀린 코드는 19번 더 받습니다", &output);
    assert_wrote_one_line(&output);
}

#[test]
fn a_second_sudo_that_asks_for_a_password_does_not_say_that_nobody_is_enrolled() {
    for part in ["lock", "hold"] {
        let mac = Mac::new();
        mac.write_an_enrollment(0, 0);
        mac.makes_sudo_ask_for_a_password_at(part);

        let code = code_of(SECRET, STEP_100);
        let output = mac.vault_otp_at(SECONDS_IN_THE_STEP_100, &["open", &code]);

        assert_refused_with("sudo: a password is required", &output);
        assert_refused_with("키를 열지 못했습니다", &output);
        assert_wrote_one_line(&output);
    }
}
