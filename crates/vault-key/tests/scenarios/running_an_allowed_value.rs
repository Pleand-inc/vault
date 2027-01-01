#![cfg(test)]

use crate::device_that_answers::key_from_a_device;
use crate::mac_of_two_accounts::{given, FurtherAccount, ADDRESS_OF_THE_PERSON, IDENTIFIER};
use crate::mac_with_added_keys::{a_value, order_of_a_value};
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_key::files_under;
use crate::server_of_the_tests::{Doing, ServerOfTheTests};
use crate::support::{asker_in, names_in, names_of, parts_in, SurroundingsOfARun};
use crate::support::{Recorded, Reply};
use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::Path;
use std::process::Command;
use std::sync::mpsc;
use vault_key::added_run::{Failure, Refused, Runner};
use vault_key::asking::AskerOfARun;
use vault_key::asking_a_device::Asker;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::protocol::Names;
use vault_key::record::{By, KeyOfALine};
use vault_key::sender::Sender;

const LINE_OF_THE_KEPT_DATABASE: &str =
    "서버에 연결하지 못해 이 컴퓨터에 보관한 키를 씁니다: database";
const MINUTES_OF_A_DAY: u64 = 24 * 60;

pub struct EndedRunOfAValue {
    pub status: Result<u8, Failure>,
    pub lines: Vec<String>,
    pub seen: Option<String>,
}

impl EndedRunOfAValue {
    pub fn gave(&self, value: &str) {
        assert_eq!(self.seen.as_deref(), Some(value));
        assert!(matches!(self.status, Ok(0)));
    }

    pub fn refusal(&self) -> &Refused {
        assert_eq!(self.seen, None);
        match &self.status {
            Err(Failure::Refused(refused)) => refused,
            other => panic!("{other:?} is no refusal"),
        }
    }
}

pub fn a_value_of_a_device(name: &str, value: &str) -> KeyOfADevice {
    KeyOfADevice {
        scheme: String::from("variable"),
        password: value.to_owned().into(),
        ..key_from_a_device(name, "")
    }
}

pub fn in_the_environment(environment: &str, key: KeyOfADevice) -> KeyOfADevice {
    KeyOfADevice {
        environment: Some(environment.to_owned()),
        ..key
    }
}

impl ServerOfTheTests {
    pub fn answers_nothing(&self) {
        self.does(|_request| Doing::NotReached);
    }

    pub fn answers_with_503(&self, is_asked: fn(&str) -> bool) {
        self.does(move |request: &Recorded| {
            if is_asked(&request.target) {
                Doing::Instead(Reply::of(503, ""))
            } else {
                Doing::AsAlways
            }
        });
    }
}

impl ConnectedMac {
    pub fn with_the_database() -> Self {
        let mac = Self::new();
        mac.server
            .allow(a_value_of_a_device("database", "the-address"));
        mac
    }

    pub fn is_connected_to_an_account_with_a_mailbox(&self) -> FurtherAccount {
        let further = self.is_connected_to(IDENTIFIER);
        further
            .server
            .allow(a_value_of_a_device("mailbox", "the-mailbox"));
        further
    }

    pub fn gives_to_a_script(&self, names: Names, script: &str) -> EndedRunOfAValue {
        let folder = &self.world.folder;
        let sender = || Sender::with_roots(Vec::new()).unwrap();
        let runner = Runner {
            asker: AskerOfARun {
                asker: Asker {
                    helper: self.screen.presence(),
                    ..asker_in(folder)
                },
                hear_signals: Box::new(|| Err(io::Error::other("no signal is to be heard"))),
            },
            parts: parts_in(folder.clone(), sender()),
        };
        let (tells, told) = mpsc::channel();
        let surroundings = SurroundingsOfARun {
            start: || Err(io::Error::other("no process is to be started")),
            told: tells,
        };
        let status =
            runner.run_of_a_value(&order_of_a_value(names, "VALUE", script), &surroundings);
        drop(surroundings);
        EndedRunOfAValue {
            status,
            lines: told.iter().map(|told| told.text()).collect(),
            seen: None,
        }
    }

