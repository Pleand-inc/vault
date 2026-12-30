#![cfg(test)]

use crate::device_that_answers::value_from_a_device;
use crate::key_of_a_device::{handed_for, key_from_a_device};
use crate::run_that_asks::{ConnectedMac, RunThatGoesOn, EACH_USE};
use crate::server_of_the_tests::Doing;
use crate::standing::standing_of;
use crate::support::{
    names_in, names_of, no_service, request, send, service, when, Got, Recorded, Reply, Service,
};
use std::fs;
use std::path::PathBuf;
use vault_key::client::{self, State};
use vault_key::protocol::Names;

const MINUTES_OF_25_HOURS: u64 = 25 * 60;
const EIGHT_HOURS: &str = r#"{"minutes":480}"#;

#[derive(Clone)]
struct AddressOfARun {
    address: String,
    token: String,
}

struct Command {
    run: RunThatGoesOn,
    at: AddressOfARun,
    end: PathBuf,
}

fn records() -> Names {
    names_in("production", &["records"])
}

fn ok() -> Service {
    service(|_request: &Recorded| Reply::of(200, ""))
}

impl AddressOfARun {
    fn sends(&self) -> Option<Got> {
        let bearer = format!("Bearer {}", self.token);
        let headers = [("host", self.address.as_str()), ("authorization", &bearer)];
        send(&self.address, &request("GET", "/v1/models", &headers))
    }

    fn is_served_by(&self, service: &Service) -> bool {
        let value = format!("Bearer {}", value_from_a_device("records"));
        self.sends().is_some_and(|got| got.status == 200)
            && service.received().header("authorization") == value
    }
}

impl Command {
    fn that_goes_on(mac: &ConnectedMac, names: Names, times: &[(&str, &str)]) -> Self {
        let told = mac.file_of_a_command();
        let end = mac.file_of_a_command();
        let script = format!(
            r#"printf '%s\n' "$ADDRESS" "$TOKEN" > '{told}.part'
mv '{told}.part' '{told}'
while [ -e '{told}' ] && [ ! -e '{end}' ]; do sleep 0.02; done"#,
            told = told.display(),
            end = end.display()
        );
        let run = mac.starts_a_script(names, &script);
        mac.press_yes_that_opens_for(times);
        when(|| told.exists());
        let text = fs::read_to_string(told).unwrap();
        let (address, token) = text.trim_end().split_once('\n').unwrap();
        Self {
            run,
            at: AddressOfARun {
                address: address.strip_prefix("http://").unwrap().to_owned(),
                token: token.to_owned(),
            },
            end,
        }
    }

    fn of_records(mac: &ConnectedMac) -> Self {
        Self::that_goes_on(mac, records(), &[("records", EACH_USE)])
    }

    fn ends(self) {
        fs::write(self.end, "").unwrap();
        self.run.ended().succeeded();
    }
}

#[test]
fn a_key_for_each_use_opens_no_run_beside_the_one_that_asked_and_none_after_it() {
    let mac = ConnectedMac::new();
    let command = Command::of_records(&mac);
    assert_eq!(mac.approvals().len(), 1);

    assert!(mac.asks_a_device_for(records()));
    command.ends();
    assert!(mac.asks_a_device_for(records()));
}

#[test]
fn a_key_for_each_use_serves_the_requests_of_its_command_for_more_than_a_day() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::of_records(&mac);

    for minutes in [0, 20, MINUTES_OF_25_HOURS] {
        mac.world.set_minutes_after_the_start(minutes);
        assert!(command.at.is_served_by(&service), "{minutes}");
    }

    assert_eq!(mac.approvals().len(), 1);
    command.ends();
}

#[test]
fn three_runs_of_a_key_for_each_use_ask_one_after_another() {
    let mac = ConnectedMac::new();
    let runs = [(); 3].map(|()| mac.starts_the_asked_key());

    for _run in &runs {
        mac.press_yes_that_opens_for(&[("records", EACH_USE)]);
    }

    for run in runs {
        run.ended().succeeded();
    }
    assert_eq!(mac.approvals().len(), 3);
}

