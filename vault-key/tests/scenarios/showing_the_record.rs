#![cfg(test)]

use crate::support::{
    command_of_the_part_at, error_of, numbered_lines, output_of_the_part,
    program_whose_presence_marks_a_file, Home,
};
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::process::Output;

const NO_RUN_IS_RECORDED: &str = "기록된 실행이 없습니다.\n";

fn home_with_a_record_of_30_lines() -> Home {
    let home = Home::with_a_vault();
    fs::write(home.record_file(), numbered_lines(1..=30)).unwrap();
    home
}

fn said_by(output: &Output) -> String {
    String::from_utf8_lossy(&output.stdout).into_owned()
}

#[test]
fn the_last_20_lines_are_printed_in_their_order_without_a_process_or_a_presence() {
    let home = home_with_a_record_of_30_lines();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);

    let output = command_of_the_part_at(&marking.program, &home, &["record"])
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert_eq!(said_by(&output), numbered_lines(11..=30));
    assert!(!home.has_a_process_that_holds_the_keys());
    assert!(!marking.asked.exists());
}

#[test]
fn as_many_lines_are_printed_as_the_count_says_or_each_when_the_file_holds_fewer() {
    let home = home_with_a_record_of_30_lines();

    for (count, printed) in [
        ("1", numbered_lines(30..=30)),
        ("25", numbered_lines(6..=30)),
        ("10000", numbered_lines(1..=30)),
    ] {
        let output = output_of_the_part(&home, &["record", "--last", count]);

        assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
        assert_eq!(said_by(&output), printed, "{count}");
    }
}

#[test]
fn a_record_that_does_not_exist_or_is_empty_is_told_beside_the_output() {
    let without = Home::with_a_vault();
    let empty = Home::with_a_vault();
    fs::write(empty.record_file(), "").unwrap();

    for home in [without, empty] {
        let output = output_of_the_part(&home, &["record"]);

        assert_eq!(output.status.code(), Some(0));
        assert_eq!(output.stdout, b"");
        assert_eq!(error_of(&output), NO_RUN_IS_RECORDED);
    }
}

#[test]
fn a_record_that_cannot_be_read_ends_with_1_and_names_the_file() {
    let closed = home_with_a_record_of_30_lines();
    fs::set_permissions(closed.record_file(), Permissions::from_mode(0o000)).unwrap();
    let folder = Home::with_a_vault();
    fs::create_dir(folder.record_file()).unwrap();

    for home in [closed, folder] {
        let output = output_of_the_part(&home, &["record"]);

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(1), "{error}");
        assert_eq!(output.stdout, b"");
        assert!(
            error.contains(&home.record_file().display().to_string()),
            "{error}"
        );
        assert!(!error.contains(NO_RUN_IS_RECORDED.trim_end()), "{error}");
    }
}

#[test]
fn another_word_or_a_count_of_another_form_ends_with_2_and_prints_no_line() {
    let home = home_with_a_record_of_30_lines();
    let misuses: [&[&str]; 5] = [
        &["record", "--last"],
        &["record", "--last", "0"],
        &["record", "--last", "10001"],
        &["record", "--last", "many"],
        &["record", "records"],
    ];

    for misuse in misuses {
        let output = output_of_the_part(&home, misuse);

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(error.contains("vault key record"), "{error}");
        assert!(!format!("{error}{}", said_by(&output)).contains("line "));
    }
}
