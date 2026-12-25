#![cfg(test)]

use crate::support::{command_of_the_program_at, error_of, vault_key, Home};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::Deserialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Output, Stdio};
use vault_key::address::is_an_address_of_a_server;

const ADDRESSES: &str = include_str!("../fixtures/addresses-of-a-server.json");
const WRAPPED_BY_THE_EXTENSION: &str =
    include_str!("../fixtures/question-key-by-the-extension.json");
const NAME_OF_THE_PRESENCE_OF_THE_TESTS: &str = "examples/presence_of_the_tests";

#[derive(Deserialize)]
struct Addresses {
    taken: Vec<String>,
    refused: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Wrapped {
    private_key: String,
    encryption_public_key: String,
    person: String,
    device: String,
    question_key: String,
}

struct Mac {
    home: Home,
    program: PathBuf,
}

impl Mac {
    fn new() -> Self {
        let home = Home::with_a_vault();
        let built = Path::new(env!("CARGO_BIN_EXE_vault-key"));
        let program = home.folder.join("vault-key");
        fs::copy(built, &program).unwrap();
        let presence = built.with_file_name(NAME_OF_THE_PRESENCE_OF_THE_TESTS);
        assert!(
            presence.is_file(),
            "cargo build --package vault-key --example presence_of_the_tests"
        );
        fs::copy(presence, home.folder.join("vault-key-presence")).unwrap();
        Self { home, program }
    }

    fn file(&self, name: &str) -> PathBuf {
        self.home
            .folder
            .join("Library/Application Support/vault")
            .join(name)
    }

    fn does(&self, act: &str, input: &str) -> Output {
        let mut started =
            command_of_the_program_at(&self.program, &self.home, &["asking-device", act])
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .spawn()
                .unwrap();
        started
            .stdin
            .take()
            .unwrap()
            .write_all(input.as_bytes())
            .unwrap();
        started.wait_with_output().unwrap()
    }

    fn waits_with_the_key_of(&self, wrapped: &Wrapped) {
        let of_a_key = format!(
            r#"{{"key":"{}","publicKey":"{}"}}"#,
            wrapped.private_key, wrapped.encryption_public_key
        );
        fs::write(
            self.file("vault-key-waiting-keys.json"),
            format!(r#"{{"encryption":{of_a_key},"signature":{of_a_key}}}"#),
        )
        .unwrap();
    }

    fn connects(&self, wrapped: &Wrapped, question_key: &str) -> Output {
        self.does(
            "connect",
            &format!(
                r#"{{"server":"https://vault.company.example","person":"{}","device":"{}","questionKey":"{question_key}"}}"#,
                wrapped.person, wrapped.device
            ),
        )
    }
}

fn wrapped_by_the_extension() -> Wrapped {
    serde_json::from_str(WRAPPED_BY_THE_EXTENSION).unwrap()
}

#[test]
fn an_address_is_taken_as_the_page_of_the_account_takes_it() {
    let addresses: Addresses = serde_json::from_str(ADDRESSES).unwrap();

    for address in addresses.taken {
        assert!(is_an_address_of_a_server(&address), "{address}");
    }
    for address in addresses.refused {
        assert!(!is_an_address_of_a_server(&address), "{address}");
    }
}

#[test]
fn a_key_that_the_extension_wrapped_opens() {
    let mac = Mac::new();
    let wrapped = wrapped_by_the_extension();
    mac.waits_with_the_key_of(&wrapped);

    let output = mac.connects(&wrapped, &wrapped.question_key);

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(mac.file("vault-key-connection.json").exists());
}

#[test]
fn a_wrapped_key_of_another_form_is_refused() {
    let mac = Mac::new();
    let wrapped = wrapped_by_the_extension();
    mac.waits_with_the_key_of(&wrapped);
    let bytes = URL_SAFE_NO_PAD.decode(&wrapped.question_key).unwrap();
    let with_the_byte = |place: usize, byte: u8| {
        let mut changed = bytes.clone();
        changed[place] = byte;
        URL_SAFE_NO_PAD.encode(changed)
    };

    for question_key in [
        String::new(),
        STANDARD.encode(&bytes[..1]),
        URL_SAFE_NO_PAD.encode(&bytes[..bytes.len() - 1]),
        URL_SAFE_NO_PAD.encode([bytes.as_slice(), &[0]].concat()),
        with_the_byte(0, 2),
        with_the_byte(1, 5),
        with_the_byte(bytes.len() - 1, bytes[bytes.len() - 1] ^ 1),
    ] {
        let output = mac.connects(&wrapped, &question_key);

        assert_eq!(output.status.code(), Some(2), "{question_key}");
        assert!(error_of(&output).contains("questionKey 가 이 Mac 의 키로 열리지 않습니다"));
    }
    assert!(!mac.file("vault-key-connection.json").exists());
}

#[test]
fn a_file_of_the_connection_that_is_damaged_counts_as_no_connection() {
    let mac = Mac::new();
    fs::write(mac.file("vault-key-connection.json"), "{\"server\":").unwrap();

    let output = mac.does("status", "");

    assert_eq!(
        String::from_utf8(output.stdout).unwrap(),
        "{\"server\":null,\"person\":null,\"device\":null}\n"
    );
    assert_eq!(output.status.code(), Some(0));
}

#[test]
fn another_word_after_asking_device_is_a_misuse() {
    let home = Home::with_a_vault();

    for misuse in [
        ["asking-device"].as_slice(),
        &["asking-device", "sign"],
        &["asking-device", "status", "now"],
    ] {
        let output = vault_key(&home, misuse);

        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(error_of(&output)
            .contains("asking-device 뒤에는 status, keys, connect, forget 중 하나만 적습니다"));
    }
}
