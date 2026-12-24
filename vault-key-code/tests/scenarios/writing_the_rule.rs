#![cfg(test)]

use crate::support::{eve, mode_of, set_mode, text_of, World, SECONDS_IN_THE_STEP_100};
use std::fs;
use vault_key_code::rule::text_of_the_rule;

#[test]
fn an_enrollment_writes_the_rule_that_visudo_checked_with_the_mode_0440() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let rule = text_of_the_rule(501, &world.program);
    assert_eq!(fs::read_to_string(world.rule_file()).unwrap(), rule);
    assert!(rule.contains("/Application\\ Support/vault/code/vault-key-code open "));
    assert_eq!(mode_of(&world.rule_file()), 0o440);
    assert_eq!(world.log_of("text-checked-by-visudo"), rule);
    assert_eq!(world.log_of("visudo.args"), "-c -f -\n");
    assert_eq!(
        fs::read_dir(&world.rule_folder).unwrap().count(),
        1,
        "the folder of the rule holds the rule alone"
    );
}

#[test]
fn a_rule_that_cannot_be_written_ends_with_1_naming_its_folder_after_the_enrollment_was_kept() {
    let world = World::new();
    set_mode(&world.rule_folder, 0o500);

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    set_mode(&world.rule_folder, 0o755);
    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains(&world.rule_folder.display().to_string()));
    assert_eq!(world.enrollment().user, 501);
    assert!(!world.rule_file().exists());
}

#[test]
fn a_rule_that_visudo_refuses_ends_with_1_and_writes_neither_file() {
    let world = World::new();
    fs::write(world.path_of("status-of-visudo"), "1").unwrap();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("visudo 가 sudo 규칙을 받지 않아"));
    assert!(!world.rule_file().exists());
    assert!(!world.enrollment_file_exists());
    assert!(!world.terminal_was_opened());
}

#[test]
fn a_second_enrollment_by_another_user_names_that_user_alone() {
    let world = World::new();
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );

    let output = world
        .enroll_command(&eve(), SECONDS_IN_THE_STEP_100 + 60)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(
        fs::read_to_string(world.rule_file()).unwrap(),
        text_of_the_rule(502, &world.program)
    );
}

#[test]
fn a_rule_left_half_written_by_an_earlier_enrollment_is_written_over() {
    let world = World::new();
    let half_written = world.rule_folder.join("vault-key-code.new");
    fs::write(&half_written, "#501 ALL").unwrap();
    set_mode(&half_written, 0o440);

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert!(!half_written.exists());
    assert_eq!(
        fs::read_to_string(world.rule_file()).unwrap(),
        text_of_the_rule(501, &world.program)
    );
}
