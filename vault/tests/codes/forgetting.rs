#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, assert_tells_to_type, code_of, set_mode, text_of,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;
use std::process::Output;

fn enrolled_mac() -> Mac {
    let mac = Mac::new();
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));
    mac
}

fn forget(mac: &Mac) -> Output {
    mac.run(SECONDS_IN_THE_STEP_100, &["forget"])
}

fn assert_nothing_is_left(mac: &Mac) {
    assert!(!mac.rule_file().exists());
    assert!(!mac.enrollment_folder().exists());
    assert_eq!(mac.account(), None);
}

#[test]
fn forget_deletes_the_rules_the_enrollment_and_the_account_and_an_old_code_opens_nothing() {
    let mac = enrolled_mac();

    let forgot = forget(&mac);
    let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with(0, &forgot);
    assert_nothing_is_left(&mac);
    assert_ended_with(1, &opened);
    assert_tells_to_type(&mac, &opened.stderr, "vault otp enroll");
    assert!(mac.has_started_no_part());
}

#[test]
fn forget_without_an_enrollment_ends_with_0() {
    let mac = Mac::new();

    assert_ended_with(0, &forget(&mac));
}

#[test]
fn forget_takes_away_an_enrollment_of_an_earlier_install_that_has_no_account() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    fs::write(mac.rule_file(), "#501 ALL = (root) NOPASSWD: ALL\n").unwrap();

    assert_ended_with(0, &forget(&mac));

    assert_nothing_is_left(&mac);
}

#[test]
fn forget_closes_no_keys_and_says_so_naming_vault_key_lock() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    assert_ended_with(
        0,
        &mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100)),
    );

    let output = forget(&mac);

    assert_ended_with(0, &output);
    for said in ["이미 열린 키는 닫지 않았으니", "vault key lock"] {
        assert!(text_of(&output.stdout).contains(said), "{said}");
    }
    assert_eq!(mac.started(), mac.lock_and_hold());
}

#[test]
fn rules_that_cannot_be_deleted_leave_the_rest_to_a_later_forget() {
    let mac = enrolled_mac();
    let (enrollment, account) = (mac.enrollment(), mac.account());
    set_mode(&mac.rule_folder, 0o500);

    let first = forget(&mac);
    let (enrollment_after, account_after) = (mac.enrollment(), mac.account());
    set_mode(&mac.rule_folder, 0o755);
    let second = forget(&mac);

    assert_refused_with(&mac.rule_file().display().to_string(), &first);
    assert_eq!((enrollment_after, account_after), (enrollment, account));
    assert_ended_with(0, &second);
    assert_nothing_is_left(&mac);
}

#[test]
fn an_enrollment_that_cannot_be_deleted_leaves_the_account_to_a_later_forget() {
    let mac = enrolled_mac();
    let account = mac.account();
    set_mode(&mac.enrollment_folder(), 0o500);

    let first = forget(&mac);
    let account_after = mac.account();
    set_mode(&mac.enrollment_folder(), 0o700);
    let rules_after = mac.rule_file().exists();
    let second = forget(&mac);

    assert_refused_with("등록 파일을 지우지 못했습니다", &first);
    assert!(!rules_after);
    assert_eq!(account_after, account);
    assert_ended_with(0, &second);
    assert_nothing_is_left(&mac);
}

#[test]
fn an_account_that_cannot_be_deleted_is_left_to_a_later_forget() {
    let mac = enrolled_mac();
    mac.dscl_refuses("-delete");

    let first = forget(&mac);
    let is_left = mac.account().is_some() && mac.has_neither_an_enrollment_nor_a_rule();
    mac.dscl_takes("-delete");
    let second = forget(&mac);

    assert_refused_with("코드를 확인하던 계정을 지우지 못했습니다", &first);
    assert!(is_left);
    assert_ended_with(0, &second);
    assert_nothing_is_left(&mac);
}
