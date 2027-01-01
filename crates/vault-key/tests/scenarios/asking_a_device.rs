#![cfg(test)]

use crate::asking_device::AskingDevice;
use crate::key_of_a_device::{handed, key_from_a_device, value_from_a_device};
use crate::run_that_asks::{ConnectedMac, AN_ADDRESS, LINE_OF_THE_SERVER};
use crate::server_of_the_tests::{Approval, Doing, Kept, Question};
use crate::support::{
    asked, entries_of, key_entry, key_entry_in, names_in, names_of, no_service, order_of, service,
    value_of, Recorded, Reply,
};
use std::fs;
use std::time::SystemTime;
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use vault_key::client;
use vault_key::protocol::{Act, Answer, Ask, Names};
use vault_key::question::NamedKey;
use vault_key::record::Refusal;

fn named(name: &str, environment: Option<&str>) -> NamedKey {
    NamedKey {
        name: name.to_owned(),
        environment: environment.map(str::to_owned),
    }
}

fn records() -> Names {
    names_in("production", &["records"])
}

fn stand_opens_the_keys(mac: &ConnectedMac) {
    let opening = Ask::OpenFor {
        act: Act::Stand,
        names: names_of(&["first"]),
        program: None,
    };
    assert_eq!(mac.world.ask(&opening), Answer::Opened);
}

fn questions_of(mac: &ConnectedMac) -> Vec<Question> {
    mac.server
        .with(|kept| kept.approvals.iter().map(Approval::question).collect())
}

