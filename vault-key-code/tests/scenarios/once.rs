#![cfg(test)]

use crate::support::{code_of, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};

#[test]
fn the_same_code_a_second_time_ends_with_1_says_it_was_used_and_is_counted() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    assert_eq!(
        world.open_at(SECONDS_IN_THE_STEP_100, &code).status.code(),
        Some(0)
    );

    let output = world.open_at(SECONDS_IN_THE_STEP_100 + 10, &code);

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("이미 쓴 코드입니다"));
    assert!(text_of(&output.stderr).contains("틀린 코드는 19번 더 받습니다"));
    assert_eq!(
        world.started(),
        [
            format!("part lock {}", world.vault_file.display()),
            format!("part hold {}", world.vault_file.display()),
        ]
    );
    assert_eq!(world.enrollment().wrong_codes, 1);
}

#[test]
fn the_code_of_an_earlier_step_after_a_later_one_ends_with_1() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    assert_eq!(
        world
            .open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 1))
            .status
            .code(),
        Some(0)
    );

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("이미 쓴 코드입니다"));
    assert_eq!(world.started().len(), 2);
}

#[test]
fn the_first_code_of_the_enrollment_opens_nothing_after_it() {
    let world = World::new();
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );

    let output = world.open_at(SECONDS_IN_THE_STEP_100 + 10, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("이미 쓴 코드입니다"));
    assert_eq!(world.started(), Vec::<String>::new());
}
