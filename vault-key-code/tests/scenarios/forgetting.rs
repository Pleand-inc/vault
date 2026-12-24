#![cfg(test)]

use crate::support::{
    code_of, set_immutable, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};

#[test]
fn forget_deletes_the_rule_and_the_enrollment_and_an_old_code_opens_nothing_after_it() {
    let world = World::new();
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );

    let forgot = world.run(SECONDS_IN_THE_STEP_100, &["forget"]);
    let opened = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_eq!(forgot.status.code(), Some(0), "{}", text_of(&forgot.stderr));
    assert!(!world.rule_file().exists());
    assert!(!world.enrollment_file_exists());
    assert_eq!(opened.status.code(), Some(1));
    assert!(text_of(&opened.stderr).contains("vault-key-code enroll"));
    assert_eq!(world.started(), Vec::<String>::new());
}

#[test]
fn forget_without_an_enrollment_ends_with_0() {
    let world = World::new();

    let output = world.run(SECONDS_IN_THE_STEP_100, &["forget"]);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
}

#[test]
fn forget_closes_no_keys_and_says_so_naming_vault_key_lock() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    assert_eq!(
        world
            .open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100))
            .status
            .code(),
        Some(0)
    );

    let output = world.run(SECONDS_IN_THE_STEP_100, &["forget"]);

    assert_eq!(output.status.code(), Some(0));
    assert!(text_of(&output.stdout).contains("이미 열린 키는 닫지 않았으니"));
    assert!(text_of(&output.stdout).contains("vault-key lock"));
    assert_eq!(world.started().len(), 2);
}

#[test]
fn forget_ends_with_1_when_the_enrollment_file_cannot_be_deleted_after_the_rule_is_gone() {
    let world = World::new();
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );
    set_immutable(&world.places().enrollment_file, true);

    let output = world.run(SECONDS_IN_THE_STEP_100, &["forget"]);

    set_immutable(&world.places().enrollment_file, false);
    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("등록 파일을 지우지 못했습니다"));
    assert!(!world.rule_file().exists());
}

#[test]
fn forget_after_forget_ends_with_0() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    assert_eq!(
        world
            .run(SECONDS_IN_THE_STEP_100, &["forget"])
            .status
            .code(),
        Some(0)
    );

    let output = world.run(SECONDS_IN_THE_STEP_100, &["forget"]);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
}
