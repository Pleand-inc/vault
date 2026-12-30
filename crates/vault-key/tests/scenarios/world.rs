#![cfg(test)]

use crate::folder_of_a_test;
use crate::process_of_the_keys::until_no_process_holds_the_keys_at;
use crate::vault_on_disk::{add_a_passkey_to, take_the_master_password_out_of};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey};
use sha2::Sha256;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::ops::RangeInclusive;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant};
use vault_key::enclave::{self, Agreement, Enclave, EnclaveKey};
use vault_key::enroll;
use vault_key::escapes::hex_of;
use vault_key::open_files;
use vault_key::places::{presence_file_of, Places};
use vault_key::sealed::{random_bytes, seal};
use zeroize::Zeroizing;

pub const PASSWORD: &str = "correct horse battery";
pub const RECOVERY_KEY: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
const BYTES_OF_THE_RECOVERY_KEY: [u8; 20] = [
    0x00, 0x44, 0x32, 0x14, 0xc7, 0x42, 0x54, 0xb6, 0x35, 0xcf, 0x84, 0x65, 0x3a, 0x56, 0xd7, 0xc6,
    0x75, 0xbe, 0x77, 0xdf,
];
const ITERATIONS: u32 = 100_000;
const MOST_TIME_A_PROMPT_IS_HELD: Duration = Duration::from_secs(30);

pub struct World {
    pub folder: PathBuf,
    pub id: String,
    pub vault_key: [u8; 32],
}

pub struct SoftwareEnclave {
    pub folder: PathBuf,
}

impl Enclave for SoftwareEnclave {
    fn new_key(&self) -> Result<EnclaveKey, enclave::Failure> {
        let scalar = random_bytes::<32>().unwrap();
        let secret = SecretKey::from_slice(&scalar).unwrap();
        Ok(EnclaveKey {
            handle: scalar.to_vec(),
            public_key: secret.public_key().to_sec1_bytes().to_vec(),
        })
    }

    fn shared_secret(&self, agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, enclave::Failure> {
        let mut prompts = OpenOptions::new()
            .create(true)
            .append(true)
            .open(self.folder.join("prompts"))
            .unwrap();
        writeln!(prompts, "{}", agreement.reason).unwrap();
        let held = self.folder.join("held-prompts");
        let deadline = Instant::now() + MOST_TIME_A_PROMPT_IS_HELD;
        while held.exists() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(10));
        }
        let seconds_of_the_person: u64 =
            fs::read_to_string(self.folder.join("seconds-of-a-prompt"))
                .ok()
                .and_then(|text| text.parse().ok())
                .unwrap_or(0);
        thread::sleep(Duration::from_secs(seconds_of_the_person));
        let is_refused_for_its_reason = fs::read_to_string(self.folder.join("refused-reasons"))
            .is_ok_and(|word| agreement.reason.contains(&word));
        if self.folder.join("refuse").exists() || is_refused_for_its_reason {
            return Err(enclave::Failure::Refused);
        }
        if self.folder.join("end-without-the-person").exists() {
            return Err(enclave::Failure::HelperFailed(String::from(
                "the prompt ended without the person",
            )));
        }
        let secret = SecretKey::from_slice(&agreement.handle).unwrap();
        let peer = PublicKey::from_sec1_bytes(&agreement.public_key_of_the_peer).unwrap();
        enclave::secret_from_what_two_keys_agree_on(
            secret.diffie_hellman(&peer).raw_secret_bytes().as_slice(),
        )
    }
}

pub fn value_of(name: &str) -> String {
    format!("{}5ecret5ecret", hex_of(name.as_bytes()))
}

pub fn key_entry_with_the_value(
    name: &str,
    address: &str,
    scheme_and_value: (&str, &str),
) -> String {
    let (scheme, value) = scheme_and_value;
    format!(
        r#"{{"id":"{name}","title":"{name}","url":"{address}","username":"access-key-id-of-{name}","password":"{value}","kind":"key","scheme":"{scheme}"}}"#
    )
}

pub fn key_entry(name: &str, address: &str, scheme: &str) -> String {
    key_entry_with_the_value(name, address, (scheme, &value_of(name)))
}

pub fn with_fields(entry: &str, fields: &str) -> String {
    format!("{},{fields}}}", entry.strip_suffix('}').unwrap())
}

