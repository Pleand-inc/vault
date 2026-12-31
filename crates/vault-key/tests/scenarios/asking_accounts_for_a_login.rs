#![cfg(test)]

use crate::asking_that_goes_on::{answer_with_the_login_at, AskingThatGoesOn, PAGE};
use crate::mac_of_two_accounts::{
    mac_of_two_accounts, FurtherAccount, ADDRESS_OF_THE_PERSON, LOWER_IDENTIFIER,
};
use crate::run_that_asks::{ConnectedMac, LINE_OF_ANOTHER_RUN};
use crate::server_of_the_tests::{Doing, ServerOfTheTests};
use vault_key::record::{By, LineOfALogin};

const ANOTHER_PAGE: &str = "https://bank.example.com";

fn has_no_login_at(server: &ServerOfTheTests, page: &str) {
    server.until_an_approval_of(&[page]);
    server.with(|kept| kept.answer_with(r#"{"notGiven":"no-login"}"#));
}

fn gives_the_login_at(server: &ServerOfTheTests, page: &str) {
    server.until_an_approval_of(&[page]);
    let answer = answer_with_the_login_at(page);
    server.with(move |kept| kept.answer_with(&answer));
}

fn is_given_by_the_further_account((mac, further): (&ConnectedMac, &FurtherAccount), page: &str) {
    let asking = mac.presses_the_icon_on(page);
    has_no_login_at(&mac.server, page);
    gives_the_login_at(&further.server, page);
    asking.ended().assert_it_gave_the_login();
}

fn asking_that_waits_for(
    server: &ServerOfTheTests,
    (mac, page): (&ConnectedMac, &str),
) -> AskingThatGoesOn {
    let asking = mac.presses_the_icon_on(page);
    server.until_an_approval_of(&[page]);
    asking
}

#[test]
fn an_asking_goes_to_the_further_account_after_the_first_one_answered_that_it_has_no_login() {
    let (mac, further) = mac_of_two_accounts();
    let asking = asking_that_waits_for(&mac.server, (&mac, PAGE));
    assert!(further.was_asked_nothing());

    has_no_login_at(&mac.server, PAGE);
    gives_the_login_at(&further.server, PAGE);

    asking.ended().assert_it_gave_the_login();
    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(further.server.count_of("POST"), 1);
}

#[test]
fn an_asking_goes_through_two_further_accounts_by_their_identifiers_and_ends_after_the_last() {
    let (mac, higher) = mac_of_two_accounts();
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);
    let asking = mac.presses_the_icon_on(PAGE);

    has_no_login_at(&mac.server, PAGE);
    lower.until_an_approval_of(&[PAGE]);
    assert!(higher.was_asked_nothing());
    has_no_login_at(&lower.server, PAGE);
    has_no_login_at(&higher.server, PAGE);

    asking.ended().assert_it_ended_with("device-cannot-give");
    for server in [&mac.server, &lower.server, &higher.server] {
        assert_eq!(server.count_of("POST"), 1);
    }
}

#[test]
fn an_asking_whose_first_question_gets_no_answer_of_a_device_asks_no_other_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.server.does(|_request| Doing::NotReached);

    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_ended_with("server-not-reached");

    mac.server.does(|_request| Doing::AsAlways);
    mac.server.with(|kept| kept.device_is_ended = true);
    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_ended_with("not-connected");
    assert!(further.was_asked_nothing());
    assert_eq!((mac.is_connected(), further.is_connected()), (false, true));
}

