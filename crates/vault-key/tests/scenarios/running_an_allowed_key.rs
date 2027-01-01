#![cfg(test)]

use crate::asking_that_goes_on::PAGE;
use crate::command_that_goes_on::{AddressOfARun, Command};
use crate::device_that_answers::value_from_a_device;
use crate::file_of_the_added_keys::labels_in;
use crate::key_of_a_device::{handed_for, key_from_a_device};
use crate::mac_of_two_accounts::{
    given, line_of_a_run_with, mac_of_a_further_account_alone, mac_of_two_accounts,
    value_in_the_further_account, ADDRESS_OF_THE_PERSON, IDENTIFIER, LOWER_IDENTIFIER,
};
use crate::mac_with_added_keys::bearer;
use crate::permissions_of_a_mac::value_that_is_allowed;
use crate::run_that_asks::{ConnectedMac, LINE_OF_AN_ENDED_CONNECTION};
use crate::server_of_approvals::Done;
use crate::server_of_the_tests::Kept;
use crate::support::{names_of, no_service, service, Recorded, Reply, Service};
use std::fs;
use std::path::Path;
use std::time::Duration;
use vault_key::added_keys::Fields;
use vault_key::adding::{AddedKeysHere, Adder};
use vault_key::client::{self, State};
use vault_key::keys::label_of;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::protocol::{Act, Answer, Ask};
use vault_key::record::{By, KeyOfALine};

const MINUTES_OF_25_HOURS: u64 = 25 * 60;
const KEYS_OF_MORE_THAN_ONE_QUESTION: usize = 60;

pub fn ok() -> Service {
    service(|_request: &Recorded| Reply::of(200, ""))
}

impl AddressOfARun {
    pub fn sends_with(&self, value: &str, service: &Service) {
        assert_eq!(self.sends().unwrap().status, 200);
        assert_eq!(
            service.received().header("authorization"),
            format!("Bearer {value}")
        );
    }
}

impl ConnectedMac {
    pub fn goes_on_with(&self, names: &[&str]) -> Command {
        Command::started_after(|_mac| {}, (self, names_of(names)))
    }

    pub fn adds_the_key(&self, fields: &Fields, value: &str) {
        let places = self.world.places();
        let adder = Adder {
            keys: AddedKeysHere {
                file: places.added_keys_file,
                record_file: places.record_file,
                now: self.world.now(),
                program: None,
            },
            helper: self.screen.presence(),
            offer: None,
        };
        adder.add(fields, &mut value.as_bytes()).unwrap();
        assert!(labels_in(&self.world.places().added_keys_file)
            .contains(&label_of(&fields.name, fields.environment.as_deref())));
    }

    fn adds(&self, name: &str, value: &str) {
        self.adds_the_key(&bearer(name, &self.address_of_the_keys), value);
    }

    fn holds_open(&self, name: &str) {
        self.world.start_agent(no_service());
        let key = key_from_a_device(name, &self.address_of_the_keys);
        self.world.take(vec![handed_for(480, key)]);
    }

    pub fn keys_of_the_last_line(&self) -> Vec<KeyOfALine> {
        self.world.first_lines().pop().unwrap().keys
    }
}

#[test]
fn a_run_of_an_allowed_key_asks_nobody_and_sends_its_value() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");

    let command = mac.goes_on_with(&["first"]);

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
    assert!(mac.approvals().is_empty());
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(mac.keys_of_the_last_line(), [given("first", By::Allowed)]);
}

#[test]
fn a_run_asks_a_device_for_the_key_that_is_not_allowed_alone() {
    let mac = ConnectedMac::new();
    mac.may_use("first");

    let run = mac.starts(&["first", "second"]);
    mac.press_yes_at(&["second"]);

    run.ended().succeeded();
    assert_eq!(mac.server.names_of_each_question(), [["second"]]);
    assert_eq!(
        mac.keys_of_the_last_line(),
        [given("first", By::Allowed), given("second", By::Device)]
    );
}

