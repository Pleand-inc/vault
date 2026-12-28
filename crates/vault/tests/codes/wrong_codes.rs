#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, assert_tells_to_type, code_of, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100,
};
use std::process::Output;

fn a_wrong_code() -> String {
    code_of(SECRET, STEP_100 + 5)
}

fn mac_with_wrong_codes(wrong_codes: u32) -> Mac {
    let mac = Mac::new();
    mac.write_an_enrollment(0, wrong_codes);
    mac
}

fn assert_says_to_enroll_again(mac: &Mac, output: &Output) {
    assert_ended_with(1, output);
    assert_tells_to_type(
        mac,
        &output.stderr,
        "vault otp enroll 을 실행해 다시 등록하세요",
    );
}

#[test]
fn a_wrong_code_ends_with_1_and_says_that_19_are_left() {
    let mac = mac_with_wrong_codes(0);

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert_refused_with("코드가 맞지 않습니다", &output);
    assert_refused_with("틀린 코드는 19번 더 받습니다", &output);
    assert!(mac.has_started_no_part());
}

#[test]
fn a_right_code_between_wrong_ones_does_not_lower_the_count() {
    let mac = mac_with_wrong_codes(0);
    mac.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());
    assert_ended_with(
        0,
        &mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100)),
    );

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert_refused_with("틀린 코드는 18번 더 받습니다", &output);
    assert_eq!(mac.enrollment().wrong_codes, 2);
}

#[test]
fn the_twentieth_wrong_code_says_to_enroll_again_and_names_vault_otp_enroll() {
    let mac = mac_with_wrong_codes(19);

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert_says_to_enroll_again(&mac, &output);
    assert_eq!(mac.enrollment().wrong_codes, 20);
}

#[test]
fn no_code_is_taken_after_the_twentieth_and_the_count_stays_20() {
    let mac = mac_with_wrong_codes(20);

    for code in [code_of(SECRET, STEP_100), a_wrong_code()] {
        let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code);

        assert_says_to_enroll_again(&mac, &output);
    }
    assert!(mac.has_started_no_part());
    assert_eq!(mac.enrollment().wrong_codes, 20);
}

#[test]
fn a_new_enrollment_starts_the_count_at_0() {
    let mac = mac_with_wrong_codes(20);
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));

    let wrong = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &a_wrong_code());
    let right = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_refused_with("틀린 코드는 19번 더 받습니다", &wrong);
    assert_ended_with(0, &right);
}