pub fn asked(entry: &str) -> String {
    with_fields(entry, r#""level":"asked""#)
}

pub fn value_in(environment: &str, name: &str) -> String {
    value_of(&format!("{name} of {environment}"))
}

pub fn key_entry_in(environment: &str, name: &str, address: &str) -> String {
    with_fields(
        &key_entry_with_the_value(name, address, ("bearer", &value_in(environment, name))),
        &format!(r#""environment":"{environment}""#),
    )
}

pub fn entries_of(entries: &[String]) -> String {
    format!("[{}]", entries.join(","))
}

pub fn parts_of_8_characters(secret: &str) -> Vec<String> {
    let characters: Vec<char> = secret.chars().collect();
    characters
        .windows(8)
        .map(|part| part.iter().collect())
        .collect()
}

pub fn numbered_lines(numbers: RangeInclusive<usize>) -> String {
    let lines: Vec<String> = numbers.map(|number| format!("line {number}")).collect();
    format!("{}\n", lines.join("\n"))
}

pub fn places_in(folder: &Path) -> Places {
    let vault_file = folder.join("the-vault.json");
    Places {
        presence_file: presence_file_of(&vault_file),
        vault_file,
        settings_file: folder.join("vault-key.json"),
        record_file: folder.join("vault-key-record.jsonl"),
        connection_file: folder.join("vault-key-connection.json"),
        settings_of_the_owners_file: folder.join("vault-key-settings-of-the-owners.json"),
        waiting_keys_file: folder.join("vault-key-waiting-keys.json"),
        turn_file: folder.join("vault-key-turn-to-ask.lock"),
        added_keys_file: folder.join("added-keys.json"),
        socket: folder.join("agent.sock"),
    }
}

impl Drop for World {
    fn drop(&mut self) {
        if self.folder.join("held-prompts").exists() {
            self.let_the_held_prompts_end();
        }
        until_no_process_holds_the_keys_at(&self.places().socket);
        folder_of_a_test::remove(&self.folder);
    }
}

impl World {
    pub fn new() -> Self {
        open_files::raise_the_limit();
        Self {
            folder: folder_of_a_test::new_folder_in(&std::env::temp_dir(), "vk-"),
            id: STANDARD.encode(random_bytes::<16>().unwrap()),
            vault_key: random_bytes::<32>().unwrap(),
        }
    }

    pub fn places(&self) -> Places {
        places_in(&self.folder)
    }

    fn aad(&self, purpose: &str) -> String {
        format!("chrome-vault/v1/{}/{purpose}", self.id)
    }

    fn recovery_slot_of(&self, vault_key: &[u8; 32]) -> String {
        let salt = random_bytes::<16>().unwrap();
        let mut wrapping_key = [0_u8; 32];
        Hkdf::<Sha256>::new(Some(&salt), &BYTES_OF_THE_RECOVERY_KEY)
            .expand(b"chrome-vault/recovery-kek/v1", &mut wrapping_key)
            .unwrap();
        let wrapped = seal(&wrapping_key, vault_key, &self.aad("dek/recovery")).unwrap();
        format!(
            r#"{{"kdf":"HKDF-SHA256","salt":"{}","wrapped":{}}}"#,
            STANDARD.encode(salt),
            serde_json::to_string(&wrapped).unwrap(),
        )
    }

    pub fn add_a_passkey(&self) {
        add_a_passkey_to(&self.places().vault_file);
    }

    pub fn take_the_master_password_out(&self) {
        take_the_master_password_out_of(&self.places().vault_file);
    }

    pub fn write_vault_with(&self, vault_key: &[u8; 32], entries: &str) {
        let salt = random_bytes::<16>().unwrap();
        let wrapping_key =
            pbkdf2::pbkdf2_hmac_array::<Sha256, 32>(PASSWORD.as_bytes(), &salt, ITERATIONS);
        let wrapped = seal(&wrapping_key, vault_key, &self.aad("dek/password")).unwrap();
        let data = seal(vault_key, entries.as_bytes(), &self.aad("data")).unwrap();
        let text = format!(
            r#"{{"format":"chrome-vault","version":1,"id":"{}","createdAt":"","updatedAt":"","password":{{"kdf":"PBKDF2-SHA256","iterations":{ITERATIONS},"salt":"{}","wrapped":{}}},"recovery":{},"data":{}}}"#,
            self.id,
            STANDARD.encode(salt),
            serde_json::to_string(&wrapped).unwrap(),
            self.recovery_slot_of(vault_key),
            serde_json::to_string(&data).unwrap(),
        );
        fs::write(self.places().vault_file, text).unwrap();
    }

    pub fn write_vault(&self, entries: &str) {
        self.write_vault_with(&self.vault_key, entries);
    }

    pub fn enclave(&self) -> SoftwareEnclave {
        SoftwareEnclave {
            folder: self.folder.clone(),
        }
    }

    pub fn enroll(&self) {
        self.enroll_with(PASSWORD).unwrap();
    }

    pub fn enroll_with(&self, typed: &str) -> Result<(), enroll::Failure> {
        enroll::enroll(&self.places(), &self.enclave(), &|_prompt| {
            Ok(typed.to_owned())
        })
    }

    pub fn prompts(&self) -> Vec<String> {
        fs::read_to_string(self.folder.join("prompts"))
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    pub fn refuse_the_next_prompts(&self) {
        fs::write(self.folder.join("refuse"), "").unwrap();
    }

    pub fn let_the_held_prompts_end(&self) {
        fs::remove_file(self.folder.join("held-prompts")).unwrap();
    }
}
