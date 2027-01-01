#![cfg(test)]

use crate::keeping_a_copy_of_a_key::{MINUTES_OF_AN_HOUR, MINUTES_OF_A_DAY};
use crate::mac_of_two_accounts::{
    mac_of_two_accounts, value_in_the_further_account, ADDRESS_OF_THE_PERSON, IDENTIFIER,
};
use crate::mac_with_added_keys::bearer;
use crate::offers_of_a_mac::THE_VALUE;
use crate::permissions_of_a_mac::value_that_is_allowed;
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_value::in_the_environment;
use crate::server_of_the_tests::{Doing, ServerOfTheTests};
use crate::support::Reply;
use std::fs;
use std::time::Duration;

const LINE_OF_THE_ALLOWED_FIRST: &str = "first  금고에서 허용함";
const LINE_OF_NO_KEY: &str = "이 Mac 에 넣은 키가 없습니다.";
const LINE_OF_A_SERVER_THAT_IS_AWAY: &str =
    "서버에 연결하지 못해, 금고에서 허용한 키는 이 Mac에 보관한 것만 보입니다.";
const LINE_OF_AN_ENDED_CONNECTION: &str =
    "이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.";
const LINE_OF_A_LOCKED_SCREEN: &str = "화면이 잠겨 있어 금고에서 허용한 키를 확인하지 못했습니다.";

impl ServerOfTheTests {
    fn requests_after(&self, before: usize) -> Vec<String> {
        self.requests().split_off(before)
    }

    fn answers_each_request_with(&self, status: u16, body: &'static str) {
        self.does(move |_request| Doing::Instead(Reply::of(status, body)));
    }
}

impl ConnectedMac {
    fn allows_in(&self, environment: &str, name: &str) {
        self.server.allow(in_the_environment(
            environment,
            self.key_that_is_allowed(name),
        ));
    }

    fn added_only_here(&self, name: &str) {
        self.adds_only_here(&bearer(name, &self.address_of_the_keys), THE_VALUE);
    }

    fn lists(&self, (lines, beside): (&[&str], &[&str])) {
        let listing = self.asker().listing_of_the_keys();
        let fields: Vec<&str> = listing
            .lines
            .iter()
            .map(|line| line.strip_suffix("  금고에서 허용함").unwrap_or(line))
            .collect();

        assert_eq!(fields, lines);
        assert_eq!(listing.beside_the_lines, beside);
    }

    fn lists_the_added_plain_beside(&self, beside: &[&str]) {
        let listing = self.asker().listing_of_the_keys();

        assert_eq!(listing.lines.len(), 1, "{:?}", listing.lines);
        assert!(listing.lines[0].starts_with("plain  bearer  "));
        assert_eq!(listing.beside_the_lines, beside);
    }
}

#[test]
fn a_list_names_the_allowed_keys_in_their_order_after_the_added_ones() {
    let mac = ConnectedMac::new();
    mac.added_only_here("middle");
    mac.allows_in("staging", "records");
    mac.allows_in("development", "records");
    mac.may_use("first");

    let listing = mac.asker().listing_of_the_keys();

    let (of_the_added, of_the_allowed) = listing.lines.split_first().unwrap();
    assert!(of_the_added.starts_with("middle  bearer  "));
    assert!(!of_the_added.contains("허용"));
    assert_eq!(
        of_the_allowed,
        [
            LINE_OF_THE_ALLOWED_FIRST,
            "records (development)  금고에서 허용함",
            "records (staging)  금고에서 허용함",
        ]
    );
    assert_eq!(listing.beside_the_lines, Vec::<String>::new());
}

#[test]
fn a_list_of_allowed_keys_alone_says_nothing_of_added_ones() {
    let mac = ConnectedMac::new();
    mac.may_use("first");

    let listing = mac.asker().listing_of_the_keys();

    assert_eq!(listing.lines, [LINE_OF_THE_ALLOWED_FIRST]);
}

#[test]
fn a_list_names_a_key_that_an_added_one_stands_before_once() {
    let mac = ConnectedMac::new();
    mac.added_only_here("first");
    mac.may_use("first");
    mac.allows_in("staging", "first");

    let listing = mac.asker().listing_of_the_keys();

    assert_eq!(listing.lines.len(), 2, "{:?}", listing.lines);
    assert!(listing.lines[0].starts_with("first  bearer  "));
    assert_eq!(listing.lines[1], "first (staging)  금고에서 허용함");
}

#[test]
fn a_list_names_the_keys_of_two_accounts_in_one_order_and_each_once() {
    let (mac, further) = mac_of_two_accounts();
    mac.may_use("first");
    mac.may_use("second");
    further.allows("second");
    further.allows("private");

    mac.lists((&["first", "private", "second"], &[]));
}