#[test]
fn a_run_of_an_open_key_looks_for_no_permission() {
    let mac = ConnectedMac::new();
    mac.is_given(&["first"]);
    mac.may_use("first");
    let requests = mac.server.requests();

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.server.requests(), requests);
}

#[test]
fn a_run_takes_an_added_key_before_an_allowed_one() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    mac.adds("first", "the-added-value");

    let command = mac.goes_on_with(&["first"]);

    command.at.sends_with("the-added-value", &service);
    command.ends();
    assert!(mac.was_asked_nothing());
}

#[test]
fn a_run_of_an_allowed_key_starts_while_another_waits_for_its_approval() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    let waits = mac.starts(&["second"]);
    mac.until_an_approval_of(&["second"]);

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.names_that_wait(), ["second"]);
    waits.cut();
}

#[test]
fn a_run_that_waits_looks_for_no_permission_that_came_meanwhile() {
    let mac = ConnectedMac::new();
    let waits = mac.starts(&["second"]);
    mac.until_an_approval_of(&["second"]);
    mac.may_use("second");

    mac.starts(&["second"]).ended().succeeded();

    assert!(waits.goes_on());
    assert_eq!(mac.names_that_wait(), ["second"]);
    waits.cut();
}

#[test]
fn a_run_that_would_ask_at_the_mac_first_takes_an_allowed_key_without_a_presence() {
    let (mac, further) = mac_of_a_further_account_alone();
    further.allows("private");
    mac.has_recorded(&line_of_a_run_with(given("private", By::Presence)));

    mac.starts(&["private"]).ended().succeeded();

    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

fn is_refused_alike_with_a_permission(names: &[&str], faults: impl Fn(&ConnectedMac)) {
    let refused = |is_allowed: bool| {
        let mac = ConnectedMac::new();
        if is_allowed {
            mac.may_use("first");
        }
        faults(&mac);
        let ended = mac.starts(names).ended();
        assert!(!ended.started.exists());
        assert!(mac.was_asked_nothing());
        let words: Vec<_> = mac
            .world
            .first_lines()
            .into_iter()
            .map(|line| line.refused)
            .collect();
        let folder = mac.world.folder.display().to_string();
        let message = ended.status.unwrap_err().replace(&folder, "");
        (message, words)
    };
    assert_eq!(refused(true), refused(false));
}

#[test]
fn a_run_that_is_refused_before_it_asks_looks_for_no_permission() {
    for settings in [r#"{"keyMinutes":0}"#, r#"{"askedMinutes":0}"#] {
        is_refused_alike_with_a_permission(&["first"], |mac| {
            mac.world.write_the_settings(settings);
        });
    }
    is_refused_alike_with_a_permission(&["first", "first"], |_mac| {});
    is_refused_alike_with_a_permission(&["first", "second", "third"], |mac| {
        mac.holds_open("second");
        let elsewhere = key_from_a_device("third", "https://localhost:2/");
        mac.world.take(vec![handed_for(480, elsewhere)]);
    });
    is_refused_alike_with_a_permission(&["first"], |mac| {
        fs::create_dir(mac.world.places().record_file).unwrap();
    });
}

#[test]
fn a_run_of_more_allowed_keys_than_one_question_holds_asks_nobody() {
    let mac = ConnectedMac::new();
    let names: Vec<String> = (0..KEYS_OF_MORE_THAN_ONE_QUESTION)
        .map(|number| format!("{number:064}"))
        .collect();
    let names: Vec<&str> = names.iter().map(String::as_str).collect();
    for name in &names {
        mac.may_use(name);
    }

    mac.starts(&names).ended().succeeded();

    assert!(mac.approvals().is_empty());
}

#[test]
fn a_run_takes_the_key_of_the_first_account_and_asks_no_other() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let further = mac.is_connected_to(IDENTIFIER);
    mac.may_use("first");
    further.allows("first");

    let command = mac.goes_on_with(&["first"]);

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
    assert!(further.was_asked_nothing());
}