    pub fn gives(&self, names: Names) -> EndedRunOfAValue {
        let seen = self.file_of_a_command();
        let script = format!(r#"printf '%s' "$VALUE" > '{}'"#, seen.display());
        let ended = self.gives_to_a_script(names, &script);
        EndedRunOfAValue {
            seen: fs::read_to_string(seen).ok(),
            ..ended
        }
    }

    pub fn asked_nobody(&self) {
        assert!(self.approvals().is_empty());
        assert_eq!(self.world.prompts(), Vec::<String>::new());
    }
}

fn names_written_in(file: &Path) -> BTreeSet<String> {
    let text = fs::read_to_string(file).unwrap();
    text.lines().map(str::to_owned).collect()
}

#[test]
fn a_run_gives_an_allowed_value_to_its_command_and_asks_nobody() {
    let mac = ConnectedMac::with_the_database();

    let ended = mac.gives(names_of(&["database"]));

    ended.gave("the-address");
    assert_eq!(ended.lines, Vec::<String>::new());
    mac.asked_nobody();
    assert_eq!(
        mac.keys_of_the_last_line(),
        [given("database", By::AllowedAsAValue)]
    );
}

#[test]
fn a_run_of_an_allowed_value_ends_with_the_status_of_its_command() {
    let mac = ConnectedMac::with_the_database();

    let ended = mac.gives_to_a_script(names_of(&["database"]), "exit 7");

    assert!(matches!(ended.status, Ok(7)));
    let end = mac.world.end_lines().pop().unwrap();
    assert_eq!((end.requests, end.status), (0, Some(7)));
}

#[test]
fn a_command_gets_its_environment_and_one_more_variable_for_an_allowed_value() {
    let mac = ConnectedMac::with_the_database();
    let script_into = |file: &Path| {
        format!(
            "awk 'BEGIN {{ for (name in ENVIRON) print name }}' > '{}'",
            file.display()
        )
    };
    let without_vault = mac.file_of_a_command();
    let with_the_value = mac.file_of_a_command();
    let status = Command::new("sh")
        .args(["-c", &script_into(&without_vault)])
        .status();
    assert!(status.unwrap().success());

    mac.gives_to_a_script(names_of(&["database"]), &script_into(&with_the_value));

    let before = names_written_in(&without_vault);
    let after = names_written_in(&with_the_value);
    assert!(before.is_subset(&after));
    let further: Vec<&String> = after.difference(&before).collect();
    assert_eq!(further, ["VALUE"]);
}

#[test]
fn no_file_holds_an_allowed_value_after_its_run() {
    let mac = ConnectedMac::with_the_database();

    mac.gives_to_a_script(names_of(&["database"]), "true");

    let files = files_under(&mac.world.folder);
    assert_ne!(files.len(), 0);
    let value = b"the-address";
    assert!(!files
        .iter()
        .any(|file| file.windows(value.len()).any(|part| part == value)));
}

#[test]
fn a_run_of_an_added_value_does_not_look_for_an_allowed_one() {
    let mac = ConnectedMac::with_the_database();
    mac.adds_the_key(&a_value("database"), "the-added-address");

    mac.gives(names_of(&["database"])).gave("the-added-address");

    assert!(mac.was_asked_nothing());
}

#[test]
fn a_run_gives_the_allowed_value_of_its_environment() {
    let mac = ConnectedMac::new();
    for environment in ["production", "staging"] {
        let database = a_value_of_a_device("database", &format!("of-{environment}"));
        mac.server.allow(in_the_environment(environment, database));
    }

    mac.gives(names_in("staging", &["database"]))
        .gave("of-staging");
}

#[test]
fn a_run_gives_the_value_that_a_further_account_alone_allows() {
    let mac = ConnectedMac::new();
    let _further = mac.is_connected_to_an_account_with_a_mailbox();

    mac.gives(names_of(&["mailbox"])).gave("the-mailbox");

    let of_the_further_account = KeyOfALine {
        account: Some(ADDRESS_OF_THE_PERSON.to_owned()),
        ..given("mailbox", By::AllowedAsAValue)
    };
    assert_eq!(mac.keys_of_the_last_line(), [of_the_further_account]);
}

#[test]
fn a_run_gives_the_value_of_the_first_account_when_two_allow_its_name() {
    let mac = ConnectedMac::with_the_database();
    let further = mac.is_connected_to(IDENTIFIER);
    further
        .server
        .allow(a_value_of_a_device("database", "the-further-address"));

    mac.gives(names_of(&["database"])).gave("the-address");
}

#[test]
fn a_run_gives_a_kept_value_while_its_server_is_away_and_says_so() {
    let mac = ConnectedMac::with_the_database();
    mac.gives(names_of(&["database"])).gave("the-address");
    mac.server.answers_nothing();

    let ended = mac.gives(names_of(&["database"]));

    ended.gave("the-address");
    assert_eq!(ended.lines, [LINE_OF_THE_KEPT_DATABASE]);
}

#[test]
fn a_run_gives_a_kept_value_when_its_copy_cannot_be_fetched() {
    let mac = ConnectedMac::with_the_database();
    mac.gives(names_of(&["database"])).gave("the-address");
    mac.server
        .answers_with_503(|target| target.contains("/allowed-keys/"));

    mac.gives(names_of(&["database"])).gave("the-address");
}

#[test]
fn a_run_gives_no_kept_value_of_a_day_before() {
    let mac = ConnectedMac::with_the_database();
    mac.gives(names_of(&["database"])).gave("the-address");
    mac.server.answers_nothing();
    mac.world.set_minutes_after_the_start(MINUTES_OF_A_DAY);

    let ended = mac.gives(names_of(&["database"]));

    assert!(matches!(ended.refusal(), Refused::ServerNotReached { .. }));
}

#[test]
fn a_run_gives_the_value_of_a_further_account_and_says_nothing_of_a_server_that_is_away() {
    let mac = ConnectedMac::new();
    let _further = mac.is_connected_to_an_account_with_a_mailbox();
    mac.server.answers_nothing();

    let ended = mac.gives(names_of(&["mailbox"]));

    ended.gave("the-mailbox");
    assert_eq!(ended.lines, Vec::<String>::new());
}

#[test]
fn a_run_takes_an_allowed_value_whose_user_name_is_empty() {
    let mac = ConnectedMac::new();
    mac.server.allow(KeyOfADevice {
        username: Some(String::new()),
        ..a_value_of_a_device("database", "the-address")
    });

    mac.gives(names_of(&["database"])).gave("the-address");
}
