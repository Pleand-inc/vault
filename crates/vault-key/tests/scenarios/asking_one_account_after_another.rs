#![cfg(test)]

use crate::key_of_a_device::{key_from_a_device, value_from_a_device};
use crate::mac_of_two_accounts::{
    given_by_the_further_account, mac_of_two_accounts, value_in_the_further_account, IDENTIFIER,
    LOWER_IDENTIFIER,
};
use crate::run_that_asks::{ConnectedMac, AN_ADDRESS};
use crate::server_of_the_tests::{Doing, ServerOfTheTests};
use crate::support::{names_of, no_service, service, Recorded, Reply};

const SENDS_ITS_TOKEN: &str = r#"curl -sf -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#;
const MESSAGE_THAT_NAMES_ABSENT: &str = "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.";
const MESSAGE_THAT_NAMES_PRIVATE: &str = "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: private. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.";
const MESSAGE_THAT_NAMES_SECOND_AS_SEVERAL: &str = "키를 열지 못했습니다. 답한 기기의 금고에 여러 개 있는 키입니다: second. 하나만 남기세요. 그 뒤에 다시 실행하세요.";

#[test]
fn a_run_uses_the_key_of_the_first_account_when_both_have_one_of_its_name() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    let further = mac.is_connected_to(IDENTIFIER);
    let run = mac.starts_a_script(names_of(&["first"]), SENDS_ITS_TOKEN);

    mac.press_yes_at(&["first"]);

    run.ended().succeeded();
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_from_a_device("first"))
    );
    assert!(further.was_asked_for_no_approval());
    assert_eq!(further.server.looks_for_permissions(), 1);
}

#[test]
fn a_run_asks_the_further_account_for_a_key_that_the_first_one_answered_it_does_not_have() {
    let service = service(|_request: &Recorded| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    let further = mac.is_connected_to(IDENTIFIER);
    let run = mac.starts_a_script(names_of(&["private"]), SENDS_ITS_TOKEN);
    mac.until_an_approval_of(&["private"]);
    assert!(further.was_asked_for_no_approval());

    mac.press_yes();
    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_in_the_further_account("private"))
    );
    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(further.server.count_of("POST"), 1);
}

#[test]
fn a_run_asks_two_further_accounts_in_the_order_of_their_identifiers_and_ends_after_the_last() {
    let (mac, higher) = mac_of_two_accounts();
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);
    let run = mac.starts(&["absent"]);
    mac.until_an_approval_of(&["absent"]);
    assert!(lower.was_asked_for_no_approval());

    mac.press_yes();
    lower.until_an_approval_of(&["absent"]);
    assert!(higher.was_asked_for_no_approval());
    lower.press_yes_at(&["absent"]);
    higher.press_yes_at(&["absent"]);

    run.ended().failed_with(MESSAGE_THAT_NAMES_ABSENT);
    for server in [&mac.server, &lower.server, &higher.server] {
        assert_eq!(server.count_of("POST"), 1);
    }
}

#[test]
fn a_refusal_of_the_first_account_ends_the_run_and_asks_no_other() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["private"]);

    mac.press_no_at(&["private"]);

    run.ended()
        .failed_with("키를 열지 못했습니다. 승인이 거절됐습니다.");
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn after_an_answer_without_a_key_the_run_asks_for_that_key_first_and_then_for_the_others() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["first", "private"]);

    mac.press_yes_at(&["first", "private"]);
    further.press_yes_at(&["private"]);
    mac.press_yes_at(&["first"]);

    run.ended().succeeded();
    assert_eq!(
        mac.server.names_of_each_question(),
        [vec!["first", "private"], vec!["first"]]
    );
    assert_eq!(further.server.names_of_each_question(), [["private"]]);
}

#[test]
fn a_run_asks_each_account_for_the_keys_that_it_gave_the_last_time_alone() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    let run = mac.starts(&["first", "private"]);
    mac.until_an_approval_of(&["first"]);
    assert!(further.was_asked_for_no_approval());

    mac.press_yes();
    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(further.server.count_of("POST"), 1);
}

#[test]
fn a_run_asks_a_further_account_that_was_connected_while_it_waited() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["private"]);
    mac.until_an_approval_of(&["private"]);

    let further = mac.is_connected_to(IDENTIFIER);
    mac.press_yes();
    further.press_yes_at(&["private"]);

    run.ended().succeeded();
}

#[test]
fn a_run_asks_no_further_account_whose_connection_was_taken_away_while_it_waited() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["private"]);
    mac.until_an_approval_of(&["private"]);

    further.is_forgotten();
    mac.press_yes();

    run.ended().failed_with(MESSAGE_THAT_NAMES_PRIVATE);
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn a_run_asks_no_second_time_for_a_key_that_a_code_opened_while_it_waited() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["first", "private"]);
    mac.until_an_approval_of(&["first", "private"]);

    mac.world.start_holding(no_service());
    mac.press_yes();
    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn a_key_that_an_account_gave_stays_open_when_the_run_ends_without_the_others() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["first", "private"]);
    mac.press_yes_at(&["first", "private"]);
    further.press_yes_at(&["private"]);
    mac.press_no_at(&["first"]);
    run.ended()
        .failed_with("키를 열지 못했습니다. 승인이 거절됐습니다.");
    let requests = [&mac.server, &further.server].map(ServerOfTheTests::requests);

    mac.starts(&["private"]).ended().succeeded();

    assert_eq!(
        [&mac.server, &further.server].map(ServerOfTheTests::requests),
        requests
    );
}

#[test]
fn a_run_that_cannot_reach_the_server_that_is_due_asks_at_the_mac_and_no_other_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.server.does(|_request| Doing::NotReached);

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.world.prompts().len(), 1);
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn a_run_asks_the_account_that_is_due_while_the_server_of_the_other_cannot_be_reached() {
    let (mac, further) = mac_of_two_accounts();
    mac.server.does(|_request| Doing::NotReached);
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    let run = mac.starts(&["private"]);

    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_ends_with_the_key_that_neither_account_has_and_asks_the_further_one_for_it_alone() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["first", "absent"]);

    mac.press_yes_at(&["first", "absent"]);
    further.press_yes_at(&["absent"]);

    run.ended().failed_with(MESSAGE_THAT_NAMES_ABSENT);
    assert_eq!(further.server.names_of_each_question(), [["absent"]]);
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn two_keys_of_one_name_in_the_first_account_end_the_run_before_it_asks_another() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["second"]);
    mac.until_an_approval_of(&["second"]);

    mac.press_yes_with(vec![
        key_from_a_device("second", AN_ADDRESS),
        key_from_a_device("second", AN_ADDRESS),
    ]);

    run.ended()
        .failed_with(MESSAGE_THAT_NAMES_SECOND_AS_SEVERAL);
    assert!(further.was_asked_for_no_approval());
}
