#![cfg(test)]

use crate::support::{
    command_of_the_part, command_of_the_part_at, copy_of_vault_key_in, error_of,
    output_of_the_part, vault_key, Home, LINE_OF_THE_COMMANDS_OF_KEYS,
};
use crate::written_program::write_a_program;
use std::env;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::PathBuf;

const RUN_OF_THE_KEY: [&str; 6] = ["run", "measuring-1", "ADDRESS", "TOKEN", "--", "true"];
const WORDS_THAT_THE_HELP_LEAVES_OUT: [&str; 14] = [
    "part",
    "agent",
    "hold",
    "asking-device",
    "login",
    "enroll",
    "run",
    "stand",
    "add",
    "added",
    "remove",
    "record",
    "state",
    "lock",
];

fn mark_of_another_helper_in_the_home_of(home: &Home) -> PathBuf {
    let started = home.folder.join("started");
    write_a_program(
        &home.folder.join("vault-key-presence"),
        &format!("touch '{}'", started.display()),
    );
    started
}

#[test]
fn a_program_named_as_the_helper_earlier_in_the_path_is_not_started() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let started = mark_of_another_helper_in_the_home_of(&home);
    let path = format!("{}:{}", home.folder.display(), env::var("PATH").unwrap());

    let output = command_of_the_part(&home, &RUN_OF_THE_KEY)
        .env("PATH", path)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("인증 도우미를 시작하지 못했습니다"));
    assert!(!started.exists());
}

#[test]
fn a_program_named_as_the_helper_beside_a_link_to_vault_key_is_not_started() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let started = mark_of_another_helper_in_the_home_of(&home);
    let link = home.folder.join("vault-key");
    symlink(env!("CARGO_BIN_EXE_vault-key"), &link).unwrap();

    let output = command_of_the_part_at(&link, &home, &RUN_OF_THE_KEY)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("인증 도우미를 시작하지 못했습니다"));
    assert!(!started.exists());
}

#[test]
fn a_run_whose_prompt_is_cancelled_ends_with_1_and_starts_no_command() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let program = copy_of_vault_key_in(&home.folder);
    write_a_program(
        &home.folder.join("vault-key-presence"),
        "cat > /dev/null; exit 3",
    );
    let started = home.folder.join("started");
    let run = [
        "run",
        "measuring-1",
        "ADDRESS",
        "TOKEN",
        "--",
        "touch",
        &started.display().to_string(),
    ]
    .map(String::from);
    let run: Vec<&str> = run.iter().map(String::as_str).collect();

    let output = command_of_the_part_at(&program, &home, &run)
        .output()
        .unwrap();
    command_of_the_part_at(&program, &home, &["lock"])
        .output()
        .unwrap();

    let error = error_of(&output);
    assert!(error.contains("인증이 취소됐습니다"), "{error}");
    assert_eq!(output.status.code(), Some(1));
    assert!(!started.exists());
}

#[test]
fn a_misuse_ends_with_2_says_what_is_wrong_and_shows_how_it_is_used() {
    let home = Home::with_a_vault();
    let misuses: [(&[&str], &str); 3] = [
        (&[], "할 일을 적지 않았습니다"),
        (&["agent", "now"], "agent 뒤에는 아무것도 적지 않습니다"),
        (
            &["give", "measuring-1"],
            "give 는 vault-key 의 명령이 아닙니다",
        ),
    ];

    for (misuse, what_is_wrong) in misuses {
        let output = vault_key(&home, misuse);

        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(error_of(&output).contains(what_is_wrong), "{misuse:?}");
        assert!(error_of(&output).contains(LINE_OF_THE_COMMANDS_OF_KEYS));
        assert_eq!(output.stdout, b"");
    }
}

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
        let output = output_of_the_part(&home, misuse);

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
    fs::write(
        home.folder.join("Library/Application Support/vault/key"),
        "",
    )
    .unwrap();

    let output = vault_key(&home, &["agent"]);

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("소켓의 폴더를 만들지 못했습니다"));
}

#[test]
fn help_names_vault_key_for_the_keys_holds_no_form_of_its_own_and_ends_with_0() {
    let home = Home::with_a_vault();

    for help in ["help", "--help", "-h"] {
        let output = vault_key(&home, &[help]);

        let said = String::from_utf8_lossy(&output.stdout).into_owned();
        assert_eq!(output.status.code(), Some(0), "{help}");
        assert!(
            said.lines()
                .any(|line| line == LINE_OF_THE_COMMANDS_OF_KEYS),
            "{said}"
        );
        for word in WORDS_THAT_THE_HELP_LEAVES_OUT {
            assert!(!said.contains(&format!("vault-key {word}")), "{word}");
        }
    }
}

#[test]
fn lock_ends_with_0_when_no_process_holds_the_keys() {
    let home = Home::with_a_vault();

    let output = output_of_the_part(&home, &["lock"]);

    assert_eq!(output.status.code(), Some(0));
    assert_eq!(
        String::from_utf8_lossy(&output.stdout),
        "키를 닫았습니다.\n"
    );
}

#[test]
fn a_run_on_a_mac_that_is_not_enrolled_ends_with_1_names_enroll_and_starts_no_command() {
    let home = Home::with_a_vault();
    let file = home.folder.join("started");

    let output = output_of_the_part(
        &home,
        &[
            "run",
            "measuring-1",
            "ADDRESS",
            "TOKEN",
            "--",
            "touch",
            &file.to_string_lossy(),
        ],
    );

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("vault key enroll"));
    assert!(error_of(&output).contains(&format!(
        "이 vault 의 경로는 {} 입니다. 그 경로로 실행하세요.",
        fs::canonicalize(env!("CARGO_BIN_EXE_vault-key"))
            .unwrap()
            .with_file_name("vault")
            .display()
    )));
    assert!(!file.exists());
}

#[test]
fn a_run_with_key_minutes_outside_the_range_ends_with_1_and_names_key_minutes() {
    let home = Home::with_a_vault();
    fs::write(
        home.folder
            .join("Library/Application Support/vault/vault-key.json"),
        r#"{"keyMinutes":0}"#,
    )
    .unwrap();

    let output = output_of_the_part(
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

    let output = output_of_the_part(&home, &["enroll"]);

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("금고 파일을 읽지 못했습니다"));
}