#[test]
fn a_list_passes_over_two_permissions_of_one_name_and_one_that_does_not_open() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("first");
    mac.may_use("third");
    mac.server
        .with(|kept| *kept.allowed[2].description.last_mut().unwrap() ^= 1);
    mac.may_use("second");

    mac.lists((&["second"], &[]));
}

#[test]
fn a_list_names_a_key_that_one_account_gives_while_another_has_two_of_its_name() {
    let (mac, further) = mac_of_two_accounts();
    mac.may_use("first");
    mac.may_use("first");
    further.allows("first");

    mac.lists((&["first"], &[]));
}

#[test]
fn a_list_asks_each_account_for_its_permissions_and_for_nothing_else() {
    let (mac, further) = mac_of_two_accounts();
    mac.may_use("first");
    mac.may_use("second");
    further.allows("private");
    mac.offers("plain");
    mac.ran(&["first"]);
    mac.server.with(|kept| kept.allowed.remove(0));
    mac.is_ten_minutes_later();
    let copies = fs::read(mac.file_of_the_kept_copies()).unwrap();
    let before = (mac.server.requests().len(), further.server.requests().len());

    let listing = mac.asker().listing_of_the_keys();

    for (server, before) in [(&mac.server, before.0), (&further.server, before.1)] {
        let path = server.with(|kept| kept.path_of_the_permissions());
        assert_eq!(server.requests_after(before), [format!("GET {path}")]);
    }
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(fs::read(mac.file_of_the_kept_copies()).unwrap(), copies);
    let said = listing.lines.join("\n");
    assert_eq!(listing.lines.len(), 3, "{said}");
    for value in [
        THE_VALUE,
        &value_that_is_allowed("second"),
        &value_in_the_further_account("private"),
    ] {
        assert!(!said.contains(value));
    }
}

#[test]
fn a_list_of_a_mac_whose_clock_is_ahead_names_the_allowed_keys() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server
        .with(|kept| kept.is_behind_by = Duration::from_secs(600));

    mac.lists((&["first"], &[]));
}

#[test]
fn a_list_names_the_kept_keys_while_the_server_is_away() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("second");
    mac.ran(&["first"]);
    mac.world
        .set_minutes_after_the_start(23 * MINUTES_OF_AN_HOUR);

    mac.server.is_away();
    mac.lists((&["first"], &[LINE_OF_A_SERVER_THAT_IS_AWAY]));

    mac.server.answers_each_request_with(503, "");
    mac.lists((&["first"], &[LINE_OF_A_SERVER_THAT_IS_AWAY]));
}

#[test]
fn a_list_names_no_kept_key_of_a_day() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.world.set_minutes_after_the_start(MINUTES_OF_A_DAY);
    mac.server.is_away();

    mac.lists((&[LINE_OF_NO_KEY], &[LINE_OF_A_SERVER_THAT_IS_AWAY]));
}

#[test]
fn a_list_names_the_further_account_whose_server_is_away() {
    let (mac, further) = mac_of_two_accounts();
    mac.may_use("first");
    further.server.is_away();

    let line = format!("{ADDRESS_OF_THE_PERSON} 계정: {LINE_OF_A_SERVER_THAT_IS_AWAY}");
    mac.lists((&["first"], &[&line]));
}

#[test]
fn a_list_takes_a_connection_away_that_the_person_ended_and_says_so_once() {
    let mac = ConnectedMac::new();
    mac.added_only_here("plain");
    mac.may_use("first");
    mac.server.with(|kept| kept.device_is_ended = true);

    mac.lists_the_added_plain_beside(&[LINE_OF_AN_ENDED_CONNECTION]);

    assert!(!mac.is_connected());
    mac.lists_the_added_plain_beside(&[]);
}

#[test]
fn a_list_names_the_further_account_whose_connection_the_person_ended() {
    let mac = ConnectedMac::new();
    let further = mac.is_connected_to(IDENTIFIER);
    mac.may_use("first");
    further.server.with(|kept| kept.device_is_ended = true);

    let line = format!("{ADDRESS_OF_THE_PERSON} 계정: {LINE_OF_AN_ENDED_CONNECTION}");
    mac.lists((&["first"], &[&line]));

    assert!(!further.is_connected());
    assert!(mac.is_connected());
}

#[test]
fn a_list_while_the_screen_is_locked_names_the_added_keys_and_says_why_once() {
    let (mac, further) = mac_of_two_accounts();
    mac.added_only_here("plain");
    mac.may_use("first");
    further.allows("private");
    mac.screen.locks();

    mac.lists_the_added_plain_beside(&[LINE_OF_A_LOCKED_SCREEN]);
}

#[test]
fn a_list_says_nothing_of_a_server_that_does_not_know_its_request() {
    for (status, body) in [(404, "{}"), (200, "no JSON")] {
        let mac = ConnectedMac::new();
        mac.added_only_here("plain");
        mac.server.answers_each_request_with(status, body);

        mac.lists_the_added_plain_beside(&[]);
    }
}
