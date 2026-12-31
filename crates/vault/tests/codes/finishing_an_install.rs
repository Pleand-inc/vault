#![cfg(test)]

use crate::adopting_from_the_account::{
    mac_enrolled_by_the_vault_at_the_place_of_the_link, output_where_the_account_has_the_enrollment,
};
use crate::mac::{Mac, DANA};
use crate::rule_of_the_update::told_before_the_rule_of_the_update;
use crate::rules::rules_for;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, text_of, SECONDS_IN_THE_STEP_100, SECRET,
    STEP_100,
};
use crate::written_program::write_a_program;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::os::unix::fs::symlink;
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};

const LOST_ENROLLMENT: &str =
    "이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.\n";
const KEYS_OF_AN_EARLIER_INSTALL: &str = "이전 설치가 연 키가 아직 열려 있으면 vault key lock 으로 닫으세요. 닫기 전에는 Touch ID 를 묻는 실행이 실패합니다.\n";
const RULE_OF_AN_EARLIER_INSTALL: &str =
    "#501 ALL = (root) NOPASSWD: /code/vault-key-code open [0-9]\n";

fn programs_of_an_earlier_install(mac: &Mac) -> [PathBuf; 4] {
    [
        mac.folder_of_the_link().join("vault-key"),
        mac.folder_of_the_link().join("vault-key-presence"),
        mac.code_folder.join("vault-key"),
        mac.code_folder.join("vault-key-code"),
    ]
}

fn is_there(path: &PathBuf) -> bool {
    fs::symlink_metadata(path).is_ok()
}

fn assert_ended_with_0_and_told(told: &str, output: &Output) {
    assert_ended_with(0, output);
    assert_eq!(told_before_the_rule_of_the_update(output), told);
    assert_eq!(text_of(&output.stderr), "");
}

#[test]
fn the_four_programs_of_an_earlier_install_are_deleted_while_a_process_of_one_goes_on() {
    let mac = Mac::new();
    let programs = programs_of_an_earlier_install(&mac);
    for program in &programs {
        write_a_program(program, "echo started; read -r word; echo \"$word\"");
    }
    let mut process = Command::new(&programs[0])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut lines = BufReader::new(process.stdout.take().unwrap()).lines();
    assert_eq!(lines.next().unwrap().unwrap(), "started");

    let output = mac.install();

    assert_ended_with_0_and_told(KEYS_OF_AN_EARLIER_INSTALL, &output);
    assert_eq!(programs.iter().filter(|path| is_there(path)).count(), 0);
    writeln!(process.stdin.take().unwrap(), "it goes on").unwrap();
    assert_eq!(lines.next().unwrap().unwrap(), "it goes on");
    assert!(process.wait().unwrap().success());
}

#[test]
fn links_in_the_places_of_the_four_are_deleted_and_what_they_lead_to_stays() {
    for target_is_there in [true, false] {
        let mac = Mac::new();
        let programs = programs_of_an_earlier_install(&mac);
        let elsewhere = mac.path_of("elsewhere");
        fs::create_dir(&elsewhere).unwrap();
        for program in &programs {
            let target = elsewhere.join(program.file_name().unwrap());
            if target_is_there {
                fs::write(&target, "of somebody else").unwrap();
            }
            symlink(target, program).unwrap();
        }
        let names_before = fs::read_dir(&elsewhere).unwrap().count();

        let output = mac.install();

        assert_ended_with_0_and_told(KEYS_OF_AN_EARLIER_INSTALL, &output);
        assert_eq!(programs.iter().filter(|path| is_there(path)).count(), 0);
        assert_eq!(fs::read_dir(&elsewhere).unwrap().count(), names_before);
    }
}

#[test]
fn a_mac_without_an_earlier_install_gets_no_code_folder_and_no_line() {
    let mac = Mac::new();
    let without_a_code_folder = Mac::new();
    fs::remove_dir(&without_a_code_folder.code_folder).unwrap();

    assert_ended_with_0_and_told("", &mac.install());
    assert_ended_with_0_and_told("", &without_a_code_folder.install());

    assert_eq!(fs::read_dir(&mac.code_folder).unwrap().count(), 0);
    assert!(!without_a_code_folder.code_folder.exists());
}

#[test]
fn a_vault_key_without_a_helper_beside_it_is_deleted_without_a_line() {
    let mac = Mac::new();
    let vault_key = mac.folder_of_the_link().join("vault-key");
    fs::write(&vault_key, "").unwrap();

    assert_ended_with_0_and_told("", &mac.install());

    assert!(!vault_key.exists());
}

#[test]
fn a_file_with_the_name_of_the_other_folder_stays() {
    let mac = Mac::new();
    let of_another_name = [
        mac.folder_of_the_link().join("vault-key-code"),
        mac.code_folder.join("vault-key-presence"),
    ];
    for file in &of_another_name {
        fs::write(file, "").unwrap();
    }

    assert_ended_with_0_and_told("", &mac.install());

    assert_eq!(
        of_another_name.iter().filter(|file| is_there(file)).count(),
        2
    );
}

