#![cfg(test)]

use crate::key_of_a_device::{
    handed, handed_for, key_from_a_device, run_without_a_person, value_from_a_device,
};
use crate::run_that_asks::ConnectedMac;
use crate::server_of_the_tests::{answer_from_a_vault, Doing, StateOfAnApproval};
use crate::support::{
    granted_on, names_in, names_of, no_service, sender_to, service, value_of, when, Recorded, Reply,
};
use std::sync::mpsc;
use std::time::{Duration, Instant};
use vault_key::keys_of_a_device::KeyOfADevice;

const MESSAGE_OF_AN_ANSWER_THAT_DOES_NOT_OPEN: &str =
    "키를 열지 못했습니다. 받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요.";

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "")
}

fn bearer(value: &str) -> String {
    format!("Bearer {value}")
}

#[test]
fn an_open_key_and_one_of_an_approval_serve_one_run() {
    let (answers, statuses) = mpsc::channel();
    answers.send(429).unwrap();
    let service = service(move |_request| Reply::of(statuses.try_recv().unwrap_or(200), ""));
    let mac = ConnectedMac::for_the(&service);
    mac.world.start_agent_for(&service);
    mac.world.take(vec![handed(key_from_a_device(
        "first",
        &mac.address_of_the_keys,
    ))]);
    let run = mac.starts_a_script(
        names_of(&["first", "second"]),
        r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#,
    );

    mac.press_yes_at(&["second"]);

    run.ended().succeeded();
    for name in ["first", "second"] {
        assert_eq!(
            service.received().header("authorization"),
            bearer(&value_from_a_device(name))
        );
    }
}

#[test]
fn a_process_that_holds_the_keys_takes_those_of_an_approval_and_serves_its_run_on() {
    let service = service(ok);
    let mac = ConnectedMac::for_the(&service);
    mac.world.start_holding(sender_to(&service));
    let going = granted_on(
        mac.world.connect(),
        &run_without_a_person(&names_of(&["first"])),
    )
    .unwrap();

    mac.is_given(&["third"]);

    assert_eq!(going.sends_after_bearer("/v1/models").unwrap().status, 200);
    assert_eq!(
        service.received().header("authorization"),
        bearer(&value_of("first"))
    );
}

#[test]
fn a_key_that_closed_while_the_run_waited_is_asked_for_before_the_command_starts() {
    for a_lock_closes_it in [true, false] {
        let mac = ConnectedMac::new();
        mac.world.start_agent(no_service());
        mac.world.take(vec![handed_for(
            5,
            key_from_a_device("first", &mac.address_of_the_keys),
        )]);
        let run = mac.starts(&["first", "second"]);
        mac.until_an_approval_of(&["second"]);
        if a_lock_closes_it {
            mac.lock();
        } else {
            mac.world.set_minutes_after_the_start(6);
        }

        mac.press_yes();
        mac.until_an_approval_of(&["first"]);
        assert!(!run.started.exists());
        mac.press_yes();

        run.ended().succeeded();
        assert_eq!(mac.server.names_of_each_question(), [["second"], ["first"]]);
    }
}

#[test]
fn a_run_takes_neither_an_earlier_answer_nor_a_changed_one_and_the_next_run_asks_anew() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.lock();
    for is_of_an_earlier_approval in [true, false] {
        let run = mac.starts(&["first"]);
        mac.until_an_approval_of(&["first"]);
        let vault = mac.vault_of_the_device();
        mac.server.with(move |kept| {
            let earlier = kept.approvals[0].clone();
            let waiting = kept.waiting().unwrap();
            let keys = answer_from_a_vault(&waiting.question(), &vault);
            let mut answer = waiting.answer_that_holds(&keys);
            if is_of_an_earlier_approval {
                answer = earlier.answer_that_holds(&keys);
            } else {
                answer[100] ^= 1;
            }
            waiting.state = StateOfAnApproval::Given(answer);
        });

        run.ended()
            .failed_with(MESSAGE_OF_AN_ANSWER_THAT_DOES_NOT_OPEN);
        mac.ask_and_withdraw(names_of(&["first"]));
    }
}

