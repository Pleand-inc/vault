#![cfg(test)]

use crate::mac::Mac;
use crate::support::{assert_ended_with, text_of, SECONDS_IN_THE_STEP_100};
use std::fs;

#[test]
fn open_with_a_word_of_another_form_ends_with_2_before_it_reads_the_enrollment() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let that_can_be_read = fs::read_to_string(mac.enrollment_file()).unwrap();

    for enrollment in [that_can_be_read.as_str(), "no JSON"] {
        fs::write(mac.enrollment_file(), enrollment).unwrap();
        for words in [
            vec!["open", "12345"],
            vec!["open", "1234567"],
            vec!["open", "12345a"],
            vec!["open"],
            vec!["open", "123456", "123456"],
        ] {
            let output = mac.run(SECONDS_IN_THE_STEP_100, &words);

            assert_ended_with(2, &output);
            let message = text_of(&output.stderr);
            assert!(message.contains("vault otp open <6자리 코드>"), "{message}");
            assert!(!message.contains("등록 파일"), "{message}");
        }
        assert_eq!(
            fs::read_to_string(mac.enrollment_file()).unwrap(),
            enrollment
        );
    }
}
