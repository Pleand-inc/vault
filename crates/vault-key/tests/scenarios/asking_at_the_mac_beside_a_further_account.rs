#![cfg(test)]

use crate::mac_of_two_accounts::{
    given, given_by_the_further_account, mac_of_a_further_account_alone, mac_of_two_accounts,
    FurtherAccount, IDENTIFIER,
};
use crate::run_that_asks::{ConnectedMac, EndedRun};
use crate::server_of_the_tests::{Kept, StateOfAnApproval};
use crate::support::when;
use std::fs;
use vault_key::record::{By, KeyOfALine};

const MESSAGE_THAT_NAMES_GONE: &str = "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: gone. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.";
const MESSAGE_OF_A_SIGNAL: &str = "키를 열지 못했습니다. 신호를 받아 승인을 더 기다리지 않습니다.";

fn keys_of_the_last_run(mac: &ConnectedMac) -> Vec<KeyOfALine> {
    mac.world.first_lines().pop().unwrap().keys
}

fn ends_by(
    (mac, further): (&ConnectedMac, &FurtherAccount),
    names: &[&str],
    act: fn(&mut Kept),
) -> EndedRun {
    let run = mac.starts(names);
    further.until_an_approval_of(names);
    further.server.with(act);
    run.ended()
}

#[test]
fn no_end_of_an_approval_of_a_further_account_alone_makes_macos_ask_or_starts_the_command() {
    let ends: [fn(&mut Kept); 3] = [
        |kept| {
            kept.refuse();
            kept.forget_the_refusal();
        },
        |kept| kept.waiting().unwrap().state = StateOfAnApproval::Ended,
        |kept| kept.answer_with("no JSON"),
    ];
    let (mac, further) = mac_of_a_further_account_alone();
    for end in ends {
        let ended = ends_by((&mac, &further), &["first"], end);

        assert!(ended.status.is_err());
        assert!(!ended.started.exists());
    }
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_run_asks_at_the_mac_for_a_key_that_each_further_account_does_not_have() {
    let (mac, further) = mac_of_a_further_account_alone();
    let run = mac.starts(&["second"]);
    further.until_an_approval_of(&["second"]);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());

    further.press_yes_at(&["second"]);

    run.ended().succeeded();
    assert_eq!(mac.world.prompts().len(), 1);
    assert_eq!(keys_of_the_last_run(&mac), [given("second", By::Window)]);
}

#[test]
fn a_run_asks_at_the_mac_at_once_for_a_key_that_the_first_account_gave_the_last_time() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given("second", By::Window));

    mac.starts(&["second"]).ended().succeeded();

    assert_eq!(mac.world.prompts().len(), 1);
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn a_run_asks_at_the_mac_after_the_further_account_gave_the_other_keys() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    mac.has_recorded_a_run_with(given("second", By::Window));
    let run = mac.starts(&["second", "private"]);
    further.until_an_approval_of(&["private"]);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());

    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(mac.world.prompts().len(), 1);
    assert_eq!(
        keys_of_the_last_run(&mac),
        [
            given("second", By::Window),
            given_by_the_further_account("private")
        ]
    );
}

#[test]
fn a_key_that_left_the_file_of_the_mac_is_asked_for_at_the_further_account_after_the_presence() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given("private", By::Window));
    let run = mac.starts(&["private"]);
    further.until_an_approval_of(&["private"]);
    assert_eq!(mac.world.prompts().len(), 1);

    further.press_yes_at(&["private"]);

    run.ended().succeeded();
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_key_that_nobody_has_any_more_ends_the_run_after_one_presence() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given("gone", By::Window));
    let run = mac.starts(&["gone"]);

    further.press_yes_at(&["gone"]);

    run.ended().failed_with(MESSAGE_THAT_NAMES_GONE);
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_refused_presence_before_a_further_account_ends_the_run_and_asks_no_account() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given("second", By::Window));
    mac.world.refuse_the_next_prompts();

    let ended = mac.starts(&["second"]).ended();

    assert!(ended.status.is_err());
    assert!(!ended.started.exists());
    assert_eq!(mac.world.prompts().len(), 1);
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn a_signal_during_a_presence_that_a_further_account_may_follow_ends_the_run_and_asks_no_account() {
    let (mac, further) = mac_of_a_further_account_alone();
    mac.has_recorded_a_run_with(given("private", By::Window));
    mac.world.hold_the_next_prompts();
    let run = mac.starts(&["private"]);
    when(|| mac.world.prompts().len() == 1);

    run.cut().failed_with(MESSAGE_OF_A_SIGNAL);

    mac.world.let_the_held_prompts_end();
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn the_end_of_the_first_of_two_connections_leaves_the_run_to_the_further_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.server.with(|kept| kept.device_is_ended = true);
    let mut run = mac.starts(&["private"]);

    further.until_an_approval_of(&["private"]);

    run.until_it_told(
        "이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.",
    );
    further.press_yes_at(&["private"]);
    run.ended().succeeded();
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!((mac.is_connected(), further.is_connected()), (false, true));
}

#[test]
fn the_end_of_the_further_one_of_two_connections_leaves_the_run_to_the_first_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    further.server.with(|kept| kept.device_is_ended = true);
    let run = mac.starts(&["private"]);

    mac.until_an_approval_of(&["private"]);

    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!((mac.is_connected(), further.is_connected()), (true, false));
    run.cut();
}

#[test]
fn the_end_of_the_further_connection_while_a_run_waits_ends_the_run_and_that_connection_alone() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));

    let ended = ends_by((&mac, &further), &["private"], |kept| {
        kept.device_is_ended = true;
    });

    assert!(ended.status.is_err());
    assert_eq!((mac.is_connected(), further.is_connected()), (true, false));
}

#[test]
fn a_key_of_the_first_account_is_opened_at_the_mac_after_the_end_of_its_connection() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.lock();
    let further = mac.is_connected_to(IDENTIFIER);
    mac.server.with(|kept| kept.device_is_ended = true);

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.world.prompts().len(), 1);
    assert!(further.was_asked_for_no_approval());
}

#[test]
fn a_file_of_a_connection_in_a_folder_with_another_name_is_no_connection() {
    let (mac, further) = mac_of_a_further_account_alone();
    let folder = further.places.connection_file.parent().unwrap();
    let of_the_accounts = folder.parent().unwrap();
    for name in [
        "old",
        "0B7C00000000000000000000000000D1",
        "0b7c00000000000000000000000000",
    ] {
        fs::create_dir(of_the_accounts.join(name)).unwrap();
        fs::copy(
            &further.places.connection_file,
            of_the_accounts.join(name).join("vault-key-connection.json"),
        )
        .unwrap();
    }
    fs::remove_dir_all(folder).unwrap();

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.world.prompts().len(), 1);
    assert!(further.was_asked_nothing());
    assert!(mac.was_asked_nothing());
}
