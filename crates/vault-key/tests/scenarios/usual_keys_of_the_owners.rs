#![cfg(test)]

use crate::mac_that_follows::{keys_of_two_owners, ok_of_the_service, MacThatFollows, OfAnOwner};
use crate::support::{entries_of, service, value_of};

type Opening = fn(&MacThatFollows);

const EACH_OPENING: [Opening; 2] = [MacThatFollows::takes_a_code, |mac| {
    mac.asks_for_a_presence_for("first");
}];

#[test]
fn a_usual_key_is_open_for_the_days_of_its_owner() {
    for opens in EACH_OPENING {
        let mac = MacThatFollows::new();
        mac.person_follows(&OfAnOwner::with_usual(30, "day"));
        opens(&mac);

        mac.is_after_days(29);
        mac.asks_nobody_for(&["first"]);
        mac.is_after_days(31);
        mac.asks_for_a_presence_for("first");
    }
}

#[test]
fn a_usual_key_of_another_owner_ends_by_itself() {
    let mac = MacThatFollows::new();
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.asks_for_a_presence_for("first");

    mac.is_after(59);
    mac.asks_nobody_for(&["ledger"]);
    mac.asks_nobody_for(&["first"]);
    mac.is_after(61);
    mac.asks_for_a_presence_that_is_refused("ledger");
    mac.asks_nobody_for(&["first"]);
}

#[test]
fn a_copy_that_comes_later_moves_the_end_of_no_open_key() {
    let mac = MacThatFollows::new();
    mac.takes_a_code();
    mac.person_follows(&OfAnOwner::with_usual(1, "hour"));

    mac.is_after(120);
    mac.asks_nobody_for(&["first"]);
    mac.locks_its_keys();
    mac.takes_a_code();
    mac.person_follows(&OfAnOwner::with_usual(30, "day"));

    mac.is_after(120 + 61);
    mac.asks_for_a_presence_for("first");
}

#[test]
fn a_usual_key_that_ended_is_asked_for_beside_keys_that_are_open() {
    for opens in EACH_OPENING {
        let mac = MacThatFollows::new();
        mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
        opens(&mac);

        mac.is_after(120);

        mac.asks_for_a_presence_for("ledger");
    }
}

#[test]
fn one_presence_approves_the_asked_key_of_a_run_and_opens_the_usual_one_that_ended() {
    let mac = MacThatFollows::new();
    mac.follows(
        &OfAnOwner::with_important(1, "day"),
        &OfAnOwner::with_usual(1, "hour"),
    );
    mac.asks_for_a_presence_for("first");

    mac.is_after(120);
    mac.asks_for_a_presence_that_names("panel", &["panel", "ledger"]);
    mac.is_after(240);
    let prompts = mac.prompts_of_a_run(&["panel", "ledger"]);

    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("ledger") && !prompts[0].contains("panel"));
}

#[test]
fn a_run_that_reaches_its_server_asks_a_device_for_the_usual_key_that_ended_alone() {
    let mac = MacThatFollows::new();
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.takes_a_code();
    mac.reaches_its_server();

    mac.is_after(61);
    let run = mac.mac.starts(&["first", "ledger"]);
    mac.mac.answer_at(
        &["ledger"],
        r#"{"keys":[{"name":"ledger","level":"open","kind":"key","url":"https://localhost:1/","scheme":"bearer","password":"5ecret5ecret","opensFor":{"minutes":60}}]}"#,
    );
    run.ended().succeeded();

    assert_eq!(mac.mac.server.names_of_each_question(), [["ledger"]]);
    mac.asks_nobody_for(&["first"]);
    assert_eq!(mac.world().prompts(), Vec::<String>::new());
}

#[test]
fn the_presence_for_a_usual_key_that_ended_opens_the_others_anew() {
    let mac = MacThatFollows::new();
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.asks_for_a_presence_for("first");
    mac.is_after(120);
    mac.asks_for_a_presence_for("ledger");

    mac.is_after(9 * 60);
    mac.asks_nobody_for(&["first"]);
    mac.is_after(11 * 60);
    mac.asks_for_a_presence_for("first");
}

#[test]
fn the_presence_for_a_usual_key_that_ended_moves_the_end_of_no_asked_key() {
    let presence_for_panel: Opening = |mac| mac.asks_for_a_presence_for("panel");
    for opens in [presence_for_panel, MacThatFollows::takes_a_code] {
        let mac = MacThatFollows::new();
        mac.person_follows(&OfAnOwner::with_usual(1, "hour").and_important(1, "day"));
        opens(&mac);
        mac.is_after(120);
        mac.asks_for_a_presence_for("first");

        mac.is_after(23 * 60);
        mac.asks_nobody_for(&["panel"]);
        mac.is_after(25 * 60);
        mac.asks_for_a_presence_for("panel");
    }
}

#[test]
fn the_presence_for_a_usual_key_that_ended_reads_the_file_of_the_vault_again() {
    let service = service(ok_of_the_service);
    let mac = MacThatFollows::for_the(&service);
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.asks_for_a_presence_for("first");
    let of_the_new_value = |entry: &String| entry.replace(&value_of("first"), &value_of("changed"));
    let entries = keys_of_two_owners(&service.address("/v1/"))
        .each_ref()
        .map(of_the_new_value);
    mac.world().write_vault(&entries_of(&entries));

    mac.is_after(120);
    mac.asks_for_a_presence_for("ledger");
    let command = mac.starts_a_command_with(&["first"]);

    assert_eq!(command.at.sends().unwrap().status, 200);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("changed"))
    );
    command.ends();
}
