#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, text_of, PASSWORD, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100,
};
use std::collections::BTreeMap;

const OTHER_VALUES: [(&str, &str); 6] = [
    ("PrimaryGroupID", "4294967294"),
    ("UserShell", "/usr/bin/false"),
    ("NFSHomeDirectory", "/var/empty"),
    ("RealName", "vault"),
    ("IsHidden", "1"),
    ("Password", "*"),
];
const NOT_KEPT: &str = "다른 사용자도 쓰거나, 그 번호가 450부터 499 사이가 아닙니다";

pub fn assert_has_the_account_with_the_number(number: &str, mac: &Mac) {
    let whole: BTreeMap<String, String> = OTHER_VALUES
        .into_iter()
        .chain([("UniqueID", number)])
        .map(|(key, value)| (key.to_owned(), value.to_owned()))
        .collect();
    assert_eq!(mac.account(), Some(whole));
}

#[test]
fn the_first_enrollment_makes_the_account_with_the_highest_free_number() {
    let mac = Mac::new();
    mac.add_a_user("dana", &[("UniqueID", "501")]);
    mac.add_a_user("_one", &[("UniqueID", "499")]);
    mac.add_a_user("_two", &[("UniqueID", "497")]);
    mac.add_a_user("nobody", &[("UniqueID", "-2")]);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert_has_the_account_with_the_number("498", &mac);
}

#[test]
fn an_account_keeps_its_own_number_and_gets_each_other_value() {
    for number in ["450", "470", "499"] {
        let mac = Mac::new();
        mac.add_a_user(
            "_vaultotp",
            &[("UniqueID", number), ("PrimaryGroupID", "20")],
        );

        let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

        assert_ended_with(0, &output);
        assert_has_the_account_with_the_number(number, &mac);
        assert_eq!(
            mac.number_that_was_given(&mac.enrollment_file()),
            Some(number.parse().unwrap())
        );
    }
}

#[test]
fn an_account_that_was_made_in_part_gets_a_number_and_the_rest() {
    let mac = Mac::new();
    mac.add_a_user("_one", &[("UniqueID", "499")]);
    mac.add_a_user("_vaultotp", &[("PrimaryGroupID", "4294967294")]);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert_has_the_account_with_the_number("498", &mac);
}

#[test]
fn an_account_with_the_number_of_another_user_or_outside_the_range_ends_the_enrollment() {
    for (number, other_user) in [
        ("470", Some("_another")),
        ("501", Some("dana")),
        ("0", Some("root")),
        ("449", None),
        ("500", None),
    ] {
        let mac = Mac::new();
        mac.add_a_user("_vaultotp", &[("UniqueID", number)]);
        if let Some(other_user) = other_user {
            mac.add_a_user(other_user, &[("UniqueID", number)]);
        }

        let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

        assert_refused_with(NOT_KEPT, &output);
        for named in ["_vaultotp", number, "vault otp forget"] {
            assert!(text_of(&output.stderr).contains(named), "{named}");
        }
        assert_eq!(
            mac.account(),
            Some(BTreeMap::from([(
                String::from("UniqueID"),
                number.to_owned()
            )]))
        );
        assert!(mac.has_neither_an_enrollment_nor_a_rule());
    }
}

#[test]
fn an_enrollment_that_ends_before_the_first_code_is_right_makes_no_account() {
    let right_code = code_of(SECRET, STEP_100);
    let wrong_code = code_of(SECRET, STEP_100 + 5);

    for lines in [["not the password", &right_code], [PASSWORD, &wrong_code]] {
        let mac = Mac::new();

        let output = mac.enroll_typing(SECONDS_IN_THE_STEP_100, &lines);

        assert_ended_with(1, &output);
        assert_eq!(mac.account(), None);
    }
}

#[test]
fn an_account_that_cannot_be_made_ends_the_enrollment_before_anything_is_written() {
    let of_a_refusal = Mac::new();
    of_a_refusal.dscl_refuses("-create");
    let without_a_free_number = Mac::new();
    for number in 450..=499 {
        without_a_free_number.add_a_user(
            &format!("_user{number}"),
            &[("UniqueID", &number.to_string())],
        );
    }

    for mac in [of_a_refusal, without_a_free_number] {
        let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

        assert_refused_with("코드를 확인할 계정을 만들지 못했습니다", &output);
        assert!(mac.has_neither_an_enrollment_nor_a_rule());
    }
}
