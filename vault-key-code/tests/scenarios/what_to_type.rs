#![cfg(test)]

use crate::support::{assert_tells_to_type, dana, text_of, World, SECONDS_IN_THE_STEP_100};
use std::fs;

#[test]
fn words_that_it_does_not_take_show_the_three_forms_of_vault_otp() {
    let world = World::new();

    for words in [
        vec![],
        vec!["show"],
        vec!["open", "12345"],
        vec!["forget", "now"],
    ] {
        let output = world.run(SECONDS_IN_THE_STEP_100, &words);

        for form in [
            "vault otp enroll\n",
            "vault otp open <6자리 코드>\n",
            "vault otp forget\n",
        ] {
            assert_tells_to_type(&world, &output.stderr, form);
        }
        assert!(!text_of(&output.stderr).contains("vault-key-code enroll"));
    }
}

#[test]
fn a_finished_enrollment_says_to_open_the_keys_with_vault_otp_open() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_tells_to_type(
        &world,
        &output.stdout,
        "dana 사용자는 vault otp open <6자리 코드> 로 키를 엽니다",
    );
}

#[test]
fn a_vault_file_that_is_not_there_names_vault_where_and_asks_for_no_path() {
    let world = World::new();
    let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
    fs::remove_file(&world.vault_file).unwrap();

    let output = enroll.output().unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert_tells_to_type(&world, &output.stderr, "vault file where");
    assert!(!text_of(&output.stderr).contains("그 한 줄만 적으세요"));
}
