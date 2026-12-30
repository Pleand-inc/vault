#![cfg(test)]

use crate::asking_device::{asking_device, presence_of_the_tests, AskingDevice};
use crate::commands::{command_of_the_part, error_of, output_of_the_part, text_of};
use crate::home::Home;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use std::fs;
use std::io::Write;
use std::process::{Output, Stdio};

struct Mac {
    home: Home,
}

impl Mac {
    fn new() -> Self {
        let home = Home::with_a_vault();
        home.starts_as_its_helper(&format!(
            "exec '{}' \"$@\"",
            presence_of_the_tests().display()
        ));
        Self { home }
    }

    fn does(&self, act: &str, input: &str) -> Output {
        let mut started = command_of_the_part(&self.home, &["asking-device", act])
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

    fn waits_with_the_key_of(&self, wrapped: &AskingDevice) {
        let of_a_key = format!(
            r#"{{"key":"{}","publicKey":"{}"}}"#,
            wrapped.private_key, wrapped.encryption_public_key
        );
        fs::write(
            self.home
                .connection_file()
                .with_file_name("vault-key-waiting-keys.json"),
            format!(r#"{{"encryption":{of_a_key},"signature":{of_a_key}}}"#),
        )
        .unwrap();
    }

    fn connects(&self, wrapped: &AskingDevice, question_key: &str) -> Output {
        self.does(
            "connect",
            &format!(
                r#"{{"server":"https://vault.company.example","person":"{}","device":"{}","questionKey":"{question_key}"}}"#,
                wrapped.person, wrapped.device
            ),
        )
    }
}

#[test]
fn a_key_that_the_extension_wrapped_opens() {
    let mac = Mac::new();
    let wrapped = asking_device();
    mac.waits_with_the_key_of(&wrapped);

    let output = mac.connects(&wrapped, &wrapped.question_key);

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(mac.home.connection_file().exists());
}

#[test]
fn a_wrapped_key_of_another_form_is_refused() {
    let mac = Mac::new();
    let wrapped = asking_device();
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
    assert!(!mac.home.connection_file().exists());
}

#[test]
fn a_file_of_the_connection_that_is_damaged_counts_as_no_connection() {
    let mac = Mac::new();
    fs::write(mac.home.connection_file(), "{\"server\":").unwrap();

    let output = mac.does("status", "");

    assert_eq!(
        text_of(&output.stdout),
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
        let output = output_of_the_part(&home, misuse);

        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(error_of(&output).contains(
            "asking-device 뒤에는 status, keys, connect, settings, forget 중 하나만 적습니다"
        ));
    }
}
