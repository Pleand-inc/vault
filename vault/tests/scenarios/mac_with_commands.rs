#![cfg(test)]

use crate::host_process::HostProcess;
use crate::support::{World, PROGRAM};
use aws_lc_rs::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM};
use aws_lc_rs::agreement::{self, EphemeralPrivateKey, PrivateKey, UnparsedPublicKey, ECDH_P256};
use aws_lc_rs::error::Unspecified;
use aws_lc_rs::hkdf::{Salt, HKDF_SHA256};
use aws_lc_rs::rand::SystemRandom;
use base64::prelude::{Engine, BASE64_STANDARD, BASE64_URL_SAFE_NO_PAD};
use serde::{Deserialize, Serialize};
use std::fs::{self, Permissions};
use std::io::Write;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

pub const STATUS: &str = r#"{"type":"asking-device-status"}"#;
pub const KEYS: &str = r#"{"type":"asking-device-keys"}"#;
pub const SERVER: &str = "https://vault.company.example";
pub const PERSON: &str = "aaaaaaaa-0000-4000-8000-000000000001";
pub const DEVICE: &str = "bbbbbbbb-0000-4000-8000-000000000001";
pub const QUESTION_KEY: [u8; 32] = [
    0x9d, 0x1c, 0x4e, 0x70, 0xb3, 0x25, 0xf8, 0x66, 0x0a, 0xd7, 0x5b, 0x31, 0xe2, 0x94, 0x47, 0xcc,
    0x18, 0x6f, 0xa0, 0x3d, 0x82, 0x59, 0xeb, 0x04, 0x77, 0xc6, 0x2f, 0x91, 0x5e, 0x0b, 0xd8, 0xa3,
];
const NAME_OF_THE_WRAPPING: &str = "pleand-vault/approval/question-key/v1";

#[derive(Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Answered {
    pub ok: bool,
    pub error: Option<String>,
    pub installed: Option<bool>,
    pub server: Option<String>,
    pub person: Option<String>,
    pub device: Option<String>,
    pub encryption_public_key: Option<String>,
    pub signature_public_key: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub server: String,
    pub person: String,
    pub device: String,
    pub question_key: String,
}

#[derive(Deserialize)]
pub struct KeptKey {
    pub key: String,
}