#[test]
fn a_run_looks_in_the_further_account_for_the_key_that_it_did_not_find_alone() {
    let (mac, further) = mac_of_two_accounts();
    mac.may_use("first");
    further.allows("first");
    further.allows("private");

    mac.starts(&["first", "private"]).ended().succeeded();

    assert_eq!(further.server.copies_that_were_read(), 1);
    assert_eq!(mac.server.count_of("POST"), 0);
    assert_eq!(further.server.count_of("POST"), 0);
    let of_the_further_account = KeyOfALine {
        account: Some(ADDRESS_OF_THE_PERSON.to_owned()),
        ..given("private", By::Allowed)
    };
    assert_eq!(
        mac.keys_of_the_last_line(),
        [given("first", By::Allowed), of_the_further_account]
    );
}

#[test]
fn a_run_takes_the_key_of_the_further_account_with_the_lower_identifier() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let higher = mac.is_connected_to(IDENTIFIER);
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);
    higher.server.allow(KeyOfADevice {
        password: String::from("the-value-of-the-higher").into(),
        ..higher.key("private")
    });
    lower.allows("private");

    let command = mac.goes_on_with(&["private"]);

    command
        .at
        .sends_with(&value_in_the_further_account("private"), &service);
    command.ends();
}

#[test]
fn a_command_uses_its_key_after_the_permission_ended_and_the_next_run_asks() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    let command = mac.goes_on_with(&["first"]);

    mac.server.with(|kept| kept.allowed.clear());

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    assert!(mac.asks_a_device_for(names_of(&["first"])));
    command.ends();
}

#[test]
fn a_command_uses_the_value_of_its_start_and_the_next_run_the_new_one() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    let earlier = mac.goes_on_with(&["first"]);
    let next = KeyOfADevice {
        password: String::from("the-next-value").into(),
        ..mac.key_that_is_allowed("first")
    };

    mac.server.with(move |kept| kept.seal_again(&next));
    let later = mac.goes_on_with(&["first"]);

    earlier
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    later.at.sends_with("the-next-value", &service);
    earlier.ends();
    later.ends();
}

#[test]
fn a_command_uses_an_allowed_key_for_more_than_a_day() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    let command = mac.goes_on_with(&["first"]);

    mac.world.set_minutes_after_the_start(MINUTES_OF_25_HOURS);

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
}

pub fn files_under(folder: &Path) -> Vec<Vec<u8>> {
    fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .flat_map(|path| {
            if path.is_dir() {
                files_under(&path)
            } else if path.is_file() {
                vec![fs::read(path).unwrap()]
            } else {
                Vec::new()
            }
        })
        .collect()
}

fn no_file_holds(mac: &ConnectedMac, secrets: &[String]) {
    let files = files_under(&mac.world.folder);
    assert_ne!(files.len(), 0);
    for secret in secrets {
        let is_held = files.iter().any(|file| {
            file.windows(secret.len())
                .any(|part| part == secret.as_bytes())
        });
        assert!(!is_held, "{secret}");
    }
}

#[test]
fn no_file_holds_an_allowed_key_while_its_command_goes_on_and_after_it() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    let secrets = mac.server.with(|kept| {
        let sent = kept.allowed[0].with_its_copy();
        let parts: Vec<String> = sent.split('"').map(str::to_owned).collect();
        let after = |name: &str| {
            let place = parts.iter().position(|part| part == name).unwrap();
            parts[place + 2].clone()
        };
        vec![
            after("description"),
            after("sealedKey"),
            value_that_is_allowed("first"),
        ]
    });
    let command = mac.goes_on_with(&["first"]);

    no_file_holds(&mac, &secrets);
    command.ends();
    no_file_holds(&mac, &secrets);
}

#[test]
fn a_lock_ends_a_run_that_also_names_an_open_key_as_a_run_of_that_key_alone() {
    for names in [vec!["first", "second"], vec!["second"]] {
        let service = ok();
        let mac = ConnectedMac::for_the(&service);
        mac.may_use("first");
        mac.holds_open("second");
        let command = mac.goes_on_with(&names);

        mac.lock();

        assert!(command.at.sends().is_none_or(|got| got.status != 200));
        assert!(service.received_nothing());
        command.ends();
    }
}

