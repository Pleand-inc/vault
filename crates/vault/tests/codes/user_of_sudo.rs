#![cfg(test)]

use crate::mac::Mac;
use crate::support::{assert_ended_with, assert_tells_to_type, SECONDS_IN_THE_STEP_100};

#[test]
fn enroll_started_by_root_without_sudo_ends_with_1_and_asks_for_no_password() {
    let mac = Mac::new();
    let enroll_with = |id: &str| {
        let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
        enroll.env("SUDO_UID", id);
        enroll
    };
    let enroll_without = |name: &str| {
        let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
        enroll.env_remove(name);
        enroll
    };

    for mut enroll in [
        enroll_with("0"),
        enroll_with("abc"),
        enroll_without("SUDO_UID"),
        enroll_without("SUDO_USER"),
    ] {
        let output = enroll.output().unwrap();

        assert_ended_with(1, &output);
        assert_tells_to_type(
            &mac,
            &output.stderr,
            "금고를 쓰는 사용자로 로그인한 터미널에서 vault otp enroll 을 실행하세요",
        );
    }
    assert!(!mac.terminal_was_opened());
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}