#[derive(Deserialize)]
pub struct KeptKeys {
    pub encryption: KeptKey,
    pub signature: KeptKey,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeptConnection {
    pub question_key: String,
    pub keys: KeptKeys,
}

fn is_built(program: PathBuf, how: &str) -> PathBuf {
    assert!(
        program.is_file(),
        "{} is not built: {how}",
        program.display()
    );
    program
}

pub fn vault_key() -> PathBuf {
    is_built(
        Path::new(PROGRAM).with_file_name("vault-key"),
        "cargo build --package vault-key",
    )
}

pub fn presence_of_the_tests() -> PathBuf {
    is_built(
        Path::new(PROGRAM).with_file_name("examples/presence_of_the_tests"),
        "cargo build --package vault-key --example presence_of_the_tests",
    )
}

pub fn write_a_program(file: &Path, script: &str) {
    fs::write(file, format!("#!/bin/sh\n{script}\n")).unwrap();
    fs::set_permissions(file, Permissions::from_mode(0o700)).unwrap();
}

pub fn answered_to(host: &mut HostProcess, request: &str) -> Answered {
    serde_json::from_str(&host.ask_for_the_text(request)).unwrap()
}

fn fill_with_the_wrapping_key(
    agreed: &[u8],
    salt: &[u8],
    key: &mut [u8],
) -> Result<(), Unspecified> {
    Salt::new(HKDF_SHA256, salt)
        .extract(agreed)
        .expand(&[NAME_OF_THE_WRAPPING.as_bytes()], HKDF_SHA256)?
        .fill(key)
}

pub fn wrapped_for(encryption_public_key: &str, person: &str, device: &str) -> String {
    let theirs = BASE64_URL_SAFE_NO_PAD
        .decode(encryption_public_key)
        .unwrap();
    let own = EphemeralPrivateKey::generate(&ECDH_P256, &SystemRandom::new()).unwrap();
    let own_public_key = own.compute_public_key().unwrap();
    let salt = [own_public_key.as_ref(), &theirs].concat();
    let mut key = [0; 32];
    agreement::agree_ephemeral(
        own,
        UnparsedPublicKey::new(&ECDH_P256, &theirs),
        Unspecified,
        |agreed| fill_with_the_wrapping_key(agreed, &salt, &mut key),
    )
    .unwrap();
    let mut sealed = QUESTION_KEY.to_vec();
    LessSafeKey::new(UnboundKey::new(&AES_256_GCM, &key).unwrap())
        .seal_in_place_append_tag(
            Nonce::assume_unique_for_key([7; 12]),
            Aad::from([NAME_OF_THE_WRAPPING, person, device].join("\n")),
            &mut sealed,
        )
        .unwrap();
    BASE64_URL_SAFE_NO_PAD.encode([&[1], own_public_key.as_ref(), &[7; 12], &sealed].concat())
}

pub fn opened_with(private_key: &str, offer: &Offer) -> Vec<u8> {
    let own =
        PrivateKey::from_private_key(&ECDH_P256, &BASE64_STANDARD.decode(private_key).unwrap())
            .unwrap();
    let wrapped = BASE64_URL_SAFE_NO_PAD.decode(&offer.question_key).unwrap();
    let (theirs, after_the_public_key) = wrapped[1..].split_at(65);
    let (nonce, sealed) = after_the_public_key.split_at(12);
    let salt = [theirs, own.compute_public_key().unwrap().as_ref()].concat();
    let mut key = [0; 32];
    agreement::agree(
        &own,
        UnparsedPublicKey::new(&ECDH_P256, theirs),
        Unspecified,
        |agreed| fill_with_the_wrapping_key(agreed, &salt, &mut key),
    )
    .unwrap();
    let mut opened = sealed.to_vec();
    LessSafeKey::new(UnboundKey::new(&AES_256_GCM, &key).unwrap())
        .open_in_place(
            Nonce::try_assume_unique_for_key(nonce).unwrap(),
            Aad::from([NAME_OF_THE_WRAPPING, &offer.person, &offer.device].join("\n")),
            &mut opened,
        )
        .unwrap()
        .to_vec()
}

pub fn offer_for(keys: &Answered) -> Offer {
    Offer {
        kind: "asking-device-connect",
        server: SERVER.to_owned(),
        person: PERSON.to_owned(),
        device: DEVICE.to_owned(),
        question_key: wrapped_for(keys.encryption_public_key.as_ref().unwrap(), PERSON, DEVICE),
    }
}

pub fn connect(host: &mut HostProcess, offer: &Offer) -> Answered {
    answered_to(host, &serde_json::to_string(offer).unwrap())
}

pub fn forget(device: &str) -> String {
    format!(r#"{{"type":"asking-device-forget","device":"{device}"}}"#)
}

pub fn output_with(command: &mut Command, input: &[u8]) -> Output {
    let mut program = command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    program.stdin.take().unwrap().write_all(input).unwrap();
    program.wait_with_output().unwrap()
}

pub struct Mac {
    pub world: World,
    pub programs: PathBuf,
}

impl Mac {
    pub fn without_its_vault_key() -> Self {
        let world = World::new();
        let programs = world.folder.join("programs");
        fs::create_dir(&programs).unwrap();
        fs::copy(PROGRAM, programs.join("vault")).unwrap();
        Self { world, programs }
    }

    pub fn new() -> Self {
        let mac = Self::without_its_vault_key();
        fs::copy(vault_key(), mac.programs.join("vault-key")).unwrap();
        fs::copy(
            presence_of_the_tests(),
            mac.programs.join("vault-key-presence"),
        )
        .unwrap();
        mac
    }

    pub fn host_at(&self, program: &Path) -> HostProcess {
        HostProcess::of_the_program(program.to_str().unwrap(), &self.world)
    }

    pub fn host(&self) -> HostProcess {
        self.host_at(&self.programs.join("vault"))
    }

    pub fn connected() -> (Self, HostProcess, Answered) {
        let mac = Self::new();
        let mut host = mac.host();
        let keys = answered_to(&mut host, KEYS);
        assert!(connect(&mut host, &offer_for(&keys)).ok);
        (mac, host, keys)
    }

    pub fn folder_of_the_settings(&self) -> PathBuf {
        self.world.home().join("Library/Application Support/vault")
    }

    pub fn connection_file(&self) -> PathBuf {
        self.folder_of_the_settings()
            .join("vault-key-connection.json")
    }

    pub fn waiting_keys_file(&self) -> PathBuf {
        self.folder_of_the_settings()
            .join("vault-key-waiting-keys.json")
    }

    pub fn bytes_of_the_connection(&self) -> Vec<u8> {
        fs::read(self.connection_file()).unwrap()
    }

    pub fn connection(&self) -> KeptConnection {
        serde_json::from_slice(&self.bytes_of_the_connection()).unwrap()
    }

    pub fn signature_with(&self, handle: &str, text: &[u8]) -> Vec<u8> {
        #[derive(Deserialize)]
        struct Signed {
            signature: String,
        }
        let output = output_with(
            Command::new(self.programs.join("vault-key-presence")).arg("sign"),
            format!(
                r#"{{"key":"{handle}","text":"{}"}}"#,
                BASE64_STANDARD.encode(text)
            )
            .as_bytes(),
        );
        let signed: Signed = serde_json::from_slice(&output.stdout).unwrap();
        BASE64_STANDARD.decode(signed.signature).unwrap()
    }
}