#[test]
fn an_asking_whose_further_account_ended_its_device_takes_that_connection_away_alone() {
    let (mac, further) = mac_of_two_accounts();
    is_given_by_the_further_account((&mac, &further), PAGE);
    mac.lock();
    further.server.with(|kept| kept.device_is_ended = true);

    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_ended_with("not-connected");

    assert_eq!((mac.is_connected(), further.is_connected()), (true, false));
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn an_asking_that_the_first_account_refused_asks_no_other() {
    let (mac, further) = mac_of_two_accounts();
    let asking = mac.presses_the_icon_on(PAGE);

    mac.press_no_at(&[PAGE]);

    asking.ended().assert_it_ended_with("device-refused");
    assert!(further.was_asked_nothing());
}

#[test]
fn an_asking_goes_first_to_the_further_account_that_gave_a_login_for_the_origin() {
    for it_was_given_again_while_it_was_held in [false, true] {
        let (mac, further) = mac_of_two_accounts();
        is_given_by_the_further_account((&mac, &further), PAGE);
        if it_was_given_again_while_it_was_held {
            mac.presses_the_icon_on(PAGE)
                .ended()
                .assert_it_gave_the_login();
        }
        mac.lock();
        let asked_of_the_first = mac.server.requests();

        asking_that_waits_for(&further.server, (&mac, PAGE)).withdrawn();

        assert_eq!(mac.server.requests(), asked_of_the_first);
    }
}

#[test]
fn an_asking_goes_first_to_the_first_account_when_it_gave_the_last_login_for_the_origin() {
    let (mac, further) = mac_of_two_accounts();
    is_given_by_the_further_account((&mac, &further), PAGE);
    mac.lock();
    let asking = mac.presses_the_icon_on(PAGE);
    has_no_login_at(&further.server, PAGE);
    gives_the_login_at(&mac.server, PAGE);
    asking.ended().assert_it_gave_the_login();
    mac.lock();
    let asked_of_the_further = further.server.requests();

    for page in [PAGE, ANOTHER_PAGE] {
        asking_that_waits_for(&mac.server, (&mac, page)).withdrawn();
    }

    assert_eq!(further.server.requests(), asked_of_the_further);
}

#[test]
fn an_asking_goes_first_to_the_lower_of_two_further_accounts_with_the_address_of_the_line() {
    let (mac, higher) = mac_of_two_accounts();
    is_given_by_the_further_account((&mac, &higher), PAGE);
    mac.lock();
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);

    asking_that_waits_for(&lower.server, (&mac, PAGE)).withdrawn();

    assert_eq!(higher.server.count_of("POST"), 1);
}

#[test]
fn an_asking_goes_to_the_first_account_when_the_one_of_the_line_is_no_longer_connected() {
    let (mac, further) = mac_of_two_accounts();
    is_given_by_the_further_account((&mac, &further), PAGE);
    further.is_forgotten();

    asking_that_waits_for(&mac.server, (&mac, PAGE)).withdrawn();
}

#[test]
fn an_asking_keeps_its_turn_from_one_account_to_the_next() {
    let (mac, further) = mac_of_two_accounts();
    let asking = asking_that_waits_for(&mac.server, (&mac, PAGE));
    let mut run = mac.starts(&["first"]);
    run.until_it_told(LINE_OF_ANOTHER_RUN);

    has_no_login_at(&mac.server, PAGE);
    further.until_an_approval_of(&[PAGE]);
    assert_eq!(mac.server.count_of("POST"), 1);
    gives_the_login_at(&further.server, PAGE);

    asking.ended().assert_it_gave_the_login();
    mac.press_yes_at(&["first"]);
    run.ended().succeeded();
}

#[test]
fn the_line_of_a_login_names_the_further_account_that_gave_it_and_no_other_line_names_one() {
    let (mac, further) = mac_of_two_accounts();
    mac.is_given_the_login_for(ANOTHER_PAGE);
    is_given_by_the_further_account((&mac, &further), PAGE);
    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_gave_the_login();

    let named = |line: LineOfALogin| (line.page, line.by, line.account);
    let lines: Vec<_> = mac.world.lines_of_logins().into_iter().map(named).collect();
    assert_eq!(
        lines,
        [
            (ANOTHER_PAGE.to_owned(), Some(By::Device), None),
            (
                PAGE.to_owned(),
                Some(By::Device),
                Some(ADDRESS_OF_THE_PERSON.to_owned())
            ),
            (PAGE.to_owned(), Some(By::Held), None),
        ]
    );
}

#[test]
fn a_held_login_is_given_while_the_account_that_gave_it_is_connected_whatever_the_other_is() {
    let (mac, further) = mac_of_two_accounts();
    mac.is_given_the_login_for(ANOTHER_PAGE);
    is_given_by_the_further_account((&mac, &further), PAGE);
    mac.fills_without_a_device(PAGE);

    further.is_forgotten();

    mac.fills_without_a_device(ANOTHER_PAGE);
    asking_that_waits_for(&mac.server, (&mac, PAGE)).withdrawn();
}
