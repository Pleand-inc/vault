#![cfg(test)]

use crate::support::{granted_on, value_of, Granted, World};
use vault_key::client::Look;
use vault_key::keys::Level;
use vault_key::keys_of_a_device::{HandedKey, KeyOfADevice};
use vault_key::protocol::{Answer, Ask, Names};
use zeroize::Zeroizing;

pub const MINUTES_OF_A_KEY: u32 = 480;
pub const MINUTES_OF_AN_ASKED_KEY: u32 = 15;

pub fn value_from_a_device(name: &str) -> String {
    value_of(&format!("{name} from a device"))
}

pub fn key_from_a_device(name: &str, address: &str) -> KeyOfADevice {
    KeyOfADevice {
        name: name.to_owned(),
        environment: None,
        level: Level::Open,
        kind: String::from("key"),
        url: address.to_owned(),
        scheme: String::from("bearer"),
        username: None,
        password: Zeroizing::new(value_from_a_device(name)),
    }
}

pub fn asked_key_from_a_device(environment: &str, name: &str, address: &str) -> KeyOfADevice {
    KeyOfADevice {
        environment: Some(environment.to_owned()),
        level: Level::Asked,
        ..key_from_a_device(name, address)
    }
}

pub fn handed_for(minutes: u32, key: KeyOfADevice) -> HandedKey {
    HandedKey {
        key,
        minutes: minutes.into(),
    }
}

pub fn handed(key: KeyOfADevice) -> HandedKey {
    let minutes = match key.level {
        Level::Open => MINUTES_OF_A_KEY,
        Level::Asked => MINUTES_OF_AN_ASKED_KEY,
    };
    handed_for(minutes, key)
}

pub fn run_without_a_person(names: &Names) -> Ask {
    Ask::RunWithoutAPerson {
        names: names.clone(),
        program: Some(String::from("/usr/bin/curl")),
    }
}

impl World {
    pub fn take(&self, keys: Vec<HandedKey>) {
        assert_eq!(self.ask(&Ask::TakeKeys { keys }), Answer::Opened);
    }

    pub fn grant_without_a_person(&self, names: &Names) -> Granted {
        granted_on(self.connect(), &run_without_a_person(names)).unwrap()
    }

    pub fn names_that_need_a_person(&self, names: &Names) -> Vec<String> {
        match self.look_of_a_run(names).unwrap() {
            Look::NeedsAPerson { names } => names,
            Look::Granted(_) => Vec::new(),
            Look::OlderProcessEnded => panic!("an older process held the keys"),
        }
    }
}
