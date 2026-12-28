#![cfg(test)]

use crate::mac::Mac;
use crate::support::{assert_ended_with, code_of, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};

#[test]
fn the_code_of_the_step_of_now_of_the_rfc_secret_at_59_seconds_is_taken() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);

    let output = mac.open_at(59, "287082");

    assert_ended_with(0, &output);
    assert_eq!(mac.enrollment().last_step, 1);
}

#[test]
fn the_code_of_the_step_before_or_after_is_taken() {
    for step in [STEP_100 - 1, STEP_100 + 1] {
        let mac = Mac::new();
        mac.write_an_enrollment(0, 0);

        let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_ended_with(0, &output);
        assert_eq!(mac.enrollment().last_step, step);
    }
}

#[test]
fn a_code_two_steps_away_ends_with_1_and_opens_nothing() {
    for step in [STEP_100 - 2, STEP_100 + 2] {
        let mac = Mac::new();
        mac.write_an_enrollment(0, 0);

        let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_ended_with(1, &output);
        assert!(mac.has_started_no_part());
    }
}
