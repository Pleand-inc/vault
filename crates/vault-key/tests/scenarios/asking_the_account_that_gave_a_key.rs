#![cfg(test)]

use crate::key_of_a_device::key_from_a_device;
use crate::mac_of_two_accounts::{
    given, given_by_the_further_account, line_of_a_run_with, mac_of_two_accounts, FurtherAccount,
    LOWER_IDENTIFIER,
};
use crate::run_that_asks::{ConnectedMac, AN_ADDRESS};
use crate::support::{names_in, names_of};
use std::fs::{self, OpenOptions};
use std::io::Write;
use vault_key::protocol::{Act, Names};
use vault_key::record::{By, FirstLine, KeyOfALine, Refusal};

fn assert_the_first_account_is_asked_first(
    mac: &ConnectedMac,
    further: &FurtherAccount,
    names: Names,
) {
    let name = names.name.clone();
    let asked_before = further.server.requests_about_approvals();
    let run = mac.starts_a_run_of(names);
    mac.until_an_approval_of(&[&name]);
    assert_eq!(further.server.requests_about_approvals(), asked_before);
    run.cut();
}

fn assert_the_further_account_is_asked_first(
    mac: &ConnectedMac,
    further: &FurtherAccount,
    names: Names,
) {
    let name = names.name.clone();
    let asked_before = mac.server.requests_about_approvals();
    let run = mac.starts_a_run_of(names);
    further.until_an_approval_of(&[&name]);
    assert_eq!(mac.server.requests_about_approvals(), asked_before);
    run.cut();
}

fn private() -> Names {
    names_of(&["private"])
}

#[test]
fn the_second_run_of_a_key_asks_the_further_account_that_gave_it() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["private"]);
    mac.press_yes_at(&["private"]);
    further.press_yes_at(&["private"]);
    run.ended().succeeded();
    mac.lock();

    assert_the_further_account_is_asked_first(&mac, &further, private());
}

#[test]
fn a_key_that_went_to_the_first_account_is_asked_for_there_the_next_time() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    let run = mac.starts(&["private"]);
    further.has_no_key_at(&["private"]);
    mac.until_an_approval_of(&["private"]);
    mac.press_yes_with(vec![key_from_a_device("private", AN_ADDRESS)]);
    run.ended().succeeded();
    mac.lock();

    assert_the_first_account_is_asked_first(&mac, &further, private());
}

#[test]
fn a_newer_line_without_an_account_leads_to_the_first_one_whichever_way_it_gave_the_key() {
    let (mac, further) = mac_of_two_accounts();
    for by in [By::Device, By::Presence, By::Window, By::Code] {
        mac.has_recorded_a_run_with(given_by_the_further_account("first"));
        mac.has_recorded_a_run_with(given("first", by));

        assert_the_first_account_is_asked_first(&mac, &further, names_of(&["first"]));
    }
}

#[test]
fn a_line_of_another_environment_leads_to_no_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded(&FirstLine {
        environment: Some(String::from("production")),
        ..line_of_a_run_with(given_by_the_further_account("records"))
    });

    assert_the_first_account_is_asked_first(&mac, &further, names_in("staging", &["records"]));
    assert_the_further_account_is_asked_first(&mac, &further, names_in("production", &["records"]));
}

#[test]
fn newer_lines_that_say_nothing_of_an_account_leave_the_one_that_gave_the_key() {
    let of_a_refusal = FirstLine {
        refused: Some(Refusal::DeviceRefused),
        ..line_of_a_run_with(KeyOfALine {
            level: None,
            by: None,
            ..given("private", By::Device)
        })
    };
    let of_an_added_key = line_of_a_run_with(given("private", By::Added));
    let of_a_value = line_of_a_run_with(given("private", By::AddedAsAValue));
    let of_a_standing_address = FirstLine {
        act: Act::Stand,
        ..line_of_a_run_with(given("private", By::Presence))
    };
    for line in [
        of_a_refusal,
        of_an_added_key,
        of_a_value,
        of_a_standing_address,
    ] {
        let (mac, further) = mac_of_two_accounts();
        mac.has_recorded_a_run_with(given_by_the_further_account("private"));
        mac.has_recorded(&line);

        assert_the_further_account_is_asked_first(&mac, &further, private());
    }
}

#[test]
fn of_two_further_accounts_with_the_address_of_the_line_the_lower_identifier_is_asked_first() {
    let (mac, higher) = mac_of_two_accounts();
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));

    assert_the_further_account_is_asked_first(&mac, &lower, private());

    assert!(higher.was_asked_for_no_approval());
}

#[test]
fn a_line_of_an_account_that_is_no_longer_connected_leads_to_no_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    further.is_forgotten();

    assert_the_first_account_is_asked_first(&mac, &further, private());
}

#[test]
fn a_line_that_is_no_json_hides_none_before_it_and_no_record_file_leads_to_no_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    let record_file = mac.world.places().record_file;
    let mut record = OpenOptions::new().append(true).open(&record_file).unwrap();
    record.write_all(b"no JSON\n").unwrap();

    assert_the_further_account_is_asked_first(&mac, &further, private());

    fs::remove_file(record_file).unwrap();
    assert_the_first_account_is_asked_first(&mac, &further, private());
}
