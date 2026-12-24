#![cfg(test)]

use crate::support::{code_of, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};

#[test]
fn the_code_of_the_step_of_now_of_the_rfc_secret_at_59_seconds_is_taken() {
    let world = World::new();
    world.write_an_enrollment(0, 0);

    let output = world.open_at(59, "287082");

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.enrollment().last_step, 1);
}

#[test]
fn the_code_of_the_step_before_or_after_is_taken() {
    for step in [STEP_100 - 1, STEP_100 + 1] {
        let world = World::new();
        world.write_an_enrollment(0, 0);

        let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_eq!(
            output.status.code(),
            Some(0),
            "{step} {}",
            text_of(&output.stderr)
        );
        assert_eq!(world.enrollment().last_step, step);
    }
}

#[test]
fn a_code_two_steps_away_ends_with_1_and_opens_nothing() {
    for step in [STEP_100 - 2, STEP_100 + 2] {
        let world = World::new();
        world.write_an_enrollment(0, 0);

        let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_eq!(output.status.code(), Some(1), "{step}");
        assert_eq!(world.started(), Vec::<String>::new());
    }
}