#[test]
fn a_key_with_minutes_beside_one_for_each_use_opens_the_next_run() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first", "second"]);
    mac.press_yes_that_opens_for(&[("first", EIGHT_HOURS), ("second", EACH_USE)]);
    run.ended().succeeded();

    assert!(!mac.asks_a_device_for(names_of(&["first"])));
    assert!(mac.asks_a_device_for(names_of(&["second"])));
}

fn run_whose_first_key_closed_before_the_press_for_each_use_of_second(
    mac: &ConnectedMac,
) -> RunThatGoesOn {
    mac.world.start_agent(no_service());
    let first = key_from_a_device("first", &mac.address_of_the_keys);
    mac.world.take(vec![handed_for(480, first)]);
    let run = mac.starts(&["first", "second"]);
    mac.until_an_approval_of(&["second"]);
    mac.lock();
    run
}

#[test]
fn a_run_asks_for_a_key_that_closed_meanwhile_and_not_again_for_the_one_for_each_use() {
    let mac = ConnectedMac::new();
    let run = run_whose_first_key_closed_before_the_press_for_each_use_of_second(&mac);

    mac.press_yes_that_opens_for(&[("second", EACH_USE)]);
    mac.until_an_approval_of(&["first"]);
    assert!(!run.started.exists());
    mac.press_yes_that_opens_for(&[("first", EACH_USE)]);

    run.ended().succeeded();
    assert_eq!(mac.server.names_of_each_question(), [["second"], ["first"]]);
}

#[test]
fn a_run_at_the_mac_asks_for_a_presence_for_no_key_that_it_got_for_each_use() {
    let mac = ConnectedMac::new();
    let run = run_whose_first_key_closed_before_the_press_for_each_use_of_second(&mac);
    mac.server.does(|request| {
        if request.method == "POST" {
            Doing::NotReached
        } else {
            Doing::AsAlways
        }
    });

    mac.press_yes_that_opens_for(&[("second", EACH_USE)]);

    run.ended().succeeded();
    let prompts = mac.world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first") && !prompts[0].contains("second"));
}

#[test]
fn the_address_of_a_run_with_a_key_for_each_use_ends_with_its_command() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::of_records(&mac);
    let at = command.at.clone();
    assert!(at.is_served_by(&service));

    command.ends();

    assert!(at.sends().is_none());
    assert!(service.received_nothing());
}

#[test]
fn a_run_with_a_key_for_each_use_ends_with_the_minutes_of_another_of_its_keys() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::that_goes_on(
        &mac,
        names_of(&["first", "second"]),
        &[("first", EIGHT_HOURS), ("second", EACH_USE)],
    );

    mac.world.set_minutes_after_the_start(481);

    assert_eq!(command.at.sends().unwrap().status, 403);
    assert!(service.received_nothing());
    command.ends();
}

#[test]
fn a_lock_ends_a_run_with_a_key_for_each_use() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::of_records(&mac);

    mac.lock();

    assert!(command.at.sends().is_none());
    assert!(service.received_nothing());
    command.ends();
}

#[test]
fn the_state_beside_a_run_with_a_key_for_each_use_alone_tells_no_open_key_and_the_run_goes_on() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::of_records(&mac);

    let state = || client::state(&mac.world.places().socket);

    assert!(matches!(state(), Ok(State::HeldForARunAlone)));
    assert!(command.at.is_served_by(&service));
    command.ends();
    when(|| matches!(state(), Ok(State::Closed)));
}

#[test]
fn a_standing_address_asks_and_asks_again_without_ending_a_run_with_a_key_for_each_use() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let command = Command::of_records(&mac);

    let (_stood, watch) = standing_of(&mac.world, &["first"], &service);
    watch.until_it_stands();
    assert!(command.at.is_served_by(&service));
    mac.world.set_minutes_after_the_start(481);
    watch.until_it_stands();

    assert!(command.at.is_served_by(&service));
    assert_eq!(mac.world.prompts().len(), 2);
    command.ends();
}
