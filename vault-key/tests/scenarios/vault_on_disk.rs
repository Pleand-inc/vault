#![cfg(test)]

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use vault_key::sealed::Sealed;

pub const VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD: &str =
    include_str!("../fixtures/made-by-go-without-a-master-password.json");
pub const RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE: &str = "QD50-5XKP-EEWD-RV2C-QJHE-M8HJ-9N7N-98E2";

#[derive(Serialize, Deserialize)]
struct PasswordSlot {
    kdf: String,
    iterations: u32,
    salt: String,
    wrapped: Sealed,
}

#[derive(Serialize, Deserialize)]
struct RecoverySlot {
    kdf: String,
    salt: String,
    wrapped: Sealed,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PasskeySlot {
    kdf: String,
    credential: String,
    rp_id: String,
    salt: String,
    account_salt: String,
    wrapped: Sealed,
    added_at: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultOnDisk {
    format: String,
    version: u32,
    id: String,
    created_at: String,
    updated_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    password: Option<PasswordSlot>,
    recovery: RecoverySlot,
    #[serde(default)]
    passkeys: Vec<PasskeySlot>,
    data: Sealed,
}

fn read(file: &Path) -> VaultOnDisk {
    serde_json::from_str(&fs::read_to_string(file).unwrap()).unwrap()
}

fn write(file: &Path, vault: &VaultOnDisk) {
    fs::write(file, serde_json::to_string(vault).unwrap()).unwrap();
}

pub fn add_a_passkey_to(file: &Path) {
    let of_go: VaultOnDisk =
        serde_json::from_str(VAULT_THAT_GO_WROTE_WITHOUT_A_MASTER_PASSWORD).unwrap();
    write(
        file,
        &VaultOnDisk {
            passkeys: of_go.passkeys,
            ..read(file)
        },
    );
}

pub fn take_the_master_password_out_of(file: &Path) {
    write(
        file,
        &VaultOnDisk {
            password: None,
            ..read(file)
        },
    );
}