fn text_of_the(keys: &[&KeyOfADevice]) -> String {
    format!(r#"{{"keys":{}}}"#, serde_json::to_string(keys).unwrap())
}

fn not_given(keys: &[(&str, &str)]) -> String {
    let keys: Vec<String> = keys
        .iter()
        .map(|(name, reason)| {
            format!(r#"{{"name":"{name}","environment":null,"reason":"{reason}"}}"#)
        })
        .collect();
    format!(r#"{{"notGiven":[{}]}}"#, keys.join(","))
}

#[test]
fn a_run_takes_only_the_keys_of_its_question_or_reasons_for_them() {
    let mac = ConnectedMac::new();
    let address = &mac.address_of_the_keys;
    let first = &key_from_a_device("first", address);
    let second = &key_from_a_device("second", address);
    let of_staging = &KeyOfADevice {
        environment: Some(String::from("staging")),
        ..key_from_a_device("first", address)
    };
    let in_the_clear = &key_from_a_device("first", "http://localhost:1/");
    let answers = [
        text_of_the(&[first, second]),
        text_of_the(&[second]),
        text_of_the(&[first, first]),
        text_of_the(&[of_staging]),
        text_of_the(&[]),
        text_of_the(&[in_the_clear]),
        not_given(&[("second", "no-key")]),
        not_given(&[("first", "no-key"), ("first", "no-key")]),
        not_given(&[("first", "other")]),
        not_given(&[]),
    ];
    for answer in answers {
        let run = mac.starts(&["first"]);
        mac.answer_at(&["first"], &answer);

        run.ended()
            .failed_with(MESSAGE_OF_AN_ANSWER_THAT_DOES_NOT_OPEN);
    }
    let run = mac.starts(&["first", "second"]);
    mac.answer_at(&["first", "second"], &text_of_the(&[first]));

    run.ended()
        .failed_with(MESSAGE_OF_AN_ANSWER_THAT_DOES_NOT_OPEN);
    mac.ask_and_withdraw(names_of(&["first", "second"]));
    let last = mac.server.names_of_each_question().pop().unwrap();
    assert_eq!(last, ["first", "second"]);
}

#[test]
fn a_run_takes_no_key_with_a_time_that_no_answer_gives() {
    let mac = ConnectedMac::new();
    for opens_for in [
        r#"{"minutes":0}"#,
        r#"{"minutes":5256001}"#,
        r#"{"minutes":1.5}"#,
        r#"{"minutes":"480"}"#,
        r#"{"each":"day"}"#,
        "{}",
        "null",
        "480",
    ] {
        let run = mac.starts(&["first"]);
        mac.press_yes_that_opens_for(&[("first", opens_for)]);

        run.ended()
            .failed_with(MESSAGE_OF_AN_ANSWER_THAT_DOES_NOT_OPEN);
    }
    mac.ask_and_withdraw(names_of(&["first"]));
}

#[test]
fn a_run_passes_over_a_field_of_a_key_that_it_does_not_know() {
    let mac = ConnectedMac::new();
    let answer = text_of_the(&[&key_from_a_device("first", &mac.address_of_the_keys)]);
    let with_a_note = answer.replace(r#"{"name""#, r#"{"note":"of a later version","name""#);
    assert_ne!(with_a_note, answer);
    let run = mac.starts(&["first"]);

    mac.answer_at(&["first"], &with_a_note);

    run.ended().succeeded();
}

#[test]
fn a_run_names_the_keys_that_the_device_could_not_give_and_the_next_run_may_ask_at_once() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first", "absent"]);
    mac.press_yes_at(&["first", "absent"]);
    run.ended().failed_with("키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.");

    mac.ask_and_withdraw(names_of(&["first", "second"]));

    let last = mac.server.names_of_each_question().pop().unwrap();
    assert_eq!(last, ["first", "second"]);
}

fn twice(name: &str, environment: Option<&str>) -> [KeyOfADevice; 2] {
    [(); 2].map(|()| KeyOfADevice {
        environment: environment.map(str::to_owned),
        ..key_from_a_device(name, "https://localhost:1/")
    })
}

#[test]
fn a_run_names_each_reason_with_its_keys_and_their_environment() {
    let mac = ConnectedMac::new();
    let of_staging = twice("second", Some("staging"))
        .into_iter()
        .chain(twice("store", Some("staging")))
        .collect();
    for (names, waiting, vault, message) in [
        (
            names_of(&["second", "absent"]),
            ["second", "absent"],
            Vec::from(twice("second", None)),
            "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 답한 기기의 금고에 여러 개 있는 키입니다: second. 하나만 남기세요. 그 뒤에 다시 실행하세요.",
        ),
        (
            names_in("staging", &["second", "store"]),
            ["second", "store"],
            of_staging,
            "키를 열지 못했습니다. 답한 기기의 금고에 여러 개 있는 키입니다: second (staging), store (staging). 하나만 남기세요. 그 뒤에 다시 실행하세요.",
        ),
    ] {
        let run = mac.starts_a_run_of(names);
        mac.until_an_approval_of(&waiting);
        mac.press_yes_with(vault);

        run.ended().failed_with(message);
    }
}

#[test]
fn a_run_removes_its_approval_once_whatever_the_answer_held() {
    let mac = ConnectedMac::new();
    let key = text_of_the(&[&key_from_a_device("first", &mac.address_of_the_keys)]);
    for (count, (answer, is_a_key)) in [
        (not_given(&[("first", "no-key")]), false),
        (String::from("{}"), false),
        (key, true),
    ]
    .into_iter()
    .enumerate()
    {
        let run = mac.starts(&["first"]);
        mac.answer_at(&["first"], &answer);
        assert_eq!(run.ended().status.is_ok(), is_a_key);

        let removals = mac.server.with(|kept| kept.lines("DELETE"));
        assert_eq!(removals.len(), count + 1);
        assert!(removals[count].ends_with(&mac.approvals()[count].id));
    }
}

#[test]
fn nothing_that_happens_at_the_removal_keeps_the_command_from_its_start() {
    let removals: [fn() -> Doing; 3] = [
        || Doing::Held,
        || Doing::Instead(Reply::of(503, "")),
        || {
            Doing::Instead(Reply::of(
                401,
                r#"{"reason":"not-recognized","time":1800000000}"#,
            ))
        },
    ];
    for does in removals {
        let mac = ConnectedMac::new();
        let (tells, answered_at) = mpsc::channel();
        mac.server.does(move |request| {
            if request.method == "DELETE" {
                tells.send(Instant::now()).unwrap();
                does()
            } else {
                Doing::AsAlways
            }
        });
        let run = mac.starts(&["first"]);
        let started = run.started.clone();
        mac.press_yes_at(&["first"]);
        let answered_at = answered_at.recv().unwrap();
        when(|| started.exists());

        assert!(answered_at.elapsed() < Duration::from_secs(7));
        run.ended().succeeded();
        assert!(mac.is_connected());
    }
}
