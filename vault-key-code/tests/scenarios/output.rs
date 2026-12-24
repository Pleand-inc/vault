#![cfg(test)]

use crate::support::{
    base64_of, code_of, dana, key_of_the_vault_in, parts_of_8_characters, text_of, World, PASSWORD,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use std::process::Output;
use vault_key::escapes::hex_of;
use vault_key_code::code::base32_of;

fn parts_of_the_secrets(world: &World) -> Vec<String> {
    let key = key_of_the_vault_in(world.vault_file.to_str().unwrap());
    [
        String::from(PASSWORD),
        base64_of(&key),
        hex_of(&key),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        base32_of(SECRET),
        base64_of(SECRET),
        hex_of(SECRET),
    ]
    .iter()
    .flat_map(|secret| parts_of_8_characters(secret))
    .collect()
}

fn assert_holds_none(outputs: &[Output], parts: &[String], codes: &[String]) {
    for output in outputs {
        let written = format!("{}{}", text_of(&output.stdout), text_of(&output.stderr));
        for part in parts.iter().chain(codes) {
            assert!(!written.contains(part.as_str()), "{part} in {written}");
        }
    }
}

#[test]
fn the_output_of_enroll_open_and_forget_holds_no_secret_and_no_code() {
    let world = World::new();
    let first_code = code_of(SECRET, STEP_100);
    let wrong_code = code_of(SECRET, STEP_100 + 5);
    let right_code = code_of(SECRET, STEP_100 + 1);

    let outputs = [
        world.enroll_at(SECONDS_IN_THE_STEP_100),
        world.open_at(SECONDS_IN_THE_STEP_100 + 30, &wrong_code),
        world.open_at(SECONDS_IN_THE_STEP_100 + 30, &right_code),
        world.run(SECONDS_IN_THE_STEP_100 + 30, &["forget"]),
    ];

    let statuses: Vec<Option<i32>> = outputs.iter().map(|output| output.status.code()).collect();
    assert_eq!(statuses, [Some(0), Some(1), Some(0), Some(0)]);
    assert_holds_none(
        &outputs,
        &parts_of_the_secrets(&world),
        &[first_code, wrong_code, right_code],
    );
}

#[test]
fn the_output_of_commands_that_fail_holds_no_secret_and_no_code() {
    let world = World::new();
    let first_code = code_of(SECRET, STEP_100);
    let wrong_first_code = code_of(SECRET, STEP_100 + 2);
    let mut wrong_password = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&["not the password", &first_code]);
    let after_a_wrong_password = wrong_password.output().unwrap();
    let mut wrong_code = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[PASSWORD, &wrong_first_code]);
    let after_a_wrong_first_code = wrong_code.output().unwrap();
    world.write_an_enrollment(0, 0);
    world.make_hold_refuse();
    let right_code = code_of(SECRET, STEP_100);
    let after_hold_refused = world.open_at(SECONDS_IN_THE_STEP_100, &right_code);

    let outputs = [
        after_a_wrong_password,
        after_a_wrong_first_code,
        after_hold_refused,
    ];

    let statuses: Vec<Option<i32>> = outputs.iter().map(|output| output.status.code()).collect();
    assert_eq!(statuses, [Some(1), Some(1), Some(1)]);
    assert_holds_none(
        &outputs,
        &parts_of_the_secrets(&world),
        &[first_code, wrong_first_code, right_code],
    );
}