#[test]
fn each_of_the_four_that_cannot_be_deleted_ends_the_step_with_1_and_is_named() {
    for place in 0..4 {
        let mac = Mac::new();
        let program = programs_of_an_earlier_install(&mac)[place].clone();
        fs::create_dir(&program).unwrap();
        fs::write(program.join("a file"), "").unwrap();

        let output = mac.install();

        assert_refused_with(&format!("{} 를 지우지", program.display()), &output);
        assert!(program.join("a file").exists());
        assert_eq!(text_of(&output.stdout), "");
    }
}

fn mac_with_an_enrollment_of_vault_key_code() -> Mac {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 3);
    fs::write(mac.rule_file(), RULE_OF_AN_EARLIER_INSTALL).unwrap();
    fs::write(mac.code_folder.join("vault-key-code"), "").unwrap();
    mac
}

#[test]
fn an_enrollment_of_vault_key_code_is_carried_over_with_its_wrong_codes() {
    let mac = mac_with_an_enrollment_of_vault_key_code();
    let open = |step: u64| mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

    let output = mac.install();
    let wrong = open(STEP_100 + 5);
    let right = open(STEP_100);

    assert_ended_with_0_and_told("", &output);
    assert!(!mac.terminal_was_opened());
    assert_refused_with("틀린 코드는 16번 더 받습니다", &wrong);
    assert_ended_with(0, &right);
}

#[test]
fn the_program_of_the_codes_is_there_until_the_enrollment_was_carried_over() {
    let mac = mac_with_an_enrollment_of_vault_key_code();
    let program = mac.code_folder.join("vault-key-code");
    let seen = mac.path_of("seen");
    write_a_program(
        &mac.path_of("visudo"),
        &format!(
            "[ -e '{}' ] && touch '{}'; cat >/dev/null",
            program.display(),
            seen.display()
        ),
    );

    assert_ended_with_0_and_told("", &mac.install());

    assert!(seen.exists());
    assert!(!program.exists());
}

#[test]
fn an_enrollment_of_a_vault_at_the_place_of_the_link_goes_on_with_the_installed_one() {
    let mac = mac_enrolled_by_the_vault_at_the_place_of_the_link();

    let output = output_where_the_account_has_the_enrollment(mac.install_command(&[]), &mac);
    let opened = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with_0_and_told("", &output);
    assert_eq!(
        fs::read_to_string(mac.rule_file()).unwrap(),
        rules_for(DANA.id, &mac)
    );
    assert_ended_with(0, &opened);
}

#[test]
fn an_enrollment_that_cannot_be_carried_over_loses_its_rules_and_is_told_first() {
    let mac = mac_with_an_enrollment_of_vault_key_code();
    fs::write(mac.enrollment_file(), "{").unwrap();
    let helper = mac.folder_of_the_link().join("vault-key-presence");
    fs::write(helper, "").unwrap();

    let output = mac.install();

    assert_ended_with(0, &output);
    assert_eq!(
        told_before_the_rule_of_the_update(&output),
        format!("{LOST_ENROLLMENT}{KEYS_OF_AN_EARLIER_INSTALL}")
    );
    assert!(text_of(&output.stderr).contains("등록 파일"));
    assert_eq!(fs::read_to_string(mac.enrollment_file()).unwrap(), "{");
    assert!(!mac.rule_file().exists());
    assert!(!mac.code_folder.join("vault-key-code").exists());
}

#[test]
fn a_link_in_the_place_of_vault_key_code_ends_no_enrollment_and_keeps_no_rule_without_one() {
    for is_enrolled in [true, false] {
        let mac = Mac::new();
        if is_enrolled {
            mac.write_an_enrollment(0, 0);
        }
        fs::write(mac.rule_file(), RULE_OF_AN_EARLIER_INSTALL).unwrap();
        let of_somebody_else = mac.path_of("of somebody else");
        fs::write(&of_somebody_else, "of somebody else").unwrap();
        let link = mac.code_folder.join("vault-key-code");
        symlink(&of_somebody_else, &link).unwrap();

        let output = mac.install();

        assert_ended_with_0_and_told("", &output);
        assert!(!is_there(&link));
        assert_eq!(
            fs::read_to_string(of_somebody_else).unwrap(),
            "of somebody else"
        );
        assert_eq!(
            fs::read_to_string(mac.rule_file()).ok(),
            is_enrolled.then(|| rules_for(DANA.id, &mac))
        );
    }
}

#[test]
fn rules_that_cannot_be_deleted_end_the_step_with_1_and_are_named() {
    for is_enrolled in [true, false] {
        let mac = Mac::new();
        if is_enrolled {
            mac.write_an_enrollment(0, 0);
            fs::write(mac.enrollment_file(), "{").unwrap();
        }
        fs::create_dir(mac.rule_file()).unwrap();
        fs::write(mac.rule_file().join("a file"), "").unwrap();

        let output = mac.install();

        assert_refused_with(&mac.rule_file().display().to_string(), &output);
        assert_eq!(text_of(&output.stdout), "");
    }
}
