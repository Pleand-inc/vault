#![cfg(test)]

use crate::support::{
    code_of, dana, set_mode, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;
use std::os::unix::fs::symlink;
use std::path::PathBuf;
use vault_key_code::rule::text_of_the_rule;

fn what_can_be_replaced(world: &World) -> [PathBuf; 4] {
    [
        world.program.clone(),
        world.vault_key.clone(),
        world.code_folder.clone(),
        world
            .code_folder
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .to_owned(),
    ]
}

#[test]
fn enroll_ends_with_1_and_names_a_file_or_a_folder_that_its_group_or_others_can_write() {
    for mode in [0o775, 0o757] {
        let world = World::new();
        for path in what_can_be_replaced(&world) {
            let mode_before = fs::metadata(&path).unwrap().permissions();
            set_mode(&path, mode);

            let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

            fs::set_permissions(&path, mode_before).unwrap();
            assert_eq!(output.status.code(), Some(1), "{} {mode:o}", path.display());
            assert!(
                text_of(&output.stderr).contains(&format!(
                    "{} 를 그룹이나 다른 사용자가 쓸 수 있어",
                    path.display()
                )),
                "{}",
                text_of(&output.stderr)
            );
        }
        assert!(!world.terminal_was_opened());
        assert!(!world.enrollment_file_exists());
    }
}

#[test]
fn enroll_ends_with_1_and_names_the_file_of_a_user_who_is_not_trusted() {
    let world = World::new();

    let output = world
        .enroll_command(&dana(), SECONDS_IN_THE_STEP_100)
        .env("VAULT_KEY_CODE_TRUSTED_OWNER", "0")
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains(&format!(
        "{} 가 root 가 아닌 사용자(id {})의 것이어서",
        world.program.display(),
        world.me
    )));
    assert!(!world.terminal_was_opened());
}

#[test]
fn enroll_ends_with_1_when_vault_key_beside_it_is_a_link() {
    let world = World::new();
    let elsewhere = world.path_of("vault-key");
    fs::rename(&world.vault_key, &elsewhere).unwrap();
    symlink(&elsewhere, &world.vault_key).unwrap();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains(&format!(
        "{} 가 파일이 아니라 링크나 폴더여서",
        world.vault_key.display()
    )));
    assert!(!world.terminal_was_opened());
}

#[test]
fn open_after_vault_key_of_the_code_folder_became_writable_starts_nothing_and_counts_nothing() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    set_mode(&world.vault_key, 0o775);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains(&world.vault_key.display().to_string()));
    assert_eq!(world.started(), Vec::<String>::new());
    let enrollment = world.enrollment();
    assert_eq!(enrollment.last_step, 0);
    assert_eq!(enrollment.wrong_codes, 0);
}

#[test]
fn enroll_started_by_a_link_names_the_file_in_the_code_folder_in_the_rule() {
    let world = World::new();
    let link = world.path_of("vault-key-code");
    symlink(&world.program, &link).unwrap();

    let output = world
        .enroll_command(&dana(), SECONDS_IN_THE_STEP_100)
        .env("VAULT_KEY_CODE_PROGRAM", &link)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(
        fs::read_to_string(world.rule_file()).unwrap(),
        text_of_the_rule(501, &world.program)
    );
    assert!(world.enrollment_file_exists());
}

#[test]
fn enroll_ends_with_1_and_names_vault_key_when_the_code_folder_holds_none() {
    let world = World::new();
    fs::remove_file(&world.vault_key).unwrap();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains(&format!(
        "{} 를 확인하지 못했습니다",
        world.vault_key.display()
    )));
    assert!(!world.terminal_was_opened());
}
