#![cfg(test)]

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use p256::SecretKey;
use serde::Deserialize;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use vault_key::asking_keys::{AskingKey, AskingKeys};
use vault_key::connection::Connection;
use vault_key::enclave::HelperProgram;

const WRAPPED_BY_THE_EXTENSION: &str =
    include_str!("../fixtures/question-key-by-the-extension.json");
const NAME_OF_THE_PRESENCE_OF_THE_TESTS: &str = "examples/presence_of_the_tests";
const SCALAR_THAT_SIGNS: [u8; 32] = [7; 32];

#[derive(Deserialize)]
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
    let built = Path::new(env!("CARGO_BIN_EXE_vault-key"))
        .with_file_name(NAME_OF_THE_PRESENCE_OF_THE_TESTS);
    assert!(
        built.is_file(),
        "cargo build --package vault-key --example presence_of_the_tests"
    );
    built
}

#[derive(Clone)]
pub struct ScreenOfAMac {
    folder: PathBuf,
}

impl ScreenOfAMac {
    pub fn with_its_presence_in(folder: &Path) -> Self {
        let screen = Self {
            folder: folder.to_owned(),
        };
        symlink(presence_of_the_tests(), screen.presence().program).unwrap();
        screen
    }

    pub fn presence(&self) -> HelperProgram {
        HelperProgram {
            program: self.folder.join("vault-key-presence"),
            words: Vec::new(),
        }
    }

    fn uses_before_the_lock(&self) -> PathBuf {
        self.folder.join("uses-before-the-lock")
    }

    pub fn locks_after(&self, uses: u32) {
        let written = self.folder.join("uses-being-written");
        fs::write(&written, uses.to_string()).unwrap();
        fs::rename(written, self.uses_before_the_lock()).unwrap();
    }

    pub fn locks(&self) {
        self.locks_after(0);
    }

    pub fn unlocks(&self) {
        fs::remove_file(self.uses_before_the_lock()).unwrap();
    }
}

pub fn connect_the_commands(connection_file: &Path, server: &str) {
    let device = asking_device();
    let connection = Connection {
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
    };
    fs::write(connection_file, serde_json::to_vec(&connection).unwrap()).unwrap();
}
