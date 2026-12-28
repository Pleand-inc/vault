#![cfg(test)]

use crate::computer_with_keys::put_a_script_in_the_place_of;
use crate::host_process::{end_with, framed, HostProcess};
use crate::mac_with_commands::Mac;
use crate::support::{names_in, wait_for};
use std::fs;
use std::path::PathBuf;
use std::time::{Duration, Instant};

const PAGE: &str = "https://shop.example.com";
const ASKED: &str = r#"{"id":7,"type":"login-ask","page":"https://shop.example.com"}"#;
const WAITS_FOR_ITS_TURN: &str = r#"{"event":"login-waits-for-its-turn"}"#;
const WAITS_FOR_AN_APPROVAL: &str = r#"{"event":"login-waits-for-an-approval"}"#;
const EVENT_OF_THE_TURN: &str = r#"{"event":"login-waits-for-its-turn","ok":true}"#;
const EVENT_OF_THE_APPROVAL: &str = r#"{"event":"login-waits-for-an-approval","ok":true}"#;
const LOGIN: &str = r#"{"ok":true,"username":"main","password":"password of 본점"}"#;
const ANSWER_WITH_THE_LOGIN: &str =
    r#"{"id":7,"ok":true,"username":"main","password":"password of 본점"}"#;
const NO_LOGIN: &str =
    r#"{"id":7,"ok":false,"error":"failed","message":"계정을 받지 못했어요. 다시 눌러 주세요"}"#;
const READS_THE_PAGE: &str =
    "/usr/bin/env > variables; read -r page; echo \"$page\" >> pages; echo \"$@\" >> arguments";
const UNTIL_IT_IS_GIVEN: &str = "while [ ! -e given ]; do /bin/sleep 0.02; done";
const GOES_ON_FOR_A_WHILE_AFTER_ITS_INPUT: &str =
    "exec 2>/dev/null; /bin/cat; /bin/sleep 2; echo > withdrawn";
const MOST_TIME_OF_OTHER_REQUESTS: Duration = Duration::from_secs(2);
const MOST_TIME_OF_AN_END: Duration = Duration::from_secs(1);

fn says(line: &str) -> String {
    format!("echo '{line}'")
}

fn mac_whose_asking_does(acts: &[&str]) -> (Mac, HostProcess) {
    let mac = Mac::new();
    let host = mac.host_that_answers();
    put_a_script_in_the_place_of(&mac.vault(), &acts.join("\n"));
    (mac, host)
}

fn mac_that_waits_for_an_approval_and_then(act: &str) -> (Mac, HostProcess) {
    let waits = says(WAITS_FOR_AN_APPROVAL);
    let (mac, mut host) = mac_whose_asking_does(&[READS_THE_PAGE, &waits, act]);
    assert_eq!(host.ask_for_the_text(ASKED), EVENT_OF_THE_APPROVAL);
    (mac, host)
}

fn give(mac: &Mac) {
    fs::write(mac.world.folder.join("given"), "").unwrap();
}

fn withdrawn(mac: &Mac) -> PathBuf {
    mac.world.folder.join("withdrawn")
}

fn text_of(mac: &Mac, name: &str) -> String {
    fs::read_to_string(mac.world.folder.join(name)).unwrap()
}

fn until_the_asking_is_withdrawn(mac: &Mac) {
    wait_for(
        || withdrawn(mac).exists().then_some(()),
        || String::from("the input of the asking did not end"),
    );
}

#[test]
fn a_login_is_the_answer_alone_and_went_over_the_pipes_alone() {
    let given = [UNTIL_IT_IS_GIVEN, &says(LOGIN)].join("\n");
    let (mac, host) = mac_that_waits_for_an_approval_and_then(&given);
    give(&mac);

    assert_eq!(host.next_text(), ANSWER_WITH_THE_LOGIN);
    assert_eq!(host.end(), end_with(0, ""));
    assert_eq!(text_of(&mac, "arguments"), "part login ask\n");
    assert_eq!(text_of(&mac, "pages"), format!("{{\"page\":\"{PAGE}\"}}\n"));
    assert_eq!(
        names_in(&mac.world.folder),
        [
            "arguments",
            "given",
            "home",
            "pages",
            "programs",
            "variables"
        ]
    );
    let variables = text_of(&mac, "variables");
    let is_the_home = |line: &str| line == format!("HOME={}", mac.world.home().display());
    assert!(variables.lines().any(is_the_home));
    assert!(!variables.contains(PAGE));
}

