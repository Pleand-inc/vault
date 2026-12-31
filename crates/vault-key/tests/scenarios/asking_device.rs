#![cfg(test)]

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use p256::SecretKey;
use serde::Deserialize;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use vault_key::asking_keys::{AskingKey, AskingKeys};
use vault_key::connection::Connection;

const WRAPPED_BY_THE_EXTENSION: &str =
    include_str!("../fixtures/question-key-by-the-extension.json");
const NAME_OF_THE_PRESENCE_OF_THE_TESTS: &str = "examples/presence_of_the_tests";
const SCALAR_THAT_SIGNS: [u8; 32] = [7; 32];

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AskingDevice {
    pub private_key: String,
    pub encryption_public_key: String,
    pub person: String,
    pub device: String,
    pub question_key: String,
    pub key_of_the_questions: String,
}

pub fn asking_device() -> AskingDevice {
    serde_json::from_str(WRAPPED_BY_THE_EXTENSION).unwrap()
}

pub fn public_key_that_checks_signatures() -> Vec<u8> {
    let key = SecretKey::from_slice(&SCALAR_THAT_SIGNS).unwrap();
    key.public_key().to_sec1_bytes().to_vec()
}

pub fn presence_of_the_tests() -> PathBuf {
    let this_test = env::current_exe().unwrap();
    this_test
        .ancestors()
        .map(|folder| folder.join(NAME_OF_THE_PRESENCE_OF_THE_TESTS))
        .find(|built| built.is_file())
        .expect("cargo build --package vault-key --example presence_of_the_tests")
}

pub fn connection_of(device: AskingDevice, server: &str) -> Connection {
    Connection {
        server: server.to_owned(),
        person: device.person,
        device: device.device,
        question_key: device.question_key,
        keys: AskingKeys {
            encryption: AskingKey {
                key: device.private_key,
                public_key: device.encryption_public_key,
            },
            signature: AskingKey {
                key: STANDARD.encode(SCALAR_THAT_SIGNS),
                public_key: STANDARD.encode(public_key_that_checks_signatures()),
            },
        },
        account: None,
    }
}

pub fn connect_the_commands(connection_file: &Path, server: &str) {
    let connection = connection_of(asking_device(), server);
    fs::write(connection_file, serde_json::to_vec(&connection).unwrap()).unwrap();
}
