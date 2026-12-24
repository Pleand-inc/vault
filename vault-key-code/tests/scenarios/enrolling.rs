#![cfg(test)]

use crate::support::{
    address_for, base64_of, code_of, dana, eve, id_of_the_vault_in, key_of_the_vault_in,
    modules_of_a_code_for, modules_of_the_first_drawing_in, step_at, text_of,
    write_the_entries_of_the_vault_in, World, ANOTHER_SECRET, FIXTURE_OF_ANOTHER_VAULT, PASSWORD,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs::{self, File};
use std::io::Seek;
use std::process::Stdio;
use vault_key::vault_file;
use vault_key_code::code::base32_of;

#[test]
fn the_right_password_and_a_right_first_code_keep_an_enrollment_that_opens_with_the_next_code() {
    let world = World::new();

    let enrolled = world.enroll_at(SECONDS_IN_THE_STEP_100);
    let opened = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_eq!(
        enrolled.status.code(),
        Some(0),
        "{}",
        text_of(&enrolled.stderr)
    );
    assert_eq!(
        modules_of_the_first_drawing_in(&world.terminal()),
        modules_of_a_code_for(&address_for("dana", SECRET))
    );
    assert!(world
        .terminal()
        .contains("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ"));
    let enrollment = world.enrollment();
    assert_eq!(enrollment.user, 501);
    assert_eq!(enrollment.vault_file, world.vault_file);
    assert_eq!(
        enrollment.vault_id,
        id_of_the_vault_in(world.vault_file.to_str().unwrap())
    );
    assert_eq!(opened.status.code(), Some(0), "{}", text_of(&opened.stderr));
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&key_of_the_vault_in(world.vault_file.to_str().unwrap()))
    );
}

#[test]
fn a_vault_whose_login_holds_a_passkey_is_enrolled_and_opens_with_a_code() {
    let world = World::new();
    write_the_entries_of_the_vault_in(
        world.vault_file.to_str().unwrap(),
        r#"[{"id":"1","title":"records","password":"secret","kind":"key","scheme":"bearer","url":"https://a.example/"},{"id":"2","title":"mail","password":"secret","passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"a.example","later":[1]}}]"#,
    );

    let entries = vault_file::read(&fs::read_to_string(&world.vault_file).unwrap())
        .and_then(|vault| vault.entries(&vault.key_from(PASSWORD)?))
        .unwrap();
    assert_eq!(entries.len(), 2);

    let enrolled = world.enroll_at(SECONDS_IN_THE_STEP_100);
    let opened = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    for output in [enrolled, opened] {
        assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    }
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&key_of_the_vault_in(world.vault_file.to_str().unwrap()))
    );
}

#[test]
fn a_wrong_password_ends_with_1_before_a_secret_is_shown() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&["not the password", &code_of(SECRET, STEP_100)]);

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("마스터 비밀번호가 맞지 않습니다"));
    assert!(!world.terminal().contains(&base32_of(SECRET)));
    assert!(!world.places().enrollment_folder.exists());
}

#[test]
fn a_wrong_first_code_ends_with_1_and_keeps_no_enrollment() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100 + 2)]);

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("첫 코드가 맞지 않습니다"));
    assert!(!world.enrollment_file_exists());
    assert!(!world.rule_file().exists());
}

#[test]
fn a_first_code_of_another_form_is_a_wrong_first_code() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    world.type_at_the_terminal(&[PASSWORD, &format!("{} ", code_of(SECRET, STEP_100))]);

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(!world.enrollment_file_exists());
}

fn standard_input_with_a_password(world: &World) -> File {
    let path = world.path_of("standard-input");
    fs::write(
        &path,
        format!("{PASSWORD}\n{}\n", code_of(SECRET, STEP_100)),
    )
    .unwrap();
    File::open(path).unwrap()
}

#[test]
fn without_a_terminal_it_ends_with_2_and_reads_nothing_from_its_standard_input() {
    let world = World::new();
    let mut standard_input = standard_input_with_a_password(&world);
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    fs::remove_file(world.path_of("terminal-input")).unwrap();

    let output = enroll
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(2));
    assert!(text_of(&output.stderr).contains("터미널이 없어"));
    assert_eq!(standard_input.stream_position().unwrap(), 0);
    assert!(!world.enrollment_file_exists());
}

#[test]
fn a_password_on_the_standard_input_is_not_read_while_the_terminal_gives_one() {
    let world = World::new();
    let wrong = world.path_of("standard-input");
    fs::write(&wrong, "not the password\n000000\n").unwrap();
    let mut standard_input = File::open(wrong).unwrap();

    let output = world
        .enroll_command(&dana(), SECONDS_IN_THE_STEP_100)
        .stdin(Stdio::from(standard_input.try_clone().unwrap()))
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(standard_input.stream_position().unwrap(), 0);
}

#[test]
fn enroll_without_one_vault_file_ends_with_2_shows_how_it_is_used_and_asks_for_no_password() {
    let world = World::new();
    world.type_at_the_terminal(&[PASSWORD]);

    for words in [vec!["enroll"], vec!["enroll", "a.json", "b.json"]] {
        let output = world.run(SECONDS_IN_THE_STEP_100, &words);

        assert_eq!(output.status.code(), Some(2), "{words:?}");
        assert!(text_of(&output.stderr).contains("enroll 뒤에는 금고 파일 하나만 적습니다"));
        assert!(text_of(&output.stderr).contains("sudo vault-key-code enroll <금고 파일>"));
    }
    assert!(!world.terminal_was_opened());
}

#[test]
fn an_enrollment_on_a_mac_that_was_enrolled_before_replaces_the_first_whole() {
    let world = World::new();
    let another_vault = world.path_of("another-vault.json");
    fs::copy(FIXTURE_OF_ANOTHER_VAULT, &another_vault).unwrap();
    assert_eq!(
        world.enroll_at(SECONDS_IN_THE_STEP_100).status.code(),
        Some(0)
    );
    let seconds = SECONDS_IN_THE_STEP_100 + 60;
    let mut second = world.command_as(&eve(), seconds);
    world.type_at_the_terminal(&[PASSWORD, &code_of(ANOTHER_SECRET, step_at(seconds))]);

    let output = second
        .arg("enroll")
        .arg(&another_vault)
        .env(
            "VAULT_KEY_CODE_SECRET",
            String::from_utf8_lossy(ANOTHER_SECRET).as_ref(),
        )
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let enrollment = world.enrollment();
    assert_eq!(enrollment.user, 502);
    assert_eq!(enrollment.vault_file, another_vault);
    assert_eq!(
        enrollment.vault_id,
        id_of_the_vault_in(FIXTURE_OF_ANOTHER_VAULT)
    );
    assert_eq!(
        *enrollment.vault_key,
        key_of_the_vault_in(FIXTURE_OF_ANOTHER_VAULT)
    );
    assert_eq!(*enrollment.secret, *ANOTHER_SECRET);
    assert_eq!(enrollment.wrong_codes, 0);
    let text = fs::read_to_string(world.places().enrollment_file).unwrap();
    assert!(!text.contains(&id_of_the_vault_in(world.vault_file.to_str().unwrap())));
    assert!(!text.contains(world.vault_file.to_str().unwrap()));
    let with_the_old_secret = world
        .command_as(&eve(), seconds + 30)
        .args(["open", &code_of(SECRET, step_at(seconds) + 1)])
        .output()
        .unwrap();
    assert_eq!(with_the_old_secret.status.code(), Some(1));
    assert_eq!(world.started(), Vec::<String>::new());
}
