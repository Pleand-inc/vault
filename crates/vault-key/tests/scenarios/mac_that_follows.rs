#![cfg(test)]

use crate::asking_device::asking_device;
use crate::command_that_goes_on::Command;
use crate::connected_mac::{connect_the_commands, ScreenOfAMac};
use crate::device_that_answers::AN_ADDRESS;
use crate::keys_of_devices_in_the_process::words_of_the_state;
use crate::run_that_asks::{as_always, ConnectedMac};
use crate::server_of_the_tests::{Doing, ServerOfTheTests};
use crate::support::{
    key_entry, names_of, time_in, when, with_fields, Recorded, Reply, Service, World,
};
use rustls::pki_types::CertificateDer;
use std::fs;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use vault_key::client::{self, State};
use vault_key::connection;
use vault_key::sealed::seal;
use vault_key::sender::Sender;

pub const COMPANY: &str = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
pub const MINUTES_OF_A_DAY: u64 = 24 * 60;

#[derive(Clone)]
pub struct OfAnOwner {
    pub usual: String,
    pub important: String,
    pub types: Vec<&'static str>,
}

pub struct MacThatFollows {
    pub mac: ConnectedMac,
}

pub fn period(count: u32, unit: &str) -> String {
    format!(r#"{{"count":{count},"unit":"{unit}"}}"#)
}

impl OfAnOwner {
    pub fn from_the_start() -> Self {
        Self {
            usual: period(8, "hour"),
            important: period(15, "minute"),
            types: vec![
                "sending-and-malls",
                "customer-data",
                "server-secrets",
                "service-management",
            ],
        }
    }

    pub fn with_usual(count: u32, unit: &str) -> Self {
        Self::from_the_start().and_usual(count, unit)
    }

    pub fn with_important(count: u32, unit: &str) -> Self {
        Self::from_the_start().and_important(count, unit)
    }

    pub fn with_each_use() -> Self {
        Self {
            important: String::from(r#"{"each":"use"}"#),
            ..Self::from_the_start()
        }
    }

    pub fn with_types(types: &[&'static str]) -> Self {
        Self {
            types: types.to_vec(),
            ..Self::from_the_start()
        }
    }

    pub fn and_usual(self, count: u32, unit: &str) -> Self {
        Self {
            usual: period(count, unit),
            ..self
        }
    }

    pub fn and_important(self, count: u32, unit: &str) -> Self {
        Self {
            important: period(count, unit),
            ..self
        }
    }

    fn parts(&self) -> String {
        format!(
            r#""usual":{},"important":{},"importantTypes":{}"#,
            self.usual,
            self.important,
            serde_json::to_string(&self.types).unwrap()
        )
    }
}

pub fn settings_of(person: &OfAnOwner, company: &OfAnOwner) -> String {
    format!(
        r#"{{"person":{{{}}},"companies":[{{"company":"{COMPANY}",{}}}]}}"#,
        person.parts(),
        company.parts()
    )
}

pub fn settings_of_a_person(person: &OfAnOwner) -> String {
    format!(r#"{{"person":{{{}}},"companies":[]}}"#, person.parts())
}

pub fn of_the_type(word: &str, entry: &str) -> String {
    with_fields(entry, &format!(r#""type":"{word}""#))
}

pub fn of_the_company(entry: &str) -> String {
    with_fields(entry, &format!(r#""company":"{COMPANY}""#))
}

pub fn that_changes_by_itself(entry: &str) -> String {
    with_fields(entry, r#""change":{"every":"month"}"#)
}

pub fn keys_of_two_owners(address: &str) -> [String; 6] {
    let bearer = |name| key_entry(name, address, "bearer");
    [
        bearer("first"),
        of_the_type("service-management", &bearer("panel")),
        of_the_type("service-management", &bearer("board")),
        of_the_type("usage-fees", &bearer("meter")),
        of_the_company(&bearer("ledger")),
        of_the_company(&of_the_type("service-management", &bearer("site"))),
    ]
}

pub fn ok_of_the_service(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

pub fn values_in_the_copies(vault: &str, asking_device: &str) -> String {
    format!("vault-key/settings-of-the-keys/v1/{vault}/{asking_device}")
}

fn assert_one_presence_that_names(prompts: &[String], name: &str) {
    let [prompt] = prompts else {
        panic!("not one presence for {name}: {prompts:?}");
    };
    assert!(prompt.contains(name), "{prompt}");
}

impl MacThatFollows {
    fn with(entries: &[String], roots: Vec<CertificateDer<'static>>) -> Self {
        let world = World::with_keys(entries);
        let folder = world.folder.clone();
        let server = ServerOfTheTests::with_the_clock(move || time_in(&folder));
        server.does(|_request| Doing::NotReached);
        connect_the_commands(&world.connection_file(), &server.address());
        Self {
            mac: ConnectedMac {
                server,
                screen: ScreenOfAMac::with_its_presence_in(&world.folder),
                world,
                address_of_the_keys: AN_ADDRESS.to_owned(),
                roots,
            },
        }
    }

    pub fn with_the_keys(entries: &[String]) -> Self {
        Self::with(entries, Vec::new())
    }

    pub fn new() -> Self {
        Self::with_the_keys(&keys_of_two_owners(AN_ADDRESS))
    }

    pub fn for_the(service: &Service) -> Self {
        Self::with(
            &keys_of_two_owners(&service.address("/v1/")),
            vec![service.certificate.clone()],
        )
    }

    pub fn world(&self) -> &World {
        &self.mac.world
    }

    pub fn copy_bound_to(&self, (vault, asking_device): (&str, &str), settings: &str) -> String {
        let bound_to = values_in_the_copies(vault, asking_device);
        let copy = seal(&self.world().vault_key, settings.as_bytes(), &bound_to).unwrap();
        serde_json::to_string(&copy).unwrap()
    }

    pub fn copy_of(&self, settings: &str) -> String {
        self.copy_bound_to((&self.world().id, &asking_device().device), settings)
    }

    pub fn file_of_the_copy(&self) -> PathBuf {
        let places = self.world().places().of_the_first_account;
        places.settings_of_the_owners_file
    }

    pub fn write_the_copy(&self, copy: &str) {
        fs::write(self.file_of_the_copy(), copy).unwrap();
    }

    pub fn follows_the_settings(&self, settings: &str) {
        let request = format!(
            r#"{{"device":"{}","settings":{}}}"#,
            asking_device().device,
            self.copy_of(settings)
        );
        let places = self.world().places().of_the_first_account;
        connection::keep_the_settings(&places, request.as_bytes()).unwrap();
    }

    pub fn follows(&self, person: &OfAnOwner, company: &OfAnOwner) {
        self.follows_the_settings(&settings_of(person, company));
    }

    pub fn person_follows(&self, person: &OfAnOwner) {
        self.follows(person, &OfAnOwner::from_the_start());
    }

    pub fn company_follows(&self, company: &OfAnOwner) {
        self.follows(&OfAnOwner::from_the_start(), company);
    }

    pub fn both_follow(&self, settings: &OfAnOwner) {
        self.follows(settings, settings);
    }

    pub fn reaches_its_server(&self) {
        self.mac.server.does(as_always);
    }

    pub fn locks_its_keys(&self) {
        self.mac.lock();
        when(|| UnixStream::connect(self.world().places().socket).is_err());
    }

    pub fn takes_a_code(&self) {
        let sender = Sender::with_roots(self.mac.roots.clone()).unwrap();
        self.world().start_holding(sender);
    }

    pub fn is_after(&self, minutes: u64) {
        self.world().set_minutes_after_the_start(minutes);
    }

    pub fn is_after_days(&self, days: u64) {
        self.is_after(days * MINUTES_OF_A_DAY);
    }

    pub fn prompts_after(&self, does: impl FnOnce()) -> Vec<String> {
        let before = self.world().prompts().len();
        does();
        self.world().prompts().split_off(before)
    }

    pub fn prompts_of_a_run(&self, names: &[&str]) -> Vec<String> {
        self.prompts_after(|| self.mac.starts(names).ended().succeeded())
    }

    pub fn asks_nobody_for(&self, names: &[&str]) {
        assert_eq!(
            self.prompts_of_a_run(names),
            Vec::<String>::new(),
            "{names:?}"
        );
    }

    pub fn asks_for_a_presence_that_names(&self, name: &str, names: &[&str]) {
        assert_one_presence_that_names(&self.prompts_of_a_run(names), name);
    }

    pub fn asks_for_a_presence_for(&self, name: &str) {
        self.asks_for_a_presence_that_names(name, &[name]);
    }

    pub fn asks_for_a_presence_that_is_refused(&self, name: &str) {
        self.world().refuse_the_next_prompts();
        let prompts = self.prompts_after(|| {
            assert!(self.mac.starts(&[name]).ended().status.is_err());
        });
        self.world().let_the_person_answer_the_next_prompts();
        assert_one_presence_that_names(&prompts, name);
    }

    pub fn needs_a_new_code_for(&self, name: &str) {
        let prompts = self.prompts_after(|| {
            let ended = self.mac.starts(&[name]).ended();
            assert!(ended.status.unwrap_err().contains("새 코드"), "{name}");
            assert!(!ended.started.exists());
        });
        assert_eq!(prompts, Vec::<String>::new());
    }

    pub fn starts_a_command_with(&self, names: &[&str]) -> Command {
        Command::started_after(|_mac| {}, (&self.mac, names_of(names)))
    }

    pub fn words(&self) -> Vec<String> {
        words_of_the_state(self.world())
    }

    pub fn state(&self) -> State {
        client::state(&self.world().places().socket).unwrap()
    }
}
