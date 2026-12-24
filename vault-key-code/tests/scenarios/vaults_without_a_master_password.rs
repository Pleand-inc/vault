#![cfg(test)]

use crate::support::{
    base64_of, code_of, dana, key_of_the_vault_in, parts_of_8_characters, text_of, World, PASSWORD,
    RECOVERY_KEY_OF_ANOTHER_VAULT, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use crate::vault_on_disk::{
    add_a_passkey_to, take_the_master_password_out_of,
    RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE as RECOVERY_KEY,
};
use std::fs::{self, File};
use std::io::Seek;
use std::process::{Output, Stdio};
use vault_key::escapes::hex_of;
use vault_key_code::code::base32_of;

const PROMPT_FOR_THE_RECOVERY_KEY: &str = "복구 키: ";

fn enroll_typing(world: &World, typed: &str) -> Output {
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[typed, &code_of(SECRET, STEP_100)]);
    enroll.output().unwrap()
}

fn open_with_the_next_code(world: &World) -> Output {
    world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1))
}

fn assert_hold_got_the_key_of_the_vault(world: &World, opened: &Output) {
    assert_eq!(opened.status.code(), Some(0), "{}", text_of(&opened.stderr));
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&key_of_the_vault_in(world.vault_file.to_str().unwrap()))
    );
}

#[test]
fn the_recovery_key_enrolls_after_its_own_prompt_and_the_next_code_opens() {
    let world = World::without_a_master_password();

    let enrolled = enroll_typing(&world, &RECOVERY_KEY.to_lowercase().replace('-', " "));
    let opened = open_with_the_next_code(&world);

    assert_eq!(
        enrolled.status.code(),
        Some(0),
        "{}",
        text_of(&enrolled.stderr)
    );
    assert!(world.terminal().contains(PROMPT_FOR_THE_RECOVERY_KEY));
    assert!(!world.terminal().contains("마스터 비밀번호: "));
    assert_hold_got_the_key_of_the_vault(&world, &opened);
}

#[test]
fn a_wrong_recovery_key_ends_with_1_before_a_secret_is_shown_and_changes_no_enrollment() {
    let wrong = [
        (RECOVERY_KEY_OF_ANOTHER_VAULT, "복구 키가 맞지 않습니다"),
        (PASSWORD, "복구 키 형식이 올바르지 않습니다"),
    ];
    for (typed, message) in wrong {
        let world = World::without_a_master_password();

        let output = enroll_typing(&world, typed);

        assert_eq!(output.status.code(), Some(1));
        assert!(text_of(&output.stderr).contains(message));
        assert!(!world.terminal().contains(&base32_of(SECRET)));
        assert!(!world.places().enrollment_folder.exists());

        world.write_an_enrollment(0, 0);
        let before = fs::read(world.places().enrollment_file).unwrap();
        assert_eq!(enroll_typing(&world, typed).status.code(), Some(1));
        assert_eq!(
            fs::read(world.places().enrollment_file).unwrap(),
            before,
            "{message}"
        );
    }
}

#[test]
fn a_recovery_key_on_the_standard_input_is_not_read_while_the_terminal_gives_one() {
    let world = World::without_a_master_password();
    let wrong = world.path_of("standard-input");
    fs::write(&wrong, format!("{RECOVERY_KEY_OF_ANOTHER_VAULT}\n000000\n")).unwrap();
    let mut standard_input = File::open(wrong).unwrap();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[RECOVERY_KEY, &code_of(SECRET, STEP_100)]);

    let output = enroll
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(standard_input.stream_position().unwrap(), 0);
}

#[test]
fn the_output_of_an_enrollment_with_a_recovery_key_holds_no_secret() {
    let world = World::without_a_master_password();
    let key = key_of_the_vault_in(world.vault_file.to_str().unwrap());
    let parts: Vec<String> = [
        String::from(RECOVERY_KEY),
        RECOVERY_KEY.replace('-', ""),
        String::from(RECOVERY_KEY_OF_ANOTHER_VAULT),
        RECOVERY_KEY_OF_ANOTHER_VAULT.replace('-', ""),
        base64_of(&key),
        hex_of(&key),
        base32_of(SECRET),
        base64_of(SECRET),
        hex_of(SECRET),
    ]
    .iter()
    .flat_map(|secret| parts_of_8_characters(secret))
    .collect();

    let outputs = [
        enroll_typing(&world, RECOVERY_KEY_OF_ANOTHER_VAULT),
        enroll_typing(&world, RECOVERY_KEY),
    ];

    let statuses: Vec<Option<i32>> = outputs.iter().map(|output| output.status.code()).collect();
    assert_eq!(statuses, [Some(1), Some(0)]);
    for output in &outputs {
        let written = format!("{}{}", text_of(&output.stdout), text_of(&output.stderr));
        for part in &parts {
            assert!(!written.contains(part.as_str()), "{part} in {written}");
        }
    }
}

#[test]
fn a_code_opens_the_keys_after_a_passkey_was_added_and_after_the_master_password_was_taken_out() {
    let world = World::new();
    let key = base64_of(&key_of_the_vault_in(world.vault_file.to_str().unwrap()));
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );

    add_a_passkey_to(&world.vault_file);
    let with_a_passkey = open_with_the_next_code(&world);
    let given_with_a_passkey = world.key_given_to_hold();
    fs::remove_file(world.path_of("key-given-to-hold")).unwrap();
    take_the_master_password_out_of(&world.vault_file);
    let without_a_password =
        world.open_at(SECONDS_IN_THE_STEP_100 + 60, &code_of(SECRET, STEP_100 + 2));

    assert_eq!(with_a_passkey.status.code(), Some(0));
    assert_eq!(given_with_a_passkey, key);
    assert_eq!(
        without_a_password.status.code(),
        Some(0),
        "{}",
        text_of(&without_a_password.stderr)
    );
    assert_eq!(world.key_given_to_hold(), key);
}
