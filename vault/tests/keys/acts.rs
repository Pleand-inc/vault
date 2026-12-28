#![cfg(test)]

use crate::commands::{
    command_of_a_run_that_touches, error_of, output_of_the_part, text_of, vault_key,
};
use crate::home::Home;
use std::fs;

#[test]
fn a_misuse_of_an_act_on_keys_ends_with_2_says_what_is_wrong_and_shows_how_vault_key_is_used() {
    let home = Home::with_a_vault();
    let run_without_its_parts = "run 에는 이름, 주소 변수, 토큰 변수";
    let misuses: [(&[&str], &str); 8] = [
        (
            &["enroll", "the-master-password"],
            "enroll 뒤에는 아무것도 적지 않습니다",
        ),
        (&["lock", "now"], "lock 뒤에는 아무것도 적지 않습니다"),
        (&["state", "now"], "state 뒤에는 아무것도 적지 않습니다"),
        (&["list", "now"], "list 뒤에는 아무것도 적지 않습니다"),
        (
            &["run", "measuring-1", "ADDRESS", "TOKEN"],
            run_without_its_parts,
        ),
        (
            &["run", "measuring-1", "ADDRESS", "TOKEN", "--"],
            run_without_its_parts,
        ),
        (&["run", "measuring-1", "--", "true"], run_without_its_parts),
        (
            &["run", "measuring-1", "--then", "--", "true"],
            "--then 뒤에는 키의 이름이 있어야 합니다",
        ),
    ];

    for (misuse, what_is_wrong) in misuses {
        let output = vault_key(&home, misuse);

        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(error_of(&output).contains(what_is_wrong), "{misuse:?}");
        assert!(error_of(&output).contains("vault key run <이름>"));
        assert_eq!(output.stdout, b"");
    }
    assert!(!home.world.places().presence_file.exists());
}

#[test]
fn the_process_that_holds_the_keys_ends_with_1_and_says_why_when_its_socket_has_no_folder() {
    let home = Home::with_a_vault();
    fs::write(home.socket().parent().unwrap(), "").unwrap();

    let output = output_of_the_part(&home, &["agent"]);

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("소켓의 폴더를 만들지 못했습니다"));
}

#[test]
fn lock_ends_with_0_when_no_process_holds_the_keys() {
    let home = Home::with_a_vault();

    let output = vault_key(&home, &["lock"]);

    assert_eq!(output.status.code(), Some(0));
    assert_eq!(text_of(&output.stdout), "키를 닫았습니다.\n");
}

#[test]
fn a_run_on_a_mac_that_is_not_enrolled_ends_with_1_names_enroll_and_starts_no_command() {
    let home = Home::with_a_vault();
    let started = home.folder.join("started");

    let output = command_of_a_run_that_touches(&started, &home)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("vault key enroll"));
    assert!(error_of(&output).contains(&format!(
        "이 vault 의 경로는 {} 입니다. 그 경로로 실행하세요.",
        fs::canonicalize(home.vault()).unwrap().display()
    )));
    assert!(!started.exists());
}

#[test]
fn a_run_with_key_minutes_outside_the_range_ends_with_1_and_names_key_minutes() {
    let home = Home::with_a_vault();
    fs::write(home.settings_file(), r#"{"keyMinutes":0}"#).unwrap();

    let output = vault_key(
        &home,
        &["run", "measuring-1", "ADDRESS", "TOKEN", "--", "true"],
    );

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("keyMinutes"));
    assert!(error_of(&output).contains("1 에서 1440"));
}

#[test]
fn enroll_with_a_vault_file_that_is_missing_ends_with_1() {
    let home = Home::with_a_vault();
    fs::remove_file(home.world.places().vault_file).unwrap();

    let output = vault_key(&home, &["enroll"]);

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("금고 파일을 읽지 못했습니다"));
}
