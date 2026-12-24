#![cfg(test)]

use crate::support::{
    code_of, mode_of, set_mode, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;

#[test]
fn after_an_enrollment_the_folder_has_the_mode_0700_and_the_file_0600() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let places = world.places();
    assert_eq!(
        places.enrollment_file,
        world.code_folder.join("enrollment").join("enrollment.json")
    );
    assert_eq!(mode_of(&places.enrollment_folder), 0o700);
    assert_eq!(mode_of(&places.enrollment_file), 0o600);
}

#[test]
fn an_enrollment_closes_a_folder_that_was_wider() {
    let world = World::new();
    let places = world.places();
    fs::create_dir(&places.enrollment_folder).unwrap();
    set_mode(&places.enrollment_folder, 0o755);

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(mode_of(&places.enrollment_folder), 0o700);
}

#[test]
fn an_open_with_a_wrong_code_gives_the_folder_and_the_file_their_modes_again() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let places = world.places();
    set_mode(&places.enrollment_folder, 0o755);
    set_mode(&places.enrollment_file, 0o644);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 2));

    assert_eq!(output.status.code(), Some(1));
    assert_eq!(mode_of(&places.enrollment_folder), 0o700);
    assert_eq!(mode_of(&places.enrollment_file), 0o600);
}
