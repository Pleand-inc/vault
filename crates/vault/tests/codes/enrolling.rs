#![cfg(test)]

use crate::code::base32_of;
use crate::mac::{Enrollment, Mac, DANA, EVE};
use crate::support::{
    assert_ended_with, assert_refused_with, base64_of, code_of, id_of_the_vault_in,
    key_of_the_vault_in, mode_of, started_by_a_shell_after, text_of, write_entries_sealed_with,
    ANOTHER_SECRET, FIXTURE_OF_ANOTHER_VAULT, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET,
    SECRET_IN_GROUPS, STEP_100,
};
use std::fs::{self, File};
use std::io::Seek;
use std::path::Path;
use std::process::Stdio;

const A_KEY_AND_A_LOGIN_WITH_A_PASSKEY: &str = r#"[{"id":"1","title":"records","password":"secret","kind":"key","scheme":"bearer","url":"https://a.example/"},{"id":"2","title":"mail","password":"secret","passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"a.example","later":[1]}}]"#;

#[test]
fn a_right_password_and_a_right_first_code_keep_an_enrollment_that_opens_with_the_next_code() {
    let mac = Mac::new();
    let vault_key = key_of_the_vault_in(&mac.vault_file);

    let enrolled = mac.enroll_at(SECONDS_IN_THE_STEP_100);
    let enrollment = mac.enrollment();
    let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with(0, &enrolled);
    assert_eq!(
        enrollment,
        Enrollment {
            user: DANA.id,
            vault_file: mac.vault_file.clone(),
            vault_id: id_of_the_vault_in(&mac.vault_file),
            vault_key: vault_key.to_vec(),
            secret: SECRET.to_vec(),
            last_step: STEP_100,
            wrong_codes: 0,
        }
    );
    assert_ended_with(0, &opened);
    assert_eq!(mac.key_given_to_hold(), base64_of(&vault_key));
    for stand_in in ["sudo.log", "visudo.args", "dscl.args"] {
        assert!(!mac.log_of(stand_in).is_empty(), "{stand_in}");
    }
}

#[test]
fn a_vault_whose_login_holds_a_passkey_is_enrolled_and_opens_with_a_code() {
    let mac = Mac::new();
    let vault_key = key_of_the_vault_in(&mac.vault_file);
    write_entries_sealed_with(
        &vault_key,
        &mac.vault_file,
        A_KEY_AND_A_LOGIN_WITH_A_PASSKEY,
    );

    let enrolled = mac.enroll_at(SECONDS_IN_THE_STEP_100);
    let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_ended_with(0, &enrolled);
    assert_ended_with(0, &opened);
    assert_eq!(mac.key_given_to_hold(), base64_of(&vault_key));
}

#[test]
fn a_mac_without_a_code_folder_gets_one_that_root_alone_can_write() {
    let mac = Mac::with_the_paths("usr/local/bin/vault", "vault.json");
    let vault_folder = mac.code_folder.parent().unwrap();
    fs::remove_dir_all(vault_folder).unwrap();
    let enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);

    let output = started_by_a_shell_after("umask 077", &enroll)
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    for folder in [vault_folder, &mac.code_folder] {
        assert_eq!(mode_of(folder), 0o755, "{}", folder.display());
        assert_eq!(mac.number_that_was_given(folder), None);
    }
}

#[test]
fn a_wrong_password_ends_with_1_before_a_secret_is_shown() {
    let mac = Mac::new();

    let output = mac.enroll_typing(
        SECONDS_IN_THE_STEP_100,
        &["not the password", &code_of(SECRET, STEP_100)],
    );

    assert_refused_with("마스터 비밀번호가 맞지 않습니다", &output);
    for secret in [&base32_of(SECRET), SECRET_IN_GROUPS] {
        assert!(!mac.terminal().contains(secret));
    }
    assert!(!mac.enrollment_folder().exists());
}

#[test]
fn a_first_code_of_the_step_before_enrolls_with_that_step() {
    let mac = Mac::new();

    let output = mac.enroll_typing(
        SECONDS_IN_THE_STEP_100,
        &[PASSWORD, &code_of(SECRET, STEP_100 - 1)],
    );

    assert_ended_with(0, &output);
    assert_eq!(mac.enrollment().last_step, STEP_100 - 1);
}

