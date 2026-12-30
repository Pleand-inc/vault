#![cfg(test)]

use crate::device_that_answers::AN_ADDRESS;
use crate::mac_that_follows::{keys_of_two_owners, MacThatFollows, OfAnOwner};
use crate::support::with_fields;
use time::macros::datetime;
use time::OffsetDateTime;
use vault_key::client::State;
use vault_key::protocol::{Answer, Window};
use vault_key::state::WORDS_OF_CLOSED_ASKED_KEYS;

const AT_9: OffsetDateTime = datetime!(2026-12-01 09:00 UTC);
const AT_10_PAST_9: OffsetDateTime = datetime!(2026-12-01 09:10 UTC);
const AT_20_PAST_9: OffsetDateTime = datetime!(2026-12-01 09:20 UTC);
const AT_HALF_PAST_9: OffsetDateTime = datetime!(2026-12-01 09:30 UTC);
const AT_HALF_PAST_10: OffsetDateTime = datetime!(2026-12-01 10:30 UTC);

fn told_at(mac: &MacThatFollows, moment: OffsetDateTime) -> Vec<String> {
    mac.world().set_the_time(moment);
    mac.words()
}

fn with_an_hour_for_the_company(mac: &MacThatFollows) {
    mac.world().set_the_time(AT_9);
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.asks_for_a_presence_for("first");
}

#[test]
fn keys_that_all_end_at_one_time_have_one_line_and_asked_ones_that_a_code_opened_another() {
    let mac = MacThatFollows::new();
    mac.world().set_the_time(AT_9);
    mac.both_follow(&OfAnOwner::with_usual(30, "day"));
    mac.takes_a_code();

    let of_the_usual_keys = "키가 2026-12-31 09:00 까지 열려 있습니다.";
    assert_eq!(
        told_at(&mac, AT_10_PAST_9),
        [of_the_usual_keys, "중요한 키는 09:15 까지 열려 있습니다."]
    );
    assert_eq!(
        told_at(&mac, AT_20_PAST_9),
        [of_the_usual_keys, WORDS_OF_CLOSED_ASKED_KEYS]
    );
}

#[test]
fn keys_that_end_at_several_times_have_a_line_for_each_end_with_the_earliest_first() {
    let mac = MacThatFollows::new();
    with_an_hour_for_the_company(&mac);

    let of_the_person = "first, meter 키가 17:00 까지 열려 있습니다.";
    assert_eq!(
        told_at(&mac, AT_HALF_PAST_9),
        ["ledger 키가 10:00 까지 열려 있습니다.", of_the_person]
    );
    assert_eq!(told_at(&mac, AT_HALF_PAST_10), [of_the_person]);
}

#[test]
fn a_line_of_a_key_holds_its_environment() {
    let [first, panel, board, meter, ledger, site] = keys_of_two_owners(AN_ADDRESS);
    let ledger = with_fields(&ledger, r#""environment":"production""#);
    let mac = MacThatFollows::with_the_keys(&[first, panel, board, meter, ledger, site]);
    with_an_hour_for_the_company(&mac);

    assert_eq!(
        told_at(&mac, AT_HALF_PAST_9)[0],
        "ledger (production) 키가 10:00 까지 열려 있습니다."
    );
}

#[test]
fn an_asked_key_that_a_presence_approved_is_told_also_when_no_usual_key_is_open() {
    let mac = MacThatFollows::new();
    mac.world().set_the_time(AT_9);
    mac.both_follow(&OfAnOwner::with_usual(1, "hour").and_important(1, "day"));
    mac.asks_for_a_presence_for("panel");

    let of_panel = "panel 키가 2026-12-02 09:00 까지 열려 있습니다.";
    assert_eq!(
        told_at(&mac, AT_HALF_PAST_9),
        ["키가 10:00 까지 열려 있습니다.", of_panel]
    );
    assert_eq!(told_at(&mac, AT_HALF_PAST_10), [of_panel]);
}

#[test]
fn a_process_of_an_earlier_version_tells_no_ends_of_the_owners() {
    let of_an_earlier_version = r#"{"answer":"state-of-each-key","window":{"unix_time":1,"asked_keys":null},"keys_of_devices":[]}"#;

    let answer: Answer = serde_json::from_str(of_an_earlier_version).unwrap();

    assert_eq!(
        answer,
        Answer::StateOfEachKey {
            window: Some(Window {
                unix_time: 1,
                asked_keys: None
            }),
            keys_with_their_own_ends: None,
            keys_of_devices: Vec::new(),
            holds_a_login: false,
            serves_a_run_with_its_own_keys: false,
        }
    );
}

#[test]
fn keys_that_all_ended_while_a_run_goes_on_are_closed() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(1, "hour"));
    let command = mac.starts_a_command_with(&["first"]);

    mac.is_after(61);

    assert!(matches!(mac.state(), State::Closed));
    command.ends();
}
