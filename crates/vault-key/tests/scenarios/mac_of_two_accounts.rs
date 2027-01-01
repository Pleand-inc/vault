#![cfg(test)]

use crate::asking_device::{connection_of, AskingDevice};
use crate::device_that_answers::key_from_a_device;
use crate::run_that_asks::ConnectedMac;
use crate::server_of_approvals::{bytes_sealed, key_agreed_with, new_pair};
use crate::server_of_the_tests::ServerOfTheTests;
use crate::support::{time_in, value_of};
use ::vault_file::further::Identifier;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use std::fs;
use vault_key::connection::Connection;
use vault_key::keys::Level;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::places::PlacesOfAConnection;
use vault_key::protocol::Act;
use vault_key::record::{self, By, FirstLine, KeyOfALine};
use vault_key::sealed::random_bytes;
use zeroize::Zeroizing;

pub const ADDRESS_OF_THE_PERSON: &str = "name@home.example";
pub const IDENTIFIER: &str = "8a3f00000000000000000000000000d1";
pub const LOWER_IDENTIFIER: &str = "0b7c00000000000000000000000000d1";
const NAME_OF_THE_WRAPPING: &str = "pleand-vault/approval/question-key/v1";

pub struct FurtherAccount {
    pub server: ServerOfTheTests,
    pub places: PlacesOfAConnection,
    pub device: String,
    address_of_the_keys: String,
}

fn device_of_a_further_account(identifier: &str) -> AskingDevice {
    let (own, own_public_key) = new_pair();
    let (start, _end) = identifier.split_at(12);
    let person = format!("cccccccc-0000-4000-8000-{start}");
    let device = format!("dddddddd-0000-4000-8000-{start}");
    let key_of_the_questions = random_bytes::<32>().unwrap();
    let (ephemeral, peer) = new_pair();
    let salt = [peer.as_slice(), &own_public_key].concat();
    let key = key_agreed_with(&own_public_key, &ephemeral, (&salt, NAME_OF_THE_WRAPPING));
    let given_to = [NAME_OF_THE_WRAPPING, &person, &device].join("\n");
    let sealed = bytes_sealed(&key, &key_of_the_questions, given_to.as_bytes());
    AskingDevice {
        private_key: STANDARD.encode(own.to_bytes()),
        encryption_public_key: STANDARD.encode(own_public_key),
        person,
        device,
        question_key: URL_SAFE_NO_PAD.encode([&[1], peer.as_slice(), &sealed].concat()),
        key_of_the_questions: URL_SAFE_NO_PAD.encode(key_of_the_questions),
    }
}

pub fn value_in_the_further_account(name: &str) -> String {
    value_of(&format!("{name} from the further account"))
}

impl FurtherAccount {
    pub fn key(&self, name: &str) -> KeyOfADevice {
        KeyOfADevice {
            password: Zeroizing::new(value_in_the_further_account(name)),
            ..key_from_a_device(name, &self.address_of_the_keys)
        }
    }

    pub fn until_an_approval_of(&self, names: &[&str]) {
        self.server.until_an_approval_of(names);
    }

    pub fn press_yes_at(&self, names: &[&str]) {
        self.until_an_approval_of(names);
        self.server
            .answer_from_the(vec![self.key("first"), self.key("private")]);
    }

    pub fn has_no_key_at(&self, names: &[&str]) {
        self.until_an_approval_of(names);
        self.server.answer_from_the(Vec::new());
    }

    pub fn is_connected(&self) -> bool {
        self.places.connection_file.exists()
    }

    pub fn is_forgotten(&self) {
        fs::remove_file(&self.places.connection_file).unwrap();
    }

    pub fn was_asked_nothing(&self) -> bool {
        self.server.requests().is_empty()
    }

    pub fn was_asked_for_no_approval(&self) -> bool {
        self.server.requests_about_approvals().is_empty()
    }
}

pub fn given(name: &str, by: By) -> KeyOfALine {
    KeyOfALine {
        name: name.to_owned(),
        level: Some(Level::Open),
        by: Some(by),
        account: None,
    }
}

pub fn given_by_the_further_account(name: &str) -> KeyOfALine {
    KeyOfALine {
        account: Some(ADDRESS_OF_THE_PERSON.to_owned()),
        ..given(name, By::Device)
    }
}

pub fn line_of_a_run_with(key: KeyOfALine) -> FirstLine {
    FirstLine {
        id: String::from("0123456789abcdef"),
        time: String::from("2026-12-22T09:00:00Z"),
        act: Act::Run,
        environment: None,
        keys: vec![key],
        refused: None,
        program: Some(String::from("a-program")),
    }
}

impl ConnectedMac {
    pub fn is_connected_to(&self, identifier: &str) -> FurtherAccount {
        let device = device_of_a_further_account(identifier);
        let folder = self.world.folder.clone();
        let server = ServerOfTheTests::for_the(device.clone(), move || time_in(&folder));
        let places = self
            .world
            .places()
            .of_the_account(Identifier::read_hexadecimal(identifier).as_ref());
        let connection = Connection {
            account: Some(ADDRESS_OF_THE_PERSON.to_owned()),
            ..connection_of(device, &server.address())
        };
        fs::create_dir_all(places.connection_file.parent().unwrap()).unwrap();
        fs::write(
            &places.connection_file,
            serde_json::to_vec(&connection).unwrap(),
        )
        .unwrap();
        FurtherAccount {
            server,
            places,
            device: connection.device,
            address_of_the_keys: self.address_of_the_keys.clone(),
        }
    }

    pub fn forgets_the_first_account(&self) {
        fs::remove_file(self.world.connection_file()).unwrap();
    }

    pub fn has_recorded(&self, line: &FirstLine) {
        record::write_a_first_line(&self.world.places().record_file, line).unwrap();
    }

    pub fn has_recorded_a_run_with(&self, key: KeyOfALine) {
        self.has_recorded(&line_of_a_run_with(key));
    }

    pub fn was_asked_nothing(&self) -> bool {
        self.server.requests().is_empty()
    }

    pub fn was_asked_for_no_approval(&self) -> bool {
        self.server.requests_about_approvals().is_empty()
    }
}

pub fn mac_of_two_accounts() -> (ConnectedMac, FurtherAccount) {
    let mac = ConnectedMac::new();
    let further = mac.is_connected_to(IDENTIFIER);
    (mac, further)
}

pub fn mac_of_a_further_account_alone() -> (ConnectedMac, FurtherAccount) {
    let (mac, further) = mac_of_two_accounts();
    mac.forgets_the_first_account();
    (mac, further)
}