#[test]
fn a_first_code_that_is_no_right_code_ends_with_1_and_changes_no_enrollment() {
    let right_code = code_of(SECRET, STEP_100);
    for code in [
        code_of(SECRET, STEP_100 - 2),
        code_of(SECRET, STEP_100 + 2),
        format!("{right_code} "),
        String::new(),
    ] {
        let mac = Mac::new();

        let output = mac.enroll_typing(SECONDS_IN_THE_STEP_100, &[PASSWORD, &code]);

        assert_refused_with("첫 코드가 맞지 않습니다", &output);
        assert!(mac.has_neither_an_enrollment_nor_a_rule());

        mac.write_an_enrollment(7, 3);
        let before = mac.enrollment();
        mac.enroll_typing(SECONDS_IN_THE_STEP_100, &[PASSWORD, &code]);
        assert_eq!(mac.enrollment(), before);
    }
}

#[test]
fn without_a_terminal_it_ends_with_2_and_reads_nothing_from_its_standard_input() {
    let mac = Mac::new();
    let path = mac.path_of("standard-input");
    fs::write(
        &path,
        format!("{PASSWORD}\n{}\n", code_of(SECRET, STEP_100)),
    )
    .unwrap();
    let mut standard_input = File::open(path).unwrap();
    let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
    fs::remove_file(mac.path_of("terminal-input")).unwrap();

    let output = enroll
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_ended_with(2, &output);
    assert!(text_of(&output.stderr).contains("터미널이 없어"));
    assert_eq!(standard_input.stream_position().unwrap(), 0);
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

#[test]
fn a_password_on_the_standard_input_is_not_read_while_the_terminal_gives_one() {
    let mac = Mac::new();
    let wrong = mac.path_of("standard-input");
    fs::write(&wrong, "not the password\n000000\n").unwrap();
    let mut standard_input = File::open(wrong).unwrap();

    let output = mac
        .enroll_command(SECONDS_IN_THE_STEP_100)
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    assert_eq!(standard_input.stream_position().unwrap(), 0);
}

#[test]
fn enroll_without_one_vault_file_ends_with_2_shows_how_it_is_used_and_asks_for_no_password() {
    let mac = Mac::new();
    mac.type_at_the_terminal(&[PASSWORD]);

    for words in [vec!["enroll"], vec!["enroll", "/a.json", "/b.json"]] {
        let output = mac.run(SECONDS_IN_THE_STEP_100, &words);

        assert_ended_with(2, &output);
        assert!(text_of(&output.stderr).contains("금고 파일의 경로 하나만 적습니다"));
        assert!(text_of(&output.stderr).contains("vault otp enroll"));
    }
    assert!(!mac.terminal_was_opened());
}

#[test]
fn a_second_enrollment_replaces_the_first_whole() {
    let mut mac = Mac::new();
    assert_ended_with(0, &mac.enroll_at(SECONDS_IN_THE_STEP_100));
    let first_vault_file = mac.vault_file.clone();
    let another_vault = Path::new(FIXTURE_OF_ANOTHER_VAULT);
    mac.vault_file = mac.path_of("another-vault.json");
    fs::copy(another_vault, &mac.vault_file).unwrap();
    let step = STEP_100 + 2;
    let mut second = mac.enroll_command(step * 30);
    mac.type_at_the_terminal(&[PASSWORD, &code_of(ANOTHER_SECRET, step)]);

    let output = second
        .envs(EVE.variables())
        .env("VAULT_OTP_SECRET", text_of(ANOTHER_SECRET))
        .output()
        .unwrap();
    let text = fs::read_to_string(mac.enrollment_file()).unwrap();
    let enrollment = mac.enrollment();
    let with_the_old_secret = mac
        .command((step + 1) * 30, &["open", &code_of(SECRET, step + 1)])
        .envs(EVE.variables())
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    assert_eq!(
        enrollment,
        Enrollment {
            user: EVE.id,
            vault_file: mac.vault_file.clone(),
            vault_id: id_of_the_vault_in(another_vault),
            vault_key: key_of_the_vault_in(another_vault).to_vec(),
            secret: ANOTHER_SECRET.to_vec(),
            last_step: step,
            wrong_codes: 0,
        }
    );
    for of_the_first in [
        id_of_the_vault_in(&first_vault_file),
        first_vault_file.display().to_string(),
    ] {
        assert!(!text.contains(&of_the_first), "{of_the_first}");
    }
    assert_ended_with(1, &with_the_old_secret);
    assert!(mac.has_started_no_part());
}
