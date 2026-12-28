#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};

const USED: &str = "이미 쓴 코드입니다";

#[test]
fn the_same_code_a_second_time_ends_with_1_says_it_was_used_and_is_counted() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    assert_ended_with(0, &mac.open_at(SECONDS_IN_THE_STEP_100, &code));

    let output = mac.open_at(SECONDS_IN_THE_STEP_100 + 10, &code);

    assert_refused_with(USED, &output);
    assert_refused_with("틀린 코드는 19번 더 받습니다", &output);
    assert_eq!(mac.started(), mac.lock_and_hold());
    assert_eq!(mac.enrollment().wrong_codes, 1);
}

#[test]
fn the_code_of_an_earlier_step_after_a_later_one_ends_with_1() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    assert_ended_with(
        0,
        &mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 1)),
    );

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_refused_with(USED, &output);
    assert_eq!(mac.started(), mac.lock_and_hold());
}

#[test]
fn the_first_code_of_the_enrollment_opens_nothing_after_it() {
    let mac = Mac::new();
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));

    let output = mac.open_at(SECONDS_IN_THE_STEP_100 + 10, &code_of(SECRET, STEP_100));

    assert_refused_with(USED, &output);
    assert!(mac.has_started_no_part());
}