#[test]
fn a_lock_leaves_a_run_of_an_allowed_and_an_added_key_alone() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    mac.adds("fresh", "the-added-value");
    mac.holds_open("second");
    let command = mac.goes_on_with(&["first", "fresh"]);

    mac.lock();

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
}

#[test]
fn the_keys_are_closed_while_a_run_of_an_allowed_key_goes_on() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    let command = mac.goes_on_with(&["first"]);

    let state = client::state(&mac.world.places().socket).unwrap();

    assert!(matches!(state, State::Closed));
    command.ends();
}

#[test]
fn an_opening_for_a_standing_address_looks_for_no_permission() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.world.start_agent(no_service());
    let opening = Ask::OpenFor {
        act: Act::Stand,
        names: names_of(&["first"]),
        program: None,
    };

    assert_eq!(mac.world.ask(&opening), Answer::Opened);

    assert_eq!(mac.world.prompts().len(), 1);
    assert!(mac.was_asked_nothing());
}

#[test]
fn an_asking_for_a_login_looks_for_no_permission() {
    let mac = ConnectedMac::new();
    mac.may_use("first");

    mac.asks_a_device_for_the_login_of(PAGE);

    assert_eq!(mac.server.requests()[0], "POST /api/approvals");
    assert_eq!(mac.server.looks_for_permissions(), 0);
}

fn ends_the_connection_once_it_is_asked_again(is_allowed: bool) {
    let mac = ConnectedMac::new();
    if is_allowed {
        mac.may_use("first");
    }
    mac.server.with(move |kept| {
        kept.does = Box::new(move |kept: &mut Kept, request: &Recorded, address: &str| {
            let reply = kept.reply_to(request, address);
            kept.device_is_ended = true;
            Some(Done {
                reply: Some(reply),
                after: Duration::ZERO,
                keeps_the_connection: true,
            })
        });
    });

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_AN_ENDED_CONNECTION]);
    assert_eq!(mac.world.prompts().len(), 1);
    assert!(!mac.is_connected());
}

#[test]
fn a_run_whose_asking_device_ended_after_the_look_began_asks_at_the_mac() {
    ends_the_connection_once_it_is_asked_again(false);
    ends_the_connection_once_it_is_asked_again(true);
}

#[test]
fn a_run_on_a_mac_whose_clock_is_off_reads_the_copy_with_the_time_of_the_server() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server
        .with(|kept| kept.is_behind_by = Duration::from_secs(600));

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.server.looks_for_permissions(), 2);
    assert_eq!(mac.server.copies_that_were_read(), 1);
    let statuses = mac.server.with(|kept| {
        kept.received
            .iter()
            .map(|received| received.status)
            .collect::<Vec<_>>()
    });
    assert_eq!(statuses, [Some(401), Some(200), Some(200)]);
}

#[test]
fn a_run_ends_at_a_screen_that_is_locked_before_or_during_its_look() {
    for (uses_before_the_lock, requests) in [(0, 0), (1, 0), (2, 1), (3, 2)] {
        let mac = ConnectedMac::new();
        mac.may_use("first");
        mac.screen.locks_after(uses_before_the_lock);

        let ended = mac.starts(&["first"]).ended();

        assert!(ended.status.unwrap_err().contains("화면이 잠겨"));
        assert!(!ended.started.exists());
        assert_eq!(mac.server.requests().len(), requests);
        assert!(mac.is_connected());
    }
}

#[test]
fn a_run_with_a_key_of_a_device_beside_an_allowed_one_sends_the_first_of_them() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("second");
    let command = Command::started_after(
        |mac| mac.press_yes_at(&["first"]),
        (&mac, names_of(&["first", "second"])),
    );

    command
        .at
        .sends_with(&value_from_a_device("first"), &service);
    command.ends();
}

#[test]
fn the_server_is_asked_for_no_copy_of_a_key_that_the_run_does_not_name() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("other");

    mac.starts(&["first"]).ended().succeeded();

    assert_eq!(mac.server.copies_that_were_read(), 1);
}
