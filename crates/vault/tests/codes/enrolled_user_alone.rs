#![cfg(test)]

use crate::mac::{Mac, EVE};
use crate::support::{
    assert_ended_with, assert_refused_with, assert_tells_to_type, code_of, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100,
};
use std::fs;

#[test]
fn open_without_an_enrollment_ends_with_1_and_names_vault_otp_enroll() {
    let mac = Mac::new();

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_ended_with(1, &output);
    assert_tells_to_type(&mac, &output.stderr, "vault otp enroll");
}

#[test]
fn open_by_another_user_ends_with_1_without_checking_the_code_and_names_vault_otp_open() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let before = fs::read(mac.enrollment_file()).unwrap();

    for code in [code_of(SECRET, STEP_100), code_of(SECRET, STEP_100 + 5)] {
        let by_another = mac
            .command(SECONDS_IN_THE_STEP_100, &["open", &code])
            .envs(EVE.variables())
            .output()
            .unwrap();
        let without_a_user = mac
            .command(SECONDS_IN_THE_STEP_100, &["open", &code])
            .env_remove("SUDO_UID")
            .output()
            .unwrap();

        for output in [by_another, without_a_user] {
            assert_refused_with("id 501 사용자의 것입니다", &output);
            assert_tells_to_type(&mac, &output.stderr, "vault otp open <6자리 코드>");
        }
    }
    assert!(mac.has_started_no_part());
    assert_eq!(fs::read(mac.enrollment_file()).unwrap(), before);
}
