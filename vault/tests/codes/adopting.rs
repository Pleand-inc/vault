#![cfg(test)]

use crate::account::assert_has_the_account_with_the_number;
use crate::links::{assert_is_as_it_was, file_of_root};
use crate::mac::{Enrollment, Mac, DANA};
use crate::rules::rules_for;
use crate::support::{
    assert_ended_with, assert_refused_with, assert_tells_to_type, code_of, set_mode, text_of,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::collections::BTreeMap;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::PathBuf;
use std::process::Output;

const RULE_OF_AN_EARLIER_INSTALL: &str =
    "#501 ALL = (root) NOPASSWD: /code/vault-key-code open [0-9]\n";

fn mac_of_an_earlier_install() -> Mac {
    let mac = Mac::new();
    mac.write_an_enrollment(STEP_100, 3);
    fs::write(mac.rule_file(), RULE_OF_AN_EARLIER_INSTALL).unwrap();
    mac
}

fn adopt(mac: &Mac) -> Output {
    mac.run(SECONDS_IN_THE_STEP_100, &["adopt"])
}

fn assert_ended_with_1_and_gave_nothing(mac: &Mac, enrollment_before: &[u8], output: &Output) {
    assert_ended_with(1, output);
    assert_eq!(fs::read(mac.enrollment_file()).unwrap(), enrollment_before);
    assert_eq!(mac.number_that_was_given(&mac.enrollment_file()), None);
}

#[test]
fn adopt_gives_the_enrollment_to_the_account_and_writes_the_two_rules_asking_nothing() {
    let mac = mac_of_an_earlier_install();
    let enrollment_before = fs::read(mac.enrollment_file()).unwrap();

    let output = adopt(&mac);

    assert_ended_with(0, &output);
    assert_eq!(text_of(&output.stdout), "");
    assert_eq!(text_of(&output.stderr), "");
    assert!(!mac.terminal_was_opened());
    assert_has_the_account_with_the_number("499", &mac);
    for path in [mac.enrollment_folder(), mac.enrollment_file(), mac.lock()] {
        assert_eq!(
            mac.number_that_was_given(&path),
            Some(499),
            "{}",
            path.display()
        );
    }
    assert_eq!(fs::read(mac.enrollment_file()).unwrap(), enrollment_before);
    assert_eq!(
        fs::read_to_string(mac.rule_file()).unwrap(),
        rules_for(DANA.id, &mac)
    );
}

#[test]
fn an_adopted_enrollment_keeps_the_count_and_the_step_of_the_last_code() {
    let mac = mac_of_an_earlier_install();
    assert_ended_with(0, &adopt(&mac));
    let open = |step: u64| mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

    assert_refused_with("틀린 코드는 16번 더 받습니다", &open(STEP_100 + 5));
    assert_refused_with("이미 쓴 코드입니다", &open(STEP_100));
    assert!(mac.has_started_no_part());
    assert_ended_with(0, &open(STEP_100 + 1));
    assert_eq!(mac.started(), mac.lock_and_hold());
}

#[test]
fn adopt_without_an_enrollment_ends_with_0_and_makes_neither_an_account_nor_a_rule() {
    let without_a_code_folder = Mac::new();
    fs::remove_dir(&without_a_code_folder.code_folder).unwrap();
    let without_a_folder = Mac::new();
    let with_an_empty_folder = Mac::new();
    fs::create_dir(with_an_empty_folder.enrollment_folder()).unwrap();

    for mac in [
        without_a_code_folder,
        without_a_folder,
        with_an_empty_folder,
    ] {
        let output = adopt(&mac);

        assert_ended_with(0, &output);
        assert_eq!(mac.account(), None);
        assert!(mac.has_neither_an_enrollment_nor_a_rule());
        assert!(!mac.lock().exists());
    }
}

#[test]
fn adopt_ends_with_1_for_an_enrollment_that_is_no_json() {
    let mac = mac_of_an_earlier_install();
    fs::write(mac.enrollment_file(), "{").unwrap();

    let output = adopt(&mac);

    assert_ended_with_1_and_gave_nothing(&mac, b"{", &output);
    assert_eq!(mac.account(), None);
}

#[test]
fn adopt_ends_with_1_where_dscl_makes_no_account() {
    for refused in ["-list", "-create"] {
        let mac = mac_of_an_earlier_install();
        let enrollment_before = fs::read(mac.enrollment_file()).unwrap();
        mac.dscl_refuses(refused);

        let output = adopt(&mac);

        assert_ended_with_1_and_gave_nothing(&mac, &enrollment_before, &output);
    }
}

#[test]
fn adopt_ends_with_1_where_the_rules_cannot_be_written() {
    let mac = mac_of_an_earlier_install();
    let enrollment_before = fs::read(mac.enrollment_file()).unwrap();
    set_mode(&mac.rule_folder, 0o500);

    let output = adopt(&mac);

    set_mode(&mac.rule_folder, 0o755);
    assert_refused_with(&mac.rule_folder.display().to_string(), &output);
    assert_eq!(fs::read(mac.enrollment_file()).unwrap(), enrollment_before);
}

#[test]
fn adopt_ends_with_1_beside_an_account_with_the_number_of_another_user_or_outside_the_range() {
    for (number, other_user) in [("501", Some("dana")), ("500", None)] {
        let mac = mac_of_an_earlier_install();
        let enrollment_before = fs::read(mac.enrollment_file()).unwrap();
        mac.add_a_user("_vaultotp", &[("UniqueID", number)]);
        if let Some(other_user) = other_user {
            mac.add_a_user(other_user, &[("UniqueID", number)]);
        }

        let output = adopt(&mac);

        assert_ended_with_1_and_gave_nothing(&mac, &enrollment_before, &output);
        assert!(text_of(&output.stderr).contains("_vaultotp"));
        assert_tells_to_type(&mac, &output.stderr, "vault otp forget");
        let as_it_was = BTreeMap::from([(String::from("UniqueID"), number.to_owned())]);
        assert_eq!(mac.account(), Some(as_it_was));
        assert_eq!(
            fs::read_to_string(mac.rule_file()).unwrap(),
            RULE_OF_AN_EARLIER_INSTALL
        );
    }
}

#[test]
fn adopt_refuses_the_paths_and_the_user_that_an_enrollment_refuses() {
    let enrolled_with = |user: u32, vault: &str, vault_file: &str| {
        let mac = Mac::with_the_paths(vault, "vault.json");
        mac.write_an_enrollment(0, 0);
        mac.write_the_enrollment(&Enrollment {
            user,
            vault_file: PathBuf::from(vault_file),
            ..mac.enrollment()
        });
        mac
    };

    for (mac, message) in [
        (
            enrolled_with(DANA.id, "vault", "vault.json"),
            "vault file where",
        ),
        (
            enrolled_with(DANA.id, "vault", "/Users/dana/a\nline.json"),
            "금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다",
        ),
        (
            enrolled_with(DANA.id, "tools*/vault", "/Users/dana/vault.json"),
            "vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다",
        ),
        (
            enrolled_with(0, "vault", "/Users/dana/vault.json"),
            "그 사용자가 root 입니다",
        ),
    ] {
        let enrollment_before = fs::read(mac.enrollment_file()).unwrap();

        let output = adopt(&mac);

        assert_refused_with(message, &output);
        assert_ended_with_1_and_gave_nothing(&mac, &enrollment_before, &output);
        assert_eq!(mac.account(), None);
        assert!(!mac.rule_file().exists());
    }
}

#[test]
fn adopt_gives_away_the_folder_and_its_files_and_nothing_that_a_link_names() {
    let mac = mac_of_an_earlier_install();
    let file_of_root = file_of_root(&mac);
    let link = mac.enrollment_folder().join("a-link");
    symlink(&file_of_root, &link).unwrap();

    let output = adopt(&mac);

    assert_ended_with(0, &output);
    for path in [mac.enrollment_folder(), mac.enrollment_file()] {
        assert_eq!(mac.number_that_was_given(&path), Some(499));
    }
    assert_eq!(mac.number_that_was_given(&link), None);
    assert_is_as_it_was(&mac, &file_of_root);
}

#[test]
fn adopt_reads_no_enrollment_through_a_link() {
    let mac = mac_of_an_earlier_install();
    let elsewhere = mac.path_of("elsewhere.json");
    fs::rename(mac.enrollment_file(), &elsewhere).unwrap();
    symlink(&elsewhere, mac.enrollment_file()).unwrap();

    let output = adopt(&mac);

    assert_refused_with("등록 파일을 읽지 못했습니다", &output);
    assert_eq!(mac.account(), None);
    assert_eq!(mac.number_that_was_given(&elsewhere), None);
}
