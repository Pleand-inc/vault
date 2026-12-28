#![cfg(test)]

use crate::code::{base32_of, code_of_the_step, SECRET_BYTES};
use crate::mac::Mac;
use crate::qr::{character_of, END_OF_A_LINE, START_OF_A_LINE};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Deserialize;
use std::fs::{self, Permissions};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::Path;
use std::process::{Command, Output, Stdio};
use vault_key::sealed::{seal, Sealed};
use vault_key::vault_file::{self, SecretOfThePerson};

pub const PASSWORD: &str = "correct horse battery";
pub const RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE: &str = "QD50-5XKP-EEWD-RV2C-QJHE-M8HJ-9N7N-98E2";
pub const RECOVERY_KEY_OF_ANOTHER_VAULT: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
pub const SECRET: &[u8; SECRET_BYTES] = b"12345678901234567890";
pub const ANOTHER_SECRET: &[u8; SECRET_BYTES] = b"abcdefghijabcdefghij";
pub const SECRET_IN_GROUPS: &str = "GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ";
pub const SECONDS_IN_THE_STEP_100: u64 = 3000;
pub const STEP_100: u64 = 100;
pub const VAULT_KEY_OF_A_WRITTEN_ENROLLMENT: [u8; 32] = [42; 32];
pub const FIXTURE_OF_THE_VAULT: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/a-vault.json");
pub const FIXTURE_OF_ANOTHER_VAULT: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/fixtures/another-vault.json"
);

pub fn code_of(secret: &[u8], step: u64) -> String {
    code_of_the_step(secret, step).unwrap()
}

pub fn text_of(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).into_owned()
}

pub fn base64_of(bytes: &[u8]) -> String {
    STANDARD.encode(bytes)
}

pub fn started_by_a_shell_after(first: &str, command: &Command) -> Command {
    let mut shell = Command::new("/bin/sh");
    shell
        .args(["-c", &format!("{first} && exec \"$0\" \"$@\"")])
        .arg(command.get_program())
        .args(command.get_args())
        .envs(
            command
                .get_envs()
                .filter_map(|(name, value)| value.map(|value| (name, value))),
        )
        .stdin(Stdio::null());
    shell
}

pub fn assert_ended_with(status: i32, output: &Output) {
    assert_eq!(
        output.status.code(),
        Some(status),
        "{}{}",
        text_of(&output.stdout),
        text_of(&output.stderr)
    );
}

pub fn assert_refused_with(part_of_the_message: &str, output: &Output) {
    assert_ended_with(1, output);
    let message = text_of(&output.stderr);
    assert!(
        message.contains(part_of_the_message),
        "{part_of_the_message} in {message}"
    );
}

pub fn assert_tells_to_type(mac: &Mac, message: &[u8], command: &str) {
    let message = text_of(message);
    assert!(message.contains(command), "{command} in {message}");
    for word in ["sudo", mac.vault.to_str().unwrap()] {
        assert!(!message.contains(word), "{word} in {message}");
    }
}

pub fn mode_of(path: &Path) -> u32 {
    fs::symlink_metadata(path).unwrap().mode() & 0o7777
}

pub fn set_mode(path: &Path, mode: u32) {
    fs::set_permissions(path, Permissions::from_mode(mode)).unwrap();
}

pub fn key_of_the_vault_in(path: &Path) -> [u8; 32] {
    let vault = vault_file::read(&fs::read_to_string(path).unwrap()).unwrap();
    let typed = match vault.secret_of_the_person() {
        SecretOfThePerson::MasterPassword => PASSWORD,
        SecretOfThePerson::RecoveryKey => RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE,
    };
    vault.key_from(typed).unwrap().bytes().try_into().unwrap()
}

pub fn id_of_the_vault_in(path: &Path) -> String {
    vault_file::read(&fs::read_to_string(path).unwrap())
        .unwrap()
        .id()
        .to_owned()
}

#[derive(Deserialize)]
struct FileWithItsEntries {
    data: Sealed,
}

pub fn write_entries_sealed_with(vault_key: &[u8; 32], path: &Path, entries: &str) {
    let aad = format!("chrome-vault/v1/{}/data", id_of_the_vault_in(path));
    let new = seal(vault_key, entries.as_bytes(), &aad).unwrap();
    let text = fs::read_to_string(path).unwrap();
    let FileWithItsEntries { data: old } = serde_json::from_str(&text).unwrap();
    fs::write(
        path,
        text.replacen(&old.iv, &new.iv, 1)
            .replacen(&old.ct, &new.ct, 1),
    )
    .unwrap();
}

pub fn address_for(name: &str, secret: &[u8]) -> String {
    format!(
        "otpauth://totp/vault:{name}?secret={}&issuer=vault&algorithm=SHA1&digits=6&period=30",
        base32_of(secret)
    )
}

pub fn modules_of_the_first_drawing_in(terminal: &str) -> Vec<Vec<bool>> {
    let pairs = [(true, true), (true, false), (false, true), (false, false)];
    terminal
        .split_inclusive('\n')
        .skip_while(|line| !line.contains(START_OF_A_LINE))
        .take_while(|line| line.contains(START_OF_A_LINE))
        .flat_map(|line| {
            let drawn = line
                .split(START_OF_A_LINE)
                .last()
                .unwrap()
                .strip_suffix(END_OF_A_LINE)
                .unwrap();
            let characters: Vec<(bool, bool)> = drawn
                .chars()
                .map(|character| {
                    *pairs
                        .iter()
                        .find(|(top, bottom)| character_of(*top, *bottom) == character)
                        .unwrap()
                })
                .collect();
            [
                characters
                    .iter()
                    .map(|(top, _)| *top)
                    .collect::<Vec<bool>>(),
                characters.iter().map(|(_, bottom)| *bottom).collect(),
            ]
        })
        .collect()
}

pub fn modules_of_a_code_for(text: &str) -> Vec<Vec<bool>> {
    let code = qrcodegen::QrCode::encode_text(text, qrcodegen::QrCodeEcc::Medium).unwrap();
    let span = code.size() + 8;
    (-4..=span - 4)
        .map(|y| (-4..span - 4).map(|x| code.get_module(x, y)).collect())
        .collect()
}

pub fn parts_of_8_characters<Secret: AsRef<str>>(
    secrets: impl IntoIterator<Item = Secret>,
) -> Vec<String> {
    secrets
        .into_iter()
        .flat_map(|secret| {
            secret
                .as_ref()
                .chars()
                .collect::<Vec<char>>()
                .windows(8)
                .map(|part| part.iter().collect())
                .collect::<Vec<String>>()
        })
        .collect()
}

pub fn assert_hold_none(outputs: &[Output], secrets: &[String]) {
    for output in outputs {
        let written = format!("{}{}", text_of(&output.stdout), text_of(&output.stderr));
        for secret in secrets {
            assert!(!written.contains(secret.as_str()), "{secret} in {written}");
        }
    }
}
