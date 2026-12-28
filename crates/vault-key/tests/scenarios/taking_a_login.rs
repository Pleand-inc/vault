#![cfg(test)]

use crate::asking_that_goes_on::{answer_with_the_login_at, PAGE};
use crate::run_that_asks::ConnectedMac;
use crate::server_of_the_tests::StateOfAnApproval;
use serde::Deserialize;
use std::collections::BTreeMap;
use vault_key::login_of_a_device::{answer_to_a_page, AnswerWithALogin};

const LENGTH_OF_A_DAY_AND_ITS_SECONDS: usize = 19;
const QUESTION_BY_THE_EXTENSION: &str =
    include_str!("../../../../extension/test/fixtures/question-of-a-login.json");
const ANSWER_WITH_A_LOGIN: &str =
    include_str!("../../../../extension/test/fixtures/answer-with-a-login.json");
const ANSWER_WITHOUT_A_LOGIN: &str =
    include_str!("../../../../extension/test/fixtures/answer-without-a-login.json");

#[derive(Deserialize)]
#[serde(untagged)]
enum Field {
    Text(String),
    Number(u64),
}

type Fields = BTreeMap<String, Field>;

fn text_of(fields: &Fields, name: &str) -> String {
    match &fields[name] {
        Field::Text(text) => text.clone(),
        Field::Number(number) => panic!("{name} is {number}"),
    }
}

#[test]
fn a_question_holds_the_fields_of_the_question_that_the_extension_reads_and_no_other() {
    let by_the_extension: Fields = serde_json::from_str(QUESTION_BY_THE_EXTENSION).unwrap();
    let page = text_of(&by_the_extension, "page");
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(&page);
    mac.until_an_approval_of(&[&page]);

    let question: Fields = serde_json::from_slice(&mac.approvals()[0].plaintext()).unwrap();

    asking.withdrawn();
    assert!(question.keys().eq(by_the_extension.keys()));
    for name in ["kind", "page"] {
        assert_eq!(text_of(&question, name), text_of(&by_the_extension, name));
    }
    assert!(matches!(question["minutes"], Field::Number(15)));
    let lengths = [&question, &by_the_extension].map(|fields| text_of(fields, "nonce").len());
    assert_eq!(lengths, [22, 22]);
    let forms = [&question, &by_the_extension].map(|fields| {
        let asked_at = text_of(fields, "askedAt");
        assert!(asked_at.ends_with('Z'));
        let until_its_seconds: String = asked_at
            .chars()
            .take(LENGTH_OF_A_DAY_AND_ITS_SECONDS)
            .collect();
        until_its_seconds.replace(|sign: char| sign.is_ascii_digit(), "0")
    });
    assert_eq!(forms[0], forms[1]);
}

#[test]
fn the_login_of_the_answer_that_the_extension_writes_is_given() {
    let mac = ConnectedMac::new();
    let page = "https://shop.example";
    let asking = mac.presses_the_icon_on(page);

    mac.answer_at(&[page], ANSWER_WITH_A_LOGIN);

    assert_eq!(
        asking.ended().last_line.as_deref(),
        Some(r#"{"ok":true,"username":"main","password":"password of 본점"}"#)
    );
}

#[test]
fn the_answer_of_a_vault_without_the_login_that_the_extension_writes_is_read_as_such() {
    let answer = answer_to_a_page(ANSWER_WITHOUT_A_LOGIN.as_bytes(), PAGE);

    assert!(matches!(answer, Some(AnswerWithALogin::NoLogin)));
}

#[test]
fn a_login_whose_user_name_is_null_is_given_with_null() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);

    mac.answer_at(
        &[PAGE],
        r#"{"login":{"url":"https://shop.example.com","username":null,"password":"a password"}}"#,
    );

    assert_eq!(
        asking.ended().last_line.as_deref(),
        Some(r#"{"ok":true,"username":null,"password":"a password"}"#)
    );
}

#[test]
fn a_login_of_a_host_above_that_of_the_page_is_given() {
    let mac = ConnectedMac::new();
    let page = "https://www.shop.example.com";
    let asking = mac.presses_the_icon_on(page);

    mac.answer_at(
        &[page],
        &answer_with_the_login_at("https://shop.example.com/account"),
    );

    asking.ended().assert_it_gave_the_login();
}

#[test]
fn an_answer_with_a_login_of_another_site_ends_the_asking_and_the_next_press_asks_again() {
    let mac = ConnectedMac::new();
    for address in [
        "https://bank.example.com",
        "https://www.shop.example.com",
        "https://op.example.com",
        "https://shop.example.com:8443",
        "http://shop.example.com",
        "the shop",
    ] {
        let asking = mac.presses_the_icon_on(PAGE);

        mac.answer_at(&[PAGE], &answer_with_the_login_at(address));

        asking.ended().assert_it_ended_with("answer-not-opened");
        assert!(!mac.world.places().socket.exists(), "{address}");
    }
    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn an_answer_of_another_form_holds_no_login() {
    let with = |login: &str| format!(r#"{{"login":{{{login}}}}}"#);
    let url = r#""url":"https://shop.example.com""#;
    let username = r#""username":"main""#;
    let password = r#""password":"a password""#;
    let whole = with(&[url, username, password].join(","));
    assert!(answer_to_a_page(whole.as_bytes(), PAGE).is_some());

    for answer in [
        String::from(r#"{"keys":[]}"#),
        with(&[username, password].join(",")),
        with(&[url, password].join(",")),
        with(&[url, username].join(",")),
        with(&[r#""url":7"#, username, password].join(",")),
        with(&[url, r#""username":7"#, password].join(",")),
        with(&[url, username, r#""password":7"#].join(",")),
        with(&[url, username, r#""password":null"#].join(",")),
        with(&[url, username, r#""password":"""#].join(",")),
        with(&[url, username, password, r#""title":"the shop""#].join(",")),
        whole.replacen('{', r#"{"notGiven":"no-login","#, 1),
        String::from(r#"{"notGiven":"other"}"#),
        String::from(r#"{"notGiven":[]}"#),
        String::from("{}"),
        String::from("[]"),
        String::from("no JSON"),
    ] {
        assert!(
            answer_to_a_page(answer.as_bytes(), PAGE).is_none(),
            "{answer}"
        );
    }
}

#[test]
fn an_answer_of_another_form_ends_the_asking_and_leaves_no_login_held() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);

    mac.answer_at(&[PAGE], r#"{"notGiven":"other"}"#);

    asking.ended().assert_it_ended_with("answer-not-opened");
    assert!(!mac.world.places().socket.exists());
    assert_eq!(mac.server.count_of("DELETE"), 1);
}

#[test]
fn an_answer_that_the_server_took_from_elsewhere_ends_the_asking() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    mac.lock();
    let earlier = mac.approvals()[0].answered_with.clone().unwrap();

    for is_the_earlier_one in [true, false] {
        let earlier = earlier.clone();
        let asking = mac.presses_the_icon_on(PAGE);
        mac.until_an_approval_of(&[PAGE]);
        mac.server.with(move |kept| {
            let waiting = kept.waiting().unwrap();
            let mut answer = waiting.answer_that_holds(&answer_with_the_login_at(PAGE));
            *answer.last_mut().unwrap() ^= 1;
            waiting.state =
                StateOfAnApproval::Given(if is_the_earlier_one { earlier } else { answer });
        });

        asking.ended().assert_it_ended_with("answer-not-opened");
        assert!(mac.has_no_process_that_goes_on());
    }
}
