#![cfg(test)]

use crate::mac::{owned_by, Enrollment, Mac, DANA, EVE};
use crate::rules::{rules_for, rules_that_name};
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, text_of, SECONDS_IN_THE_STEP_100, SECRET,
    STEP_100,
};
use std::fs;
use std::mem;
use std::os::unix::fs::MetadataExt;
use std::process::{Command, Output};

const NUMBER_OF_THE_ACCOUNT_OF_THE_CODES: u32 = 499;

pub fn mac_enrolled_by_the_vault_at_the_place_of_the_link() -> Mac {
    let mut mac = Mac::new();
    fs::hard_link(&mac.vault, mac.link()).unwrap();
    let link = mac.link();
    let installed_vault = mem::replace(&mut mac.vault, link);
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));
    mac.vault = installed_vault;
    mac
}

pub fn output_where_the_account_has_the_enrollment(mut command: Command, mac: &Mac) -> Output {
    command
        .envs([owned_by(
            NUMBER_OF_THE_ACCOUNT_OF_THE_CODES,
            &[&mac.enrollment_folder()],
        )])
        .output()
        .unwrap()
}

fn adopt(mac: &Mac) -> Output {
    output_where_the_account_has_the_enrollment(
        mac.command(SECONDS_IN_THE_STEP_100, &["adopt"]),
        mac,
    )
}

fn state_of_the_enrollment_and_the_rules(mac: &Mac) -> [Option<(u64, Vec<u8>)>; 2] {
    [mac.enrollment_file(), mac.rule_file()].map(|file| {
        let inode = fs::metadata(&file).ok()?.ino();
        Some((inode, fs::read(&file).unwrap()))
    })
}

fn assert_ended_with_1_and_changed_nothing(mac: &Mac) {
    let before = state_of_the_enrollment_and_the_rules(mac);

    let output = adopt(mac);

    assert_refused_with("vault otp enroll", &output);
    assert_refused_with("sudo 규칙과 맞지 않아", &output);
    assert_eq!(state_of_the_enrollment_and_the_rules(mac), before);
}

#[test]
fn a_vault_that_moved_is_named_in_the_rules_and_the_enrollment_stays_as_it_is() {
    let mac = mac_enrolled_by_the_vault_at_the_place_of_the_link();
    let before = fs::read_to_string(mac.rule_file()).unwrap();
    assert_eq!(before, rules_that_name(&mac.link(), DANA.id, &mac));
    let enrollment_before = fs::read(mac.enrollment_file()).unwrap();
    mac.type_at_the_terminal(&[]);

    let output = adopt(&mac);
    let enrollment_after = fs::read(mac.enrollment_file()).unwrap();
    let used = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));
    let next = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with(0, &output);
    assert_eq!(text_of(&output.stdout) + &text_of(&output.stderr), "");
    assert_eq!(
        fs::read_to_string(mac.rule_file()).unwrap(),
        rules_for(DANA.id, &mac)
    );
    assert_eq!(enrollment_after, enrollment_before);
    assert_refused_with("이미 쓴 코드입니다", &used);
    assert_ended_with(0, &next);
}

#[test]
fn rules_that_name_the_file_already_stay_the_same_file() {
    let mac = Mac::new();
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));
    let before = state_of_the_enrollment_and_the_rules(&mac);
    let account_before = mac.account();

    let output = adopt(&mac);

    assert_ended_with(0, &output);
    assert_eq!(state_of_the_enrollment_and_the_rules(&mac), before);
    assert_eq!(mac.account(), account_before);
}

#[test]
fn an_enrollment_that_names_another_user_or_another_vault_file_than_the_rules_is_refused() {
    let changes: [fn(Enrollment) -> Enrollment; 2] = [
        |enrollment| Enrollment {
            user: EVE.id,
            ..enrollment
        },
        |enrollment| Enrollment {
            vault_file: "/Users/eve/vault.json".into(),
            ..enrollment
        },
    ];

    for change in changes {
        let mac = mac_enrolled_by_the_vault_at_the_place_of_the_link();
        mac.write_the_enrollment(&change(mac.enrollment()));

        assert_ended_with_1_and_changed_nothing(&mac);
    }
}

#[test]
fn an_enrollment_with_other_rules_or_with_none_is_refused() {
    let mac = mac_enrolled_by_the_vault_at_the_place_of_the_link();
    let of_a_third_folder = rules_that_name(&mac.path_of("third/vault"), DANA.id, &mac);

    for rules in [
        Some("#501 ALL = (root) NOPASSWD: /code/vault-key-code open [0-9]\n".to_owned()),
        Some(of_a_third_folder),
        None,
    ] {
        fs::remove_file(mac.rule_file()).unwrap_or_default();
        if let Some(rules) = rules {
            fs::write(mac.rule_file(), rules).unwrap();
        }

        assert_ended_with_1_and_changed_nothing(&mac);
    }
}