fn is_away(_request: &Recorded) -> Doing {
    Doing::Instead(Reply::of(503, r#"{"reason":"a-service-is-away"}"#))
}

#[test]
fn a_question_names_each_key_of_the_run_in_its_order_while_no_key_is_open() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first", "second"]);

    mac.press_yes_at(&["first", "second"]);

    run.ended().succeeded();
    let questions = questions_of(&mac);
    assert_eq!(questions.len(), 1);
    assert_eq!(
        questions[0].keys,
        [named("first", None), named("second", None)]
    );
}

#[test]
fn a_question_names_no_key_that_is_open_and_a_run_of_open_keys_asks_nobody() {
    let mac = ConnectedMac::new();
    mac.world.start_agent(no_service());
    mac.world
        .take(vec![handed(key_from_a_device("first", AN_ADDRESS))]);

    mac.starts(&["first"]).ended().succeeded();
    assert_eq!(mac.server.requests(), Vec::<String>::new());
    let run = mac.starts(&["first", "second"]);
    mac.press_yes_at(&["second"]);
    let ended = run.ended();

    ended.succeeded();
    assert_eq!(mac.server.names_of_each_question(), [["second"]]);
    assert!(ended.lines[0].starts_with("second의 승인을 기다립니다."));
}

#[test]
fn an_asked_key_without_an_approval_and_a_key_that_is_not_among_the_open_ones_are_asked_for() {
    for a_code_opened_the_keys in [true, false] {
        let mac = ConnectedMac::new();
        if a_code_opened_the_keys {
            mac.world.start_holding(no_service());
            mac.world.set_minutes_after_the_start(16);
        } else {
            mac.world.start_agent(no_service());
            stand_opens_the_keys(&mac);
        }
        mac.world.write_vault(&entries_of(&[
            key_entry("first", AN_ADDRESS, "bearer"),
            key_entry("third", AN_ADDRESS, "bearer"),
            asked(&key_entry_in("production", "records", AN_ADDRESS)),
        ]));

        for names in [
            records(),
            names_of(&["third"]),
            names_in("staging", &["records"]),
        ] {
            mac.ask_and_withdraw(names);
        }

        let asked: Vec<_> = questions_of(&mac)
            .into_iter()
            .flat_map(|question| question.keys)
            .collect();
        assert_eq!(
            asked,
            [
                named("records", Some("production")),
                named("third", None),
                named("records", Some("staging"))
            ]
        );
    }
}

#[test]
fn a_run_asks_nobody_while_an_approval_at_the_mac_holds() {
    let mac = ConnectedMac::new();
    mac.server.does(is_away);
    mac.starts_the_asked_key().ended().succeeded();
    assert_eq!(mac.world.prompts().len(), 1);
    mac.server.does(|_request| Doing::AsAlways);
    let requests = mac.server.requests();

    mac.world.set_minutes_after_the_start(10);
    mac.starts_the_asked_key().ended().succeeded();

    assert_eq!(mac.server.requests(), requests);
}

#[test]
fn a_run_that_asks_a_device_makes_macos_ask_for_nothing_whether_or_not_the_mac_is_enrolled() {
    for is_enrolled in [true, false] {
        let mac = ConnectedMac::new();
        if !is_enrolled {
            fs::remove_file(mac.world.places().presence_file).unwrap();
        }
        let run = mac.starts(&["first"]);

        mac.until_an_approval_of(&["first"]);
        assert!(!run.started.exists());
        mac.press_yes();

        run.ended().succeeded();
        assert_eq!(mac.world.prompts(), Vec::<String>::new());
    }
}

const NOT_GIVEN: &str = r#"{"notGiven":[{"name":"first","environment":null,"reason":"no-key"}]}"#;

#[test]
fn no_end_of_an_approval_without_a_key_makes_macos_ask_or_starts_the_command() {
    let mac = ConnectedMac::new();

    let refused = mac.starts(&["first"]);
    mac.press_no_at(&["first"]);
    refused
        .ended()
        .failed_with("키를 열지 못했습니다. 승인이 거절됐습니다.");
    mac.server.with(Kept::forget_the_refusal);

    let not_answered = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    mac.world.set_minutes_after_the_start(10);
    not_answered.ended().failed_with(
        "키를 열지 못했습니다. 10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요.",
    );

    let not_given = mac.starts(&["first"]);
    mac.answer_at(&["first"], NOT_GIVEN);
    not_given.ended().failed_with(
        "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: first. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.",
    );

    let not_opened = mac.starts(&["first"]);
    mac.answer_at(&["first"], "no JSON");
    not_opened.ended().failed_with(
        "키를 열지 못했습니다. 받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요.",
    );

    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert!(matches!(
        client::state(&mac.world.places().socket),
        Ok(client::State::Closed)
    ));
    let refusals: Vec<_> = mac
        .world
        .first_lines()
        .into_iter()
        .map(|line| line.refused)
        .collect();
    assert_eq!(
        refusals,
        [
            Refusal::DeviceRefused,
            Refusal::DeviceDidNotAnswer,
            Refusal::DeviceCannotGive,
            Refusal::AnswerNotOpened
        ]
        .map(Some)
    );
}

#[test]
fn a_run_that_would_be_refused_at_the_mac_asks_no_device() {
    let settings_and_names: [(&str, &[&str], &[&str], Refusal); 3] = [
        (
            r#"{"keyMinutes":0}"#,
            &["first"],
            &["keyMinutes", "1 에서 1440"],
            Refusal::MinutesOutOfRange,
        ),
        (
            r#"{"askedMinutes":481}"#,
            &["first"],
            &["askedMinutes", "1 에서 480"],
            Refusal::MinutesOutOfRange,
        ),
        (
            "{}",
            &["first", "first"],
            &["first", "두 번"],
            Refusal::NamedTwice,
        ),
    ];
    for (settings, names, words, refusal) in settings_and_names {
        let mac = ConnectedMac::new();
        mac.world.write_the_settings(settings);

        let ended = mac.starts(names).ended();

        assert_is_refused_at_the_mac(&mac, &ended.status.unwrap_err(), words);
        assert!(!ended.started.exists());
        assert_eq!(mac.world.first_lines()[0].refused, Some(refusal));
    }
}

fn assert_is_refused_at_the_mac(mac: &ConnectedMac, message: &str, words: &[&str]) {
    for word in words {
        assert!(message.contains(word), "{word}: {message}");
    }
    assert_eq!(mac.server.requests(), Vec::<String>::new());
    assert_eq!(mac.world.prompts().len(), 0);
}

#[test]
fn a_run_starts_with_an_open_key_of_a_process_of_another_file_and_leaves_that_process() {
    let mac = ConnectedMac::new();
    let mut process = mac.world.a_file_named_vault_key_holds_the_keys();
    let open_first = Ask::Open {
        name: String::from("first"),
    };
    assert_eq!(mac.world.ask(&open_first), Answer::Opened);
    assert_eq!(mac.world.prompts().len(), 1);

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(mac.server.count_of("POST"), 0);
    assert_eq!(mac.world.prompts().len(), 1);
    assert!(process.goes_on());
    process.ends_at_a_lock();
}

#[test]
fn a_run_without_a_record_file_to_write_asks_no_device_and_names_the_file() {
    let mac = ConnectedMac::new();
    let record_file = mac.world.places().record_file;
    fs::create_dir(&record_file).unwrap();

    let ended = mac.starts(&["first"]).ended();

    assert!(!ended.started.exists());
    assert_is_refused_at_the_mac(
        &mac,
        &ended.status.unwrap_err(),
        &[&record_file.display().to_string()],
    );
}

#[test]
fn a_run_of_open_keys_that_do_not_fit_together_asks_no_device() {
    for (open, names, words, refusal) in [
        (
            [
                key_entry("first", AN_ADDRESS, "bearer"),
                key_entry("other", "https://localhost:2/", "bearer"),
            ],
            ["first", "other", "third"],
            "주소",
            Refusal::KeysDiffer,
        ),
        (
            [
                key_entry("first", AN_ADDRESS, "bearer"),
                key_entry("first", AN_ADDRESS, "bearer").replace(&value_of("first"), "another"),
            ],
            ["first", "second", "third"],
            "first",
            Refusal::TwoKeys,
        ),
    ] {
        let mac = ConnectedMac::new();
        mac.world.write_vault(&entries_of(&open));
        mac.world.start_holding(no_service());

        let ended = mac.starts(&names).ended();

        assert!(!ended.started.exists());
        assert_is_refused_at_the_mac(&mac, &ended.status.unwrap_err(), &[words]);
        assert_eq!(mac.world.first_lines()[0].refused, Some(refusal));
    }
}

#[test]
fn a_question_opens_outside_vault_key_and_neither_changed_nor_for_another_asking_device() {
    let mac = ConnectedMac::new();
    mac.ask_and_withdraw(names_of(&["first"]));
    let approval = mac.server.with(|kept| kept.approvals[0].clone());

    assert_eq!(approval.question().keys, [named("first", None)]);
    let Approval {
        question, asked_by, ..
    } = approval;
    for place in 1..question.len() {
        let mut changed = question.clone();
        changed[place] ^= 1;
        assert_eq!(asked_by.opened(&changed), None, "{place}");
    }
    let another = AskingDevice {
        device: String::from("00000000-0000-4000-8000-000000000000"),
        ..asked_by
    };
    assert_eq!(another.opened(&question), None);
}

const SECONDS_IN_A_TIME: usize = "2027-01-15T08:00:00".len();

fn to_the_second(moment: SystemTime) -> String {
    let mut text = OffsetDateTime::from(moment).format(&Rfc3339).unwrap();
    text.truncate(SECONDS_IN_A_TIME);
    text
}

#[test]
fn a_question_holds_the_time_the_program_the_minutes_and_the_keys() {
    let mac = ConnectedMac::new();
    let started_at = to_the_second(mac.world.now());
    for settings in ["{}", r#"{"keyMinutes":60,"askedMinutes":5}"#] {
        mac.world.write_the_settings(settings);
        let mut order = order_of(records(), "");
        order.command = ["/usr/bin/curl", "--fail", "https://localhost:1/"]
            .map(String::from)
            .to_vec();
        let run = mac.starts_the_order(order, mac.file_of_a_command());
        mac.until_an_approval_of(&["records"]);
        run.cut();
    }
    let ended_at = to_the_second(mac.world.now());

    let questions = questions_of(&mac);
    for (question, minutes) in questions.iter().zip([(480, 15), (60, 5)]) {
        let mut asked_at = question.asked_at.clone();
        asked_at.truncate(SECONDS_IN_A_TIME);
        assert!((&started_at..=&ended_at).contains(&&asked_at));
        assert!(question.asked_at.ends_with('Z'));
        assert_eq!(question.program, "curl");
        assert_eq!((question.key_minutes, question.asked_minutes), minutes);
        assert!(question.takes_opens_for);
        assert_eq!(question.keys, [named("records", Some("production"))]);
        assert_eq!(question.nonce.len(), 22);
    }
    assert_ne!(questions[0].nonce, questions[1].nonce);
    let vectors: Vec<_> = mac.server.with(|kept| {
        kept.approvals
            .iter()
            .map(|approval| approval.question[1..13].to_vec())
            .collect()
    });
    assert_ne!(vectors[0], vectors[1]);
}

fn message_of_too_many_keys() -> &'static str {
    "키를 열지 못했습니다. 한 번에 청할 수 있는 키보다 많습니다. 키를 나누어 실행하세요."
}

