#![cfg(test)]

use crate::device_that_answers::AN_ADDRESS;
use crate::mac_that_follows::{
    keys_of_two_owners, that_changes_by_itself, MacThatFollows, OfAnOwner,
};

fn mac_on_which_two_keys_change_by_themselves() -> MacThatFollows {
    let [first, panel, others @ ..] = keys_of_two_owners(AN_ADDRESS);
    let changing = [first, panel].map(|entry| that_changes_by_itself(&entry));
    MacThatFollows::with_the_keys(&[&changing[..], &others].concat())
}

#[test]
fn an_approved_key_is_open_for_the_period_of_its_owner_and_opens_no_other_one() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_important(1, "hour"));
    mac.asks_for_a_presence_for("first");
    mac.is_after(10);
    mac.asks_for_a_presence_for("panel");

    mac.is_after(15);
    mac.asks_for_a_presence_for("board");
    mac.is_after(10 + 59);
    mac.asks_nobody_for(&["panel"]);
    mac.is_after(10 + 61);
    mac.asks_for_a_presence_for("panel");
}

#[test]
fn approved_keys_of_two_owners_are_open_for_the_period_of_each() {
    let mac = MacThatFollows::new();
    mac.follows(
        &OfAnOwner::with_important(1, "hour"),
        &OfAnOwner::with_important(5, "minute"),
    );
    mac.asks_for_a_presence_for("first");
    mac.asks_for_a_presence_for("panel");
    mac.asks_for_a_presence_for("site");

    mac.is_after(6);

    mac.asks_nobody_for(&["panel"]);
    mac.asks_for_a_presence_for("site");
}

#[test]
fn an_approved_key_outlives_the_usual_keys() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(1, "hour").and_important(1, "day"));
    mac.asks_for_a_presence_for("panel");

    mac.is_after(23 * 60);
    mac.asks_nobody_for(&["panel"]);
    mac.is_after(25 * 60);
    mac.asks_for_a_presence_for("panel");
}

#[test]
fn an_approval_moves_the_end_of_no_usual_key() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(1, "hour"));
    mac.asks_for_a_presence_for("first");
    mac.is_after(30);
    mac.asks_for_a_presence_for("panel");

    mac.is_after(61);

    mac.asks_for_a_presence_for("first");
}

#[test]
fn a_key_for_each_use_is_asked_for_beside_and_after_the_run_that_it_was_opened_for() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_each_use());
    mac.asks_for_a_presence_for("first");
    let command = mac.starts_a_command_with(&["panel"]);
    assert_eq!(mac.world().prompts().len(), 2);

    mac.asks_for_a_presence_for("panel");
    command.ends();
    mac.asks_for_a_presence_for("panel");
}

#[test]
fn the_presence_that_opens_the_keys_opens_one_for_each_use_for_its_run_alone() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_each_use());
    mac.asks_for_a_presence_for("panel");

    mac.asks_nobody_for(&["first"]);
    mac.asks_for_a_presence_for("panel");
}

#[test]
fn each_use_for_one_owner_leaves_the_period_of_the_other() {
    let mac = MacThatFollows::new();
    mac.follows(
        &OfAnOwner::with_important(1, "hour"),
        &OfAnOwner::with_each_use(),
    );
    mac.asks_for_a_presence_for("first");
    mac.asks_for_a_presence_for("site");
    mac.asks_for_a_presence_for("panel");

    mac.asks_for_a_presence_for("site");
    mac.asks_nobody_for(&["panel"]);
}

#[test]
fn a_code_opens_each_asked_key_for_the_period_of_its_owner() {
    let mac = MacThatFollows::new();
    mac.follows(
        &OfAnOwner::with_important(1, "hour"),
        &OfAnOwner::with_important(2, "hour"),
    );
    mac.takes_a_code();

    mac.is_after(59);
    mac.asks_nobody_for(&["panel"]);
    mac.asks_nobody_for(&["board"]);
    mac.is_after(61);
    mac.needs_a_new_code_for("panel");
    mac.needs_a_new_code_for("board");
    mac.asks_nobody_for(&["site"]);
}

#[test]
fn an_asked_key_of_a_code_asks_for_a_presence_once_no_usual_key_is_open() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(1, "hour"));
    mac.takes_a_code();
    let command = mac.starts_a_command_with(&["first"]);

    mac.is_after(120);

    mac.asks_for_a_presence_for("panel");
    command.ends();
}

#[test]
fn a_code_opens_a_key_for_each_use_for_15_minutes() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_each_use());
    mac.takes_a_code();

    for minutes in [5, 14] {
        mac.is_after(minutes);
        mac.asks_nobody_for(&["panel"]);
    }
    mac.is_after(16);
    mac.needs_a_new_code_for("panel");
}

#[test]
fn an_asked_key_asks_for_a_presence_after_one_that_followed_a_code() {
    let mac = MacThatFollows::new();
    mac.company_follows(&OfAnOwner::with_usual(1, "hour"));
    mac.takes_a_code();
    mac.is_after(120);
    mac.asks_for_a_presence_for("ledger");

    mac.asks_for_a_presence_for("panel");
}

#[test]
fn a_key_that_changes_by_itself_is_open_for_7_days_at_the_most() {
    let mac = mac_on_which_two_keys_change_by_themselves();
    mac.both_follow(&OfAnOwner::with_usual(30, "day").and_important(30, "day"));

    mac.takes_a_code();

    assert_eq!(
        mac.words(),
        [
            "first 키가 2027-01-22 08:00 까지 열려 있습니다.",
            "meter, ledger 키가 2027-02-14 08:00 까지 열려 있습니다.",
            "panel 키가 2027-01-22 08:00 까지 열려 있습니다.",
            "board, site 키가 2027-02-14 08:00 까지 열려 있습니다."
        ]
    );
}

#[test]
fn a_presence_opens_a_key_that_changes_by_itself_for_7_days_at_the_most() {
    let mac = mac_on_which_two_keys_change_by_themselves();
    mac.person_follows(&OfAnOwner::with_important(30, "day"));
    mac.asks_for_a_presence_for("panel");

    mac.is_after_days(6);
    mac.asks_nobody_for(&["panel"]);
    mac.is_after_days(8);
    mac.asks_for_a_presence_for("panel");
}

#[test]
fn a_key_that_changes_by_itself_keeps_a_period_that_is_shorter() {
    let mac = mac_on_which_two_keys_change_by_themselves();
    mac.both_follow(&OfAnOwner::with_each_use().and_usual(24, "hour"));

    mac.takes_a_code();

    assert_eq!(
        mac.words(),
        [
            "키가 2027-01-16 08:00 까지 열려 있습니다.",
            "중요한 키는 08:15 까지 열려 있습니다."
        ]
    );
}
