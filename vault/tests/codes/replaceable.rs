#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, mode_of, set_mode, text_of,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use crate::written_program::write_a_program;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use std::process::Command;

const SCRIPT_OF_THE_INSTALL: &str = "scripts/install.sh";
const FOR_ROOT_ALONE: &str = "이 폴더는 root 만 쓸 수 있어야 합니다";

fn above(path: &Path, folders: usize) -> PathBuf {
    path.ancestors().nth(folders).unwrap().to_owned()
}

fn places_that_the_script_gives_to_root(mac: &Mac) -> [PathBuf; 4] {
    [
        mac.vault.clone(),
        above(&mac.vault, 1),
        mac.code_folder.clone(),
        above(&mac.code_folder, 1),
    ]
}

fn folders_further_above(mac: &Mac) -> [PathBuf; 2] {
    [above(&mac.vault, 3), above(&mac.code_folder, 2)]
}

fn while_others_can_write<Outcome>(
    path: &Path,
    mode: u32,
    act: impl FnOnce() -> Outcome,
) -> Outcome {
    let mode_before = mode_of(path);
    set_mode(path, mode);
    let outcome = act();
    set_mode(path, mode_before);
    outcome
}

#[test]
fn enroll_ends_with_1_and_names_what_can_be_replaced_and_what_to_do() {
    let mac = Mac::with_a_vault_of_its_own();
    let places = places_that_the_script_gives_to_root(&mac)
        .map(|path| (path, SCRIPT_OF_THE_INSTALL, FOR_ROOT_ALONE))
        .into_iter()
        .chain(
            folders_further_above(&mac).map(|path| (path, FOR_ROOT_ALONE, SCRIPT_OF_THE_INSTALL)),
        );

    for (path, what_to_do, not_said) in places {
        for mode in [0o775, 0o757] {
            let output =
                while_others_can_write(&path, mode, || mac.enroll_at(SECONDS_IN_THE_STEP_100));

            assert_refused_with(
                &format!("{} 를 그룹이나 다른 사용자가 쓸 수 있어", path.display()),
                &output,
            );
            assert_refused_with(what_to_do, &output);
            assert!(!text_of(&output.stderr).contains(not_said));
        }
    }
    assert!(!mac.terminal_was_opened());
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

#[test]
fn enroll_ends_with_1_and_names_the_file_of_a_user_who_is_not_trusted() {
    let mac = Mac::new();

    let output = mac
        .enroll_command(SECONDS_IN_THE_STEP_100)
        .env("VAULT_OTP_TRUSTED_OWNER", "0")
        .output()
        .unwrap();

    assert_refused_with(
        &format!(
            "{} 가 root 가 아닌 사용자(id {})의 것이어서",
            mac.vault.display(),
            mac.me
        ),
        &output,
    );
    assert!(!mac.terminal_was_opened());
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

#[test]
fn open_after_a_file_or_a_folder_can_be_replaced_starts_nothing_and_counts_nothing() {
    let mac = Mac::with_a_vault_of_its_own();
    mac.write_an_enrollment(0, 0);
    let before = mac.enrollment();
    let code = code_of(SECRET, STEP_100);
    let places = places_that_the_script_gives_to_root(&mac)
        .into_iter()
        .chain(folders_further_above(&mac));

    for path in places {
        for mode in [0o775, 0o757] {
            let output =
                while_others_can_write(&path, mode, || mac.open_at(SECONDS_IN_THE_STEP_100, &code));

            assert_refused_with(&format!("{} 를 그룹이나", path.display()), &output);
        }
    }
    let of_another_owner = mac
        .command(SECONDS_IN_THE_STEP_100, &["open", &code])
        .env("VAULT_OTP_TRUSTED_OWNER", "0")
        .output()
        .unwrap();

    assert_refused_with(
        &format!("{} 가 root 가 아닌", mac.vault.display()),
        &of_another_owner,
    );
    assert!(mac.has_started_no_part());
    assert_eq!(mac.enrollment(), before);
}

#[test]
fn adopt_after_a_file_or_a_folder_can_be_replaced_gives_nothing_away() {
    let mac = Mac::with_a_vault_of_its_own();
    mac.write_an_enrollment(0, 0);
    let places = places_that_the_script_gives_to_root(&mac)
        .into_iter()
        .chain(folders_further_above(&mac));

    for path in places {
        let output = while_others_can_write(&path, 0o775, || {
            mac.run(SECONDS_IN_THE_STEP_100, &["adopt"])
        });

        assert_refused_with(&format!("{} 를 그룹이나", path.display()), &output);
    }
    assert_eq!(mac.account(), None);
    assert_eq!(mac.number_that_was_given(&mac.enrollment_file()), None);
    assert!(!mac.rule_file().exists());
}

#[test]
fn an_access_control_list_that_lets_others_write_a_folder_does_not_end_an_enrollment() {
    let mac = Mac::new();
    let listed = Command::new("/bin/chmod")
        .args(["+a", "everyone allow add_file,delete_child"])
        .arg(above(&mac.vault, 1))
        .status()
        .unwrap();
    assert!(listed.success());

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
}

#[test]
fn a_vault_key_of_an_earlier_install_that_each_user_can_write_stops_neither_enroll_nor_open() {
    let mac = Mac::new();
    let of_an_earlier_install = mac.code_folder.join("vault-key");
    let started = mac.path_of("vault-key-started");
    write_a_program(
        &of_an_earlier_install,
        &format!("touch '{}'", started.display()),
    );
    set_mode(&of_an_earlier_install, 0o777);

    let enrolled = mac.enroll_at(SECONDS_IN_THE_STEP_100);
    let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with(0, &enrolled);
    assert_ended_with(0, &opened);
    assert_eq!(mac.started(), mac.lock_and_hold());
    assert!(!started.exists());
}

#[test]
fn enroll_started_by_a_link_names_the_file_of_vault_in_the_rules() {
    let mut mac = Mac::new();
    let link = mac.path_of("a link to vault");
    symlink(&mac.vault, &link).unwrap();
    let file = std::mem::replace(&mut mac.vault, link);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    let rules = fs::read_to_string(mac.rule_file()).unwrap();
    assert_eq!(
        rules.matches(&format!("{} part ", file.display())).count(),
        3
    );
    assert!(!rules.contains("link"), "{rules}");
}

#[test]
fn forget_takes_an_enrollment_away_whoever_can_replace_the_files() {
    let mac = Mac::with_a_vault_of_its_own();
    let places = places_that_the_script_gives_to_root(&mac)
        .into_iter()
        .chain(folders_further_above(&mac));

    for path in places {
        assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));

        let output = while_others_can_write(&path, 0o777, || {
            mac.command(SECONDS_IN_THE_STEP_100, &["forget"])
                .env("VAULT_OTP_TRUSTED_OWNER", "0")
                .output()
                .unwrap()
        });

        assert_ended_with(0, &output);
        assert!(mac.has_neither_an_enrollment_nor_a_rule());
    }
}
