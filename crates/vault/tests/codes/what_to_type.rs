#![cfg(test)]

use crate::mac::Mac;
use crate::support::{assert_ended_with, assert_tells_to_type, text_of, SECONDS_IN_THE_STEP_100};
use std::fs;

#[test]
fn words_that_it_does_not_take_end_with_2_and_show_the_three_forms_of_vault_otp() {
    let mac = Mac::new();

    for words in [
        vec![],
        vec!["show"],
        vec!["hold"],
        vec!["open", "12345"],
        vec!["forget", "now"],
        vec!["adopt", "now"],
    ] {
        let output = mac.run(SECONDS_IN_THE_STEP_100, &words);

        assert_ended_with(2, &output);
        for form in [
            "vault otp enroll\n",
            "vault otp open <6자리 코드>\n",
            "vault otp forget\n",
        ] {
            assert_tells_to_type(&mac, &output.stderr, form);
        }
        assert!(!text_of(&output.stderr).contains("part "));
    }
}

#[test]
fn a_finished_enrollment_says_to_open_the_keys_with_vault_otp_open() {
    let mac = Mac::new();

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert_tells_to_type(
        &mac,
        &output.stdout,
        "dana 사용자는 vault otp open <6자리 코드> 로 키를 엽니다",
    );
}

#[test]
fn a_vault_file_that_is_not_there_names_vault_file_where_and_asks_for_no_path() {
    let mac = Mac::new();
    let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
    fs::remove_file(&mac.vault_file).unwrap();

    let output = enroll.output().unwrap();

    assert_ended_with(1, &output);
    assert_tells_to_type(&mac, &output.stderr, "vault file where");
    assert!(!text_of(&output.stderr).contains("그 한 줄만 적으세요"));
}
