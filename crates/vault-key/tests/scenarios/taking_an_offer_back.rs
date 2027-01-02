#![cfg(test)]

use crate::mac_of_two_accounts::IDENTIFIER;
use crate::mac_with_added_keys::bearer;
use crate::offers_of_a_mac::{EndedAct, THE_VALUE};
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_key::ok;
use crate::server_of_the_tests::Doing;
use crate::support::{Recorded, Reply};
use vault_key::adding::{AddedKeysHere, Named};

const WORDS_OF_A_KEY_THAT_STAYS: &str = "금고가 이미 받은 키는 금고에 남습니다";
const WORDS_OF_AN_OFFER_THAT_STANDS: &str = "아직 거두지 못했습니다";
const WORDS_OF_AN_OFFER_THAT_WAITS: &str = "아직 보내지 못했습니다";
const SHORT_LINE_OF_AN_ENDED_CONNECTION: &str = "이 컴퓨터의 명령 연결이 끊겼습니다";

impl ConnectedMac {
    fn offers_a_second_value(&self) -> EndedAct {
        let records = bearer("records", &self.address_of_the_keys);
        self.adds_for_the_vault(&records, "second-value")
    }

    fn holds_another_key(&self) {
        self.adds_the_key(&bearer("other", &self.address_of_the_keys), THE_VALUE);
    }

    fn offers_to_take_back(&self) -> usize {
        self.added_keys().offers_to_take_back().len()
    }

    fn ends_the_connection_elsewhere(&self) {
        self.server.with(|kept| kept.device_is_ended = true);
    }
}

#[test]
fn a_second_value_takes_the_first_offer_back_before_its_own() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    let first = mac.offer_of("records");

    let ended = mac.offers_a_second_value();

    assert!(ended.line.contains("금고로 보냈습니다"), "{ended:?}");
    let second = mac.offer_of("records");
    assert_ne!(first, second);
    assert_eq!(
        mac.server.requests_for_offers(),
        [
            format!("PUT {first}"),
            format!("DELETE {first}"),
            format!("PUT {second}"),
        ]
    );
    assert!(mac.server.offered_keys()[1].contains(r#""password":"second-value""#));
    assert_eq!(mac.offers_to_take_back(), 0);
}

#[test]
fn a_removal_takes_the_offer_back() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    let offer = mac.offer_of("records");

    let ended = mac.removes("records");

    assert!(ended.line.contains(WORDS_OF_A_KEY_THAT_STAYS), "{ended:?}");
    assert!(!ended.line.contains(WORDS_OF_AN_OFFER_THAT_STANDS));
    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [format!("DELETE {offer}")]
    );
    assert!(mac.added_key("records").is_none());
    assert_eq!(mac.offers_to_take_back(), 0);
}

#[test]
fn a_removal_of_a_key_that_does_not_wait_says_nothing_of_the_vault() {
    let mac = ConnectedMac::new();
    mac.holds_another_key();

    let ended = mac.removes("other");

    assert!(!ended.line.contains("금고"), "{ended:?}");
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn a_run_takes_back_the_offer_of_a_removal_that_ended_before_its_request() {
    let mac = ConnectedMac::new();
    mac.holds_another_key();
    mac.offers("records");
    let offer = mac.offer_of("records");
    let places = mac.world.places();
    AddedKeysHere {
        file: places.added_keys_file,
        record_file: places.record_file,
        now: mac.world.now(),
        program: None,
    }
    .remove(&Named {
        name: String::from("records"),
        environment: None,
    })
    .unwrap();
    assert!(mac.added_key("records").is_none());
    assert_eq!(mac.offers_to_take_back(), 1);
    mac.is_ten_minutes_later();

    mac.runs("other");

    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [format!("DELETE {offer}")]
    );
    assert_eq!(mac.offers_to_take_back(), 0);
}

#[test]
fn an_add_takes_an_offer_back_before_it_sends_its_own() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    let of_the_removed = mac.offer_of("records");
    mac.server.answers_nothing();
    mac.removes("records");
    mac.server.answers_again();
    mac.is_ten_minutes_later();

    mac.offers("other");

    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [
            format!("DELETE {of_the_removed}"),
            format!("PUT {}", mac.offer_of("other")),
        ]
    );
}

