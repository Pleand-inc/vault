#![cfg(test)]

use crate::support::{code_of, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};

fn a_wrong_code() -> String {
    code_of(SECRET, STEP_100 + 5)
}

#[test]
fn a_wrong_code_ends_with_1_and_says_that_19_are_left() {
    let world = World::new();
    world.write_an_enrollment(0, 0);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("코드가 맞지 않습니다"));
    assert!(text_of(&output.stderr).contains("틀린 코드는 19번 더 받습니다"));
    assert_eq!(world.started(), Vec::<String>::new());
}

#[test]
fn a_right_code_between_wrong_ones_does_not_lower_the_count() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    world.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());
    world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert!(text_of(&output.stderr).contains("틀린 코드는 18번 더 받습니다"));
    assert_eq!(world.enrollment().wrong_codes, 2);
}

fn says_to_enroll_again(world: &World, errors: &[u8]) -> bool {
    let errors = text_of(errors);
    errors.contains("vault-key-code enroll 을 실행해 다시 등록하세요")
        && errors.contains(&world.program.display().to_string())
}

#[test]
fn the_twentieth_wrong_code_says_to_enroll_again_and_gives_the_path_of_the_program() {
    let world = World::new();
    world.write_an_enrollment(0, 19);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &a_wrong_code());

    assert_eq!(output.status.code(), Some(1));
    assert!(says_to_enroll_again(&world, &output.stderr));
    assert_eq!(world.enrollment().wrong_codes, 20);
}

#[test]
fn no_code_is_taken_after_the_twentieth_and_the_count_stays_20() {
    let world = World::new();
    world.write_an_enrollment(0, 20);

    for code in [code_of(SECRET, STEP_100), a_wrong_code()] {
        let output = world.open_at(SECONDS_IN_THE_STEP_100, &code);

        assert_eq!(output.status.code(), Some(1));
        assert!(says_to_enroll_again(&world, &output.stderr));
    }
    assert_eq!(world.started(), Vec::<String>::new());
    assert_eq!(world.enrollment().wrong_codes, 20);
}

#[test]
fn a_new_enrollment_starts_the_count_at_0() {
    let world = World::new();
    world.write_an_enrollment(0, 20);
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );

    let wrong = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &a_wrong_code());
    let right = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert!(text_of(&wrong.stderr).contains("틀린 코드는 19번 더 받습니다"));
    assert_eq!(right.status.code(), Some(0), "{}", text_of(&right.stderr));
}