#[test]
fn a_login_without_a_user_name_keeps_its_null() {
    let without_a_name = says(r#"{"ok":true,"username":null,"password":"password of 본점"}"#);
    let (_mac, mut host) = mac_whose_asking_does(&[READS_THE_PAGE, &without_a_name]);

    assert_eq!(
        host.ask_for_the_text(ASKED),
        r#"{"id":7,"ok":true,"username":null,"password":"password of 본점"}"#
    );
}

#[test]
fn an_asking_that_waits_for_its_turn_says_so_before_it_says_that_it_waits_for_an_approval() {
    let (mac, mut host) = mac_whose_asking_does(&[
        READS_THE_PAGE,
        &says(WAITS_FOR_ITS_TURN),
        UNTIL_IT_IS_GIVEN,
        &says(WAITS_FOR_AN_APPROVAL),
        &says(LOGIN),
    ]);

    assert_eq!(host.ask_for_the_text(ASKED), EVENT_OF_THE_TURN);
    give(&mac);
    assert_eq!(host.next_text(), EVENT_OF_THE_APPROVAL);
    assert_eq!(host.next_text(), ANSWER_WITH_THE_LOGIN);
}

#[test]
fn a_refusal_is_answered_with_the_word_and_the_sentence_of_the_asking() {
    let refused = says(r#"{"ok":false,"error":"device-refused","message":"승인이 거절됐어요"}"#);
    let (_mac, host) = mac_that_waits_for_an_approval_and_then(&refused);

    assert_eq!(
        host.next_text(),
        r#"{"id":7,"ok":false,"error":"device-refused","message":"승인이 거절됐어요"}"#
    );
}

#[test]
fn a_page_that_is_missing_or_no_text_starts_no_asking() {
    let (mac, mut host) = mac_whose_asking_does(&[READS_THE_PAGE, &says(LOGIN)]);
    for page in ["", r#","page":null"#, r#","page":7"#] {
        let answer = host.ask(&format!(r#"{{"type":"login-ask"{page}}}"#));

        assert_eq!(answer["error"], "\"bad-request\"", "{page}");
    }
    assert_eq!(names_in(&mac.world.folder), ["home", "programs"]);
}

#[test]
fn a_page_that_is_no_origin_is_refused_by_the_asking_itself() {
    let (mac, mut host, _keys) = Mac::connected();

    let answer = host.ask(r#"{"id":7,"type":"login-ask","page":"https://shop.example.com/login"}"#);

    assert_eq!(answer["id"], "7");
    assert_eq!(answer["error"], "\"bad-request\"");
    assert!(!mac
        .folder_of_the_settings()
        .join("vault-key-record.jsonl")
        .exists());
}

#[test]
fn an_asking_that_gives_no_last_line_is_answered_with_failed() {
    for its_end in ["kill -KILL $$", "exit 2", "exit 0"] {
        let (_mac, host) = mac_that_waits_for_an_approval_and_then(its_end);

        assert_eq!(host.next_text(), NO_LOGIN, "{its_end}");
    }
    let mac_that_lost_its_vault = Mac::new();
    let mut host = mac_that_lost_its_vault.host_that_answers();
    fs::remove_file(mac_that_lost_its_vault.vault()).unwrap();
    assert_eq!(host.ask_for_the_text(ASKED), NO_LOGIN);
}

#[test]
fn the_requests_beside_an_asking_are_answered_in_their_order_while_it_waits() {
    let given = [UNTIL_IT_IS_GIVEN, &says(LOGIN)].join("\n");
    let (mac, mut host) = mac_that_waits_for_an_approval_and_then(&given);
    let asked_at = Instant::now();

    for request in [r#"{"id":2,"type":"ping"}"#, r#"{"id":3,"type":"read"}"#] {
        host.write(&framed(request));
    }

    assert_eq!(host.next()["id"], "2");
    assert_eq!(host.next()["id"], "3");
    assert!(asked_at.elapsed() < MOST_TIME_OF_OTHER_REQUESTS);
    give(&mac);
    assert_eq!(host.next_text(), ANSWER_WITH_THE_LOGIN);
}

#[test]
fn the_end_of_the_input_ends_the_host_before_the_asking_that_withdraws() {
    let (mac, host) = mac_that_waits_for_an_approval_and_then(GOES_ON_FOR_A_WHILE_AFTER_ITS_INPUT);
    let ended_at = Instant::now();

    let end = host.end();

    assert!(ended_at.elapsed() < MOST_TIME_OF_AN_END);
    assert!(!withdrawn(&mac).exists());
    assert_eq!((end.status, end.error.as_str()), (0, ""));
    until_the_asking_is_withdrawn(&mac);
}

#[test]
fn a_host_that_is_killed_ends_the_input_of_its_asking() {
    let (mac, host) = mac_that_waits_for_an_approval_and_then(GOES_ON_FOR_A_WHILE_AFTER_ITS_INPUT);

    drop(host);

    until_the_asking_is_withdrawn(&mac);
}
