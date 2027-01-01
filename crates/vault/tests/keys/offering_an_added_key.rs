#![cfg(test)]

use crate::asking_device::connect_the_commands;
use crate::commands::{command_of_the_program_at, error_of, input_of, text_of};
use crate::device_that_answers::{key_from_a_device, AN_ADDRESS};
use crate::mac_with_added_keys::Mac;
use crate::server_of_approvals::ServerOfTheTests;
use std::process::Output;
use std::time::SystemTime;

const WORDS_OF_A_KEY_THAT_WAITS: &str = "금고가 받기를 기다림";
const ADDRESS_WITHOUT_A_SERVER: &str = "http://127.0.0.1:1";
const START_OF_THE_LINE_OF_AN_ENDED_CONNECTION: &str = "연결";

struct ConnectedMac {
    server: ServerOfTheTests,
    mac: Mac,
}

impl ConnectedMac {
    fn new() -> Self {
        let mac = Mac::new();
        let server = ServerOfTheTests::with_the_clock(SystemTime::now);
        connect_the_commands(&mac.home.connection_file(), &server.address());
        Self { server, mac }
    }

    fn adds_with_the_words(&self, line: &str) -> Output {
        let words: Vec<&str> = line.split(' ').collect();
        command_of_the_program_at(&self.mac.home.vault(), &self.mac.home, &words)
            .stdin(input_of(&self.mac.home, "the-value"))
            .output()
            .unwrap()
    }

    fn adds_records(&self) -> Output {
        self.adds_with_the_words(
            "key add records --scheme bearer --url https://api.example.com/ --environment staging",
        )
    }

    fn list(&self) -> String {
        text_of(&self.mac.output(&["list"]).stdout)
    }
}

fn succeeded_without_an_error(output: &Output) {
    assert_eq!(output.status.code(), Some(0), "{}", error_of(output));
    assert_eq!(error_of(output), "");
}

#[test]
fn an_add_on_a_connected_mac_sends_the_key_to_the_vault_and_a_removal_takes_it_back() {
    let connected = ConnectedMac::new();

    let added = connected.adds_records();

    succeeded_without_an_error(&added);
    assert_eq!(text_of(&added.stdout).lines().count(), 1);
    assert!(text_of(&added.stdout).contains("금고로 보냈습니다"));
    assert_eq!(
        connected.server.offered_keys(),
        [
            r#"{"name":"records","environment":"staging","scheme":"bearer","url":"https://api.example.com/","username":null,"password":"the-value"}"#
        ]
    );
    assert!(connected.list().contains(WORDS_OF_A_KEY_THAT_WAITS));

    let removed = connected
        .mac
        .output(&["remove", "records", "--environment", "staging"]);

    succeeded_without_an_error(&removed);
    assert!(text_of(&removed.stdout).contains("금고가 이미 받은 키는 금고에 남습니다"));
    let requests = connected.server.requests_for_offers();
    assert_eq!(requests.len(), 2);
    assert_eq!(
        requests[1].strip_prefix("DELETE "),
        requests[0].strip_prefix("PUT ")
    );
    assert_eq!(connected.mac.labels_in_the_file(), Vec::<String>::new());
}

#[test]
fn a_key_with_the_word_of_the_add_at_any_place_stays_on_the_mac() {
    let connected = ConnectedMac::new();

    for line in [
        "key add first --only-here --scheme bearer --url https://api.example.com/",
        "key add second --scheme bearer --url https://api.example.com/ --only-here",
        "--only-here key add third --scheme bearer --url https://api.example.com/",
    ] {
        let added = connected.adds_with_the_words(line);

        succeeded_without_an_error(&added);
        assert!(!text_of(&added.stdout).contains("금고"), "{line}");
    }

    assert_eq!(
        connected.mac.labels_in_the_file(),
        ["first", "second", "third"]
    );
    assert!(!connected.list().contains(WORDS_OF_A_KEY_THAT_WAITS));
    assert_eq!(connected.server.requests_for_offers(), Vec::<String>::new());
}

#[test]
fn a_list_on_a_connected_mac_names_an_allowed_key_beside_a_waiting_one() {
    let connected = ConnectedMac::new();
    connected
        .server
        .allow(key_from_a_device("first", AN_ADDRESS));
    succeeded_without_an_error(&connected.adds_records());

    let listed = connected.mac.output(&["list"]);

    succeeded_without_an_error(&listed);
    let said = text_of(&listed.stdout);
    let lines: Vec<&str> = said.lines().collect();
    assert_eq!(lines.len(), 2, "{said}");
    assert!(lines[0].starts_with("records (staging)  bearer  "));
    assert_eq!(lines[1], "first  금고에서 허용함");
}

#[test]
fn a_list_whose_server_is_away_ends_with_0_and_says_so_beside_the_keys() {
    let connected = ConnectedMac::new();
    succeeded_without_an_error(&connected.adds_with_the_words(
        "key add plain --scheme bearer --url https://api.example.com/ --only-here",
    ));
    connect_the_commands(
        &connected.mac.home.connection_file(),
        ADDRESS_WITHOUT_A_SERVER,
    );

    let listed = connected.mac.output(&["list"]);

    assert_eq!(listed.status.code(), Some(0));
    assert_eq!(text_of(&listed.stdout).lines().count(), 1);
    assert!(text_of(&listed.stdout).starts_with("plain  bearer  "));
    assert_eq!(
        error_of(&listed),
        "서버에 연결하지 못해, 금고에서 허용한 키는 이 Mac에 보관한 것만 보입니다.\n"
    );
}

#[test]
fn an_add_after_the_person_ended_the_connection_says_so_beside_its_line() {
    let connected = ConnectedMac::new();
    connected.server.with(|kept| kept.device_is_ended = true);

    let added = connected.adds_records();

    assert_eq!(added.status.code(), Some(0));
    assert_eq!(text_of(&added.stdout).lines().count(), 1);
    assert!(!text_of(&added.stdout).contains("금고"));
    let errors = error_of(&added);
    assert_eq!(errors.lines().count(), 1, "{errors}");
    assert!(
        errors.contains(START_OF_THE_LINE_OF_AN_ENDED_CONNECTION),
        "{errors}"
    );
    assert_eq!(connected.mac.labels_in_the_file(), ["records (staging)"]);
}
