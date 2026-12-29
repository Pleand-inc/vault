#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, text_of, PASSWORD, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100,
};
use std::ffi::OsStr;
use std::fs;
use std::os::unix::ffi::OsStrExt;
use std::process::Output;

struct PathOnDiskAndInTheRules(&'static str, &'static str);

fn assert_enrolled_adopted_and_opened_with(
    PathOnDiskAndInTheRules(vault_on_disk, vault_in_the_rules): PathOnDiskAndInTheRules,
    PathOnDiskAndInTheRules(file_on_disk, file_in_the_rules): PathOnDiskAndInTheRules,
) {
    let enrolled = Mac::with_the_paths(vault_on_disk, file_on_disk);
    assert_ended_with(0, &enrolled.enroll_at(SECONDS_IN_THE_STEP_100));
    let adopted = Mac::with_the_paths(vault_on_disk, file_on_disk);
    adopted.write_an_enrollment(0, 0);
    assert_ended_with(0, &adopted.run(SECONDS_IN_THE_STEP_100, &["adopt"]));

    for mac in [enrolled, adopted] {
        let folder = mac.folder.display();
        let vault = format!("{folder}/{vault_in_the_rules}");
        assert_eq!(
            fs::read_to_string(mac.rule_file()).unwrap(),
            format!(
                "#501 ALL = (_vaultotp) NOPASSWD: {vault} part code open [0-9][0-9][0-9][0-9][0-9][0-9]\n\
                 _vaultotp ALL = (#501) NOPASSWD: {vault} part lock, {vault} part hold {folder}/{file_in_the_rules}\n"
            )
        );
        let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));
        assert_ended_with(0, &opened);
        assert_eq!(mac.started(), mac.lock_and_hold());
    }
}

#[test]
fn a_vault_with_characters_of_a_rule_stands_in_the_rules_with_a_backslash_before_some() {
    assert_enrolled_adopted_and_opened_with(
        PathOnDiskAndInTheRules(
            r#"my tools #1,:=!^"/vault"#,
            r#"my\ tools\ \#1\,\:\=!^"/vault"#,
        ),
        PathOnDiskAndInTheRules("vault.json", "vault.json"),
    );
}

#[test]
fn a_vault_file_with_characters_of_a_rule_stands_in_the_rules_with_a_backslash_before_each() {
    assert_enrolled_adopted_and_opened_with(
        PathOnDiskAndInTheRules("vault", "vault"),
        PathOnDiskAndInTheRules(
            r#"My Vault, [a]*?:=!#^"\.json"#,
            r#"My\ Vault\,\ \[a\]\*\?\:\=\!\#\^"\\\\.json"#,
        ),
    );
}

#[test]
fn letters_outside_ascii_stand_in_the_rules_as_they_are() {
    assert_enrolled_adopted_and_opened_with(
        PathOnDiskAndInTheRules("도구/vault", "도구/vault"),
        PathOnDiskAndInTheRules("금고/vault.json", "금고/vault.json"),
    );
}

fn assert_refused_before_a_password(mac: &Mac, output: &Output, message: &str) {
    assert_refused_with(message, output);
    assert!(!mac.terminal_was_opened());
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

#[test]
fn a_vault_that_no_rule_can_hold_is_refused_and_names_the_script_of_the_install() {
    for folder in [
        "tools*", "tools?", "tools[1", "tools]", r"tools\1", "a\nline",
    ] {
        let mac = Mac::with_the_paths(&format!("{folder}/vault"), "vault.json");

        let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

        assert_refused_before_a_password(
            &mac,
            &output,
            "vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 설치 파일이나 scripts/install.sh",
        );
        assert!(!text_of(&output.stderr).contains("금고 파일"));
    }
}

#[test]
fn a_vault_file_that_no_rule_can_hold_is_refused_and_is_to_be_moved() {
    let another_rule = "/Users/dana/vault.json\n#501 ALL = (root) NOPASSWD: ALL";
    for path in [another_rule.as_bytes(), b"/Users/dana/\xff.json"] {
        let mac = Mac::new();
        mac.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100)]);

        let output = mac
            .command(SECONDS_IN_THE_STEP_100, &["enroll"])
            .arg(OsStr::from_bytes(path))
            .output()
            .unwrap();

        assert_refused_before_a_password(
            &mac,
            &output,
            "금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 파일을 옮긴 뒤",
        );
    }
}

#[test]
fn a_relative_path_of_a_vault_file_that_is_there_is_refused_and_names_vault_file_where() {
    let mac = Mac::new();
    mac.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100)]);
    assert!(mac.path_of("vault.json").exists());

    let output = mac
        .command(SECONDS_IN_THE_STEP_100, &["enroll", "vault.json"])
        .current_dir(&mac.folder)
        .output()
        .unwrap();

    assert_refused_before_a_password(&mac, &output, "vault file where");
}
