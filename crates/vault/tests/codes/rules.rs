#![cfg(test)]

use crate::mac::{Mac, DANA, EVE};
use crate::support::{
    assert_ended_with, assert_refused_with, mode_of, set_mode, SECONDS_IN_THE_STEP_100, STEP_100,
};
use std::fs;
use std::path::Path;

pub fn rules_for(id: u32, mac: &Mac) -> String {
    rules_that_name(&mac.vault, id, mac)
}

pub fn rules_that_name(vault: &Path, id: u32, mac: &Mac) -> String {
    let vault = vault.to_str().unwrap().replace(' ', r"\ ");
    let vault_file = mac.vault_file.display();
    format!(
        "#{id} ALL = (_vaultotp) NOPASSWD: {vault} part code open [0-9][0-9][0-9][0-9][0-9][0-9]\n\
         _vaultotp ALL = (#{id}) NOPASSWD: {vault} part lock, {vault} part hold {vault_file}\n"
    )
}

#[test]
fn an_enrollment_writes_the_two_rules_that_visudo_checked_with_the_mode_0440() {
    let mac = Mac::new();

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    let rules = rules_for(DANA.id, &mac);
    assert_eq!(fs::read_to_string(mac.rule_file()).unwrap(), rules);
    assert_eq!(mode_of(&mac.rule_file()), 0o440);
    assert_eq!(mac.log_of("text-checked-by-visudo"), rules);
    assert_eq!(mac.log_of("visudo.args"), "-c -f -\n");
    assert_eq!(fs::read_dir(&mac.rule_folder).unwrap().count(), 1);
}

#[test]
fn rules_that_cannot_be_written_end_with_1_naming_their_folder_after_the_enrollment_was_kept() {
    let mac = Mac::new();
    set_mode(&mac.rule_folder, 0o500);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    set_mode(&mac.rule_folder, 0o755);
    assert_refused_with(&mac.rule_folder.display().to_string(), &output);
    assert_eq!(mac.enrollment().last_step, STEP_100);
    assert!(!mac.rule_file().exists());
}

#[test]
fn rules_that_visudo_refuses_end_with_1_before_a_password_is_asked() {
    let mac = Mac::new();
    fs::write(mac.path_of("status-of-visudo"), "1").unwrap();

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_refused_with("visudo 가 sudo 규칙을 받지 않아", &output);
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
    assert!(!mac.terminal_was_opened());
}

#[test]
fn an_enrollment_replaces_the_rules_of_another_user_and_the_rule_of_an_earlier_install() {
    let mac = Mac::new();
    let of_an_earlier_install = "#501 ALL = (root) NOPASSWD: /code/vault-key-code open [0-9]\n";

    for rules_before in [&rules_for(DANA.id, &mac), of_an_earlier_install] {
        fs::write(mac.rule_file(), rules_before).unwrap();

        let output = mac
            .enroll_command(SECONDS_IN_THE_STEP_100)
            .envs(EVE.variables())
            .output()
            .unwrap();

        assert_ended_with(0, &output);
        assert_eq!(
            fs::read_to_string(mac.rule_file()).unwrap(),
            rules_for(EVE.id, &mac)
        );
        fs::remove_file(mac.rule_file()).unwrap();
    }
}

#[test]
fn rules_left_half_written_by_an_earlier_enrollment_are_written_over() {
    let mac = Mac::new();
    let half_written = mac.rule_folder.join("vault-key-code.new");
    fs::write(&half_written, "#501 ALL").unwrap();
    set_mode(&half_written, 0o440);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert!(!half_written.exists());
    assert_eq!(
        fs::read_to_string(mac.rule_file()).unwrap(),
        rules_for(DANA.id, &mac)
    );
}
