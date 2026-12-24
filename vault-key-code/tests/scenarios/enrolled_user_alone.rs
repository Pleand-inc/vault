#![cfg(test)]

use crate::support::{code_of, eve, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};
use std::fs;

#[test]
fn open_without_an_enrollment_ends_with_1_and_names_enroll_and_the_program() {
    let world = World::new();

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("vault-key-code enroll"));
    assert!(text_of(&output.stderr).contains(&world.program.display().to_string()));
}

#[test]
fn open_by_another_user_ends_with_1_without_checking_the_code() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let before = fs::read(world.places().enrollment_file).unwrap();
    let code = code_of(SECRET, STEP_100);

    let by_another = world
        .command_as(&eve(), SECONDS_IN_THE_STEP_100)
        .args(["open", &code])
        .output()
        .unwrap();
    let without_a_user = world
        .command(SECONDS_IN_THE_STEP_100, &["open", &code])
        .env_remove("SUDO_UID")
        .output()
        .unwrap();

    for output in [by_another, without_a_user] {
        assert_eq!(output.status.code(), Some(1));
        assert!(text_of(&output.stderr).contains("id 501 사용자의 것입니다"));
    }
    assert_eq!(world.started(), Vec::<String>::new());
    assert_eq!(fs::read(world.places().enrollment_file).unwrap(), before);
}
