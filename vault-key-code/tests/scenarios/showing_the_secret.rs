#![cfg(test)]

use crate::support::{
    address_for, code_of, dana, modules_of_a_code_for, modules_of_the_first_drawing_in, text_of,
    World, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;
use std::process::Stdio;
use vault_key_code::code::base32_of;
use vault_key_code::qr::START_OF_A_LINE;
use vault_key_code::terminal::{CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN, ENTER_THE_ALTERNATE_SCREEN};

#[test]
fn the_code_on_the_terminal_holds_the_address_and_the_line_under_it_the_secret_in_groups() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(
        address_for("dana", SECRET),
        "otpauth://totp/vault:dana?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=vault&algorithm=SHA1&digits=6&period=30"
    );
    let terminal = world.terminal();
    assert_eq!(
        modules_of_the_first_drawing_in(&terminal),
        modules_of_a_code_for(&address_for("dana", SECRET))
    );
    let line_under_the_code = terminal
        .lines()
        .skip_while(|line| !line.contains(START_OF_A_LINE))
        .find(|line| !line.contains(START_OF_A_LINE))
        .unwrap();
    assert!(line_under_the_code.contains("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ"));
}

#[test]
fn with_its_output_sent_to_a_file_the_code_and_the_secret_appear_on_the_terminal_alone() {
    let world = World::new();

    let output = world
        .enroll_command(&dana(), SECONDS_IN_THE_STEP_100)
        .stdout(Stdio::from(world.file_at("output")))
        .stderr(Stdio::from(world.file_at("errors")))
        .status()
        .unwrap();

    assert_eq!(output.code(), Some(0));
    assert!(world.terminal().contains(START_OF_A_LINE));
    assert!(world.terminal().contains("GEZD GNBV"));
    for name in ["output", "errors"] {
        let text = fs::read_to_string(world.path_of(name)).unwrap();
        assert!(!text.contains(START_OF_A_LINE), "{name}");
        assert!(!text.contains('▀') && !text.contains('▄'), "{name}");
        assert!(!text.contains(&base32_of(SECRET)), "{name}");
        assert!(!text.contains("GEZD GNBV"), "{name}");
    }
}

fn assert_shown_on_the_alternate_screen_alone(terminal: &str) {
    let (before, rest) = terminal.split_once(ENTER_THE_ALTERNATE_SCREEN).unwrap();
    let (shown, after) = rest
        .split_once(CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN)
        .unwrap();
    assert!(shown.contains(START_OF_A_LINE));
    assert!(shown.contains("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ"));
    for outside in [before, after] {
        assert!(!outside.contains(START_OF_A_LINE));
        assert!(!outside.contains("GEZD"));
        assert!(!outside.contains(&base32_of(SECRET)));
    }
}

#[test]
fn the_code_and_the_secret_are_shown_on_the_alternate_screen_and_cleared_with_a_right_code() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_shown_on_the_alternate_screen_alone(&world.terminal());
}

#[test]
fn the_code_and_the_secret_are_shown_on_the_alternate_screen_and_cleared_with_a_wrong_code() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100 + 2)]);

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert_shown_on_the_alternate_screen_alone(&world.terminal());
}

#[test]
fn the_alternate_screen_is_left_when_no_code_is_typed() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[PASSWORD]);

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert_shown_on_the_alternate_screen_alone(&world.terminal());
}
