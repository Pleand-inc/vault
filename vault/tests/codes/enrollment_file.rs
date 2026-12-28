#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, code_of, mode_of, set_mode, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;

#[test]
fn after_an_enrollment_the_folder_and_its_files_are_closed_and_belong_to_the_account() {
    let mac = Mac::new();

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    for (path, mode) in [
        (mac.enrollment_folder(), 0o700),
        (mac.enrollment_file(), 0o600),
        (mac.lock(), 0o600),
    ] {
        assert_eq!(mode_of(&path), mode, "{}", path.display());
        assert_eq!(
            mac.number_that_was_given(&path),
            Some(499),
            "{}",
            path.display()
        );
    }
    assert_eq!(fs::read_dir(mac.enrollment_folder()).unwrap().count(), 2);
}

#[test]
fn an_enrollment_closes_a_folder_that_was_wider() {
    let mac = Mac::new();
    fs::create_dir(mac.enrollment_folder()).unwrap();
    set_mode(&mac.enrollment_folder(), 0o755);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert_eq!(mode_of(&mac.enrollment_folder()), 0o700);
}

#[test]
fn an_open_with_a_wrong_code_gives_the_folder_and_the_file_their_modes_again() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    set_mode(&mac.enrollment_folder(), 0o755);
    set_mode(&mac.enrollment_file(), 0o644);

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100 + 2));

    assert_ended_with(1, &output);
    assert_eq!(mode_of(&mac.enrollment_folder()), 0o700);
    assert_eq!(mode_of(&mac.enrollment_file()), 0o600);
}