#[test]
fn a_second_value_waits_while_the_first_offer_is_not_taken_back() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.server.does(|request: &Recorded| {
        if request.method == "DELETE" {
            Doing::Instead(Reply::of(404, r#"{"reason":"not-found"}"#))
        } else {
            Doing::AsAlways
        }
    });

    let ended = mac.offers_a_second_value();

    assert!(
        ended.line.contains(WORDS_OF_AN_OFFER_THAT_WAITS),
        "{ended:?}"
    );
    assert_eq!(mac.server.offered_keys().len(), 1);
    assert_eq!(mac.offers_to_take_back(), 1);
}

#[test]
fn a_run_settles_a_second_value_after_a_server_that_was_away() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    let first = mac.offer_of("records");
    mac.server.answers_nothing();
    mac.offers_a_second_value();
    mac.server.answers_again();
    mac.is_ten_minutes_later();

    mac.runs("records");

    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [
            format!("DELETE {first}"),
            format!("PUT {}", mac.offer_of("records")),
        ]
    );
    assert!(mac.server.offered_keys()[1].contains(r#""password":"second-value""#));
}

#[test]
fn a_removal_says_that_its_offer_still_stands_and_a_run_takes_it_back() {
    let mac = ConnectedMac::new();
    mac.holds_another_key();
    mac.offers("records");
    let offer = mac.offer_of("records");
    mac.server.answers_nothing();

    let ended = mac.removes("records");
    mac.server.answers_again();
    mac.is_ten_minutes_later();
    mac.runs("other");

    for words in [WORDS_OF_AN_OFFER_THAT_STANDS, WORDS_OF_A_KEY_THAT_STAYS] {
        assert!(ended.line.contains(words), "{ended:?}");
    }
    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [format!("DELETE {offer}")]
    );
}

#[test]
fn a_second_value_that_stays_on_the_mac_takes_the_first_offer_back_alone() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    let offer = mac.offer_of("records");

    let records = bearer("records", &mac.address_of_the_keys);
    mac.adds_only_here(&records, "second-value");

    assert_eq!(
        mac.server.requests_for_offers()[1..],
        [format!("DELETE {offer}")]
    );
    assert!(!mac.waits("records"));
}

#[test]
fn a_key_waits_no_longer_after_its_connection_gave_way_to_another() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.offers("records");
    mac.forgets_the_first_account();
    let new = mac.is_connected_to(IDENTIFIER);
    mac.is_ten_minutes_later();

    mac.serves("records", (THE_VALUE, &service));

    assert!(new.was_asked_nothing());
    assert_eq!(mac.server.requests_for_offers().len(), 1);
    assert!(!mac.waits("records"));
}

#[test]
fn an_offer_to_take_back_leaves_the_file_with_its_connection() {
    let mac = ConnectedMac::new();
    mac.holds_another_key();
    mac.offers("records");
    mac.server.answers_nothing();
    mac.removes("records");
    mac.forgets_the_first_account();
    mac.is_ten_minutes_later();

    mac.runs("other");

    assert_eq!(mac.offers_to_take_back(), 0);
}

#[test]
fn a_removal_without_the_connection_promises_no_later_request() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.forgets_the_first_account();

    let ended = mac.removes("records");

    assert!(
        !ended.line.contains(WORDS_OF_AN_OFFER_THAT_STANDS),
        "{ended:?}"
    );
    assert_eq!(mac.offers_to_take_back(), 0);
}

#[test]
fn a_run_says_that_the_person_ended_the_connection_and_uses_the_added_key() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.offers("records");
    mac.ends_the_connection_elsewhere();
    mac.is_ten_minutes_later();

    let lines = mac.serves("records", (THE_VALUE, &service));

    assert_eq!(lines.len(), 1);
    assert!(
        lines[0].contains(SHORT_LINE_OF_AN_ENDED_CONNECTION),
        "{lines:?}"
    );
    assert!(!mac.is_connected());
    assert!(!mac.waits("records"));
}

#[test]
fn an_add_and_a_removal_say_that_the_person_ended_the_connection() {
    let mac = ConnectedMac::new();
    mac.ends_the_connection_elsewhere();
    let of_the_add = mac.offers("records");
    assert!(!of_the_add.line.contains("금고"), "{of_the_add:?}");
    assert!(!mac.is_connected());

    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.ends_the_connection_elsewhere();
    let of_the_removal = mac.removes("records");
    assert!(!mac.is_connected());
    assert_eq!(mac.offers_to_take_back(), 0);

    for ended in [of_the_add, of_the_removal] {
        assert_eq!(ended.news.len(), 1);
        assert!(
            ended.news[0].contains(SHORT_LINE_OF_AN_ENDED_CONNECTION),
            "{ended:?}"
        );
    }
}