#[test]
fn a_run_of_60_long_names_ends_and_sends_nothing() {
    let mac = ConnectedMac::new();
    let names: Vec<String> = (0..60).map(|number| format!("{number:a>100}")).collect();
    let names: Vec<&str> = names.iter().map(String::as_str).collect();

    let ended = mac.starts(&names).ended();

    ended.failed_with(message_of_too_many_keys());
    assert!(mac.was_asked_for_no_approval());
    assert_eq!(mac.server.looks_for_permissions(), 1);
}

#[test]
fn a_question_of_4096_bytes_is_sent_and_one_of_4097_is_not() {
    let mac = ConnectedMac::new();
    mac.ask_and_withdraw(names_of(&["a"]));
    let bytes_around_the_name = mac.server.with(|kept| kept.approvals[0].question.len()) - 1;
    let requests = mac.server.requests_about_approvals();

    let longest = "a".repeat(4096 - bytes_around_the_name);
    let too_long = format!("{longest}a");
    mac.starts(&[&too_long])
        .ended()
        .failed_with(message_of_too_many_keys());
    assert_eq!(mac.server.requests_about_approvals(), requests);
    mac.ask_and_withdraw(names_of(&[&longest]));

    let bytes = mac.server.with(|kept| kept.approvals[1].question.len());
    assert_eq!(bytes, 4096);
}

#[test]
fn a_given_approval_serves_the_command_with_the_value_of_the_device() {
    let service = service(|_request| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    let run = mac.starts_a_script(
        names_of(&["first"]),
        r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#,
    );

    mac.press_yes_at(&["first"]);

    run.ended().succeeded();
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_from_a_device("first"))
    );
}

#[test]
fn a_run_that_cannot_reach_its_server_asks_at_the_mac_and_stays_connected() {
    let mac = ConnectedMac::new();
    mac.server.does(|_request| Doing::NotReached);

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_THE_SERVER]);
    let prompts = mac.world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first"));
    assert!(mac.is_connected());
}
