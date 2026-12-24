use crate::entry::Entry;
use crate::form::Vault;
use crate::sealed;
use crate::unlocking::{self, VaultKey};

#[derive(Debug)]
pub enum Failure {
    NoMasterPassword,
    Key(unlocking::Failure),
    EntriesNotOpened(sealed::Failure),
    NotEntries(serde_json::Error),
}

pub fn key_from_password(vault: &Vault, typed: &str) -> Result<VaultKey, Failure> {
    let slot = vault.password.as_ref().ok_or(Failure::NoMasterPassword)?;
    unlocking::key_from_password(&vault.id, slot, typed).map_err(Failure::Key)
}

pub fn key_from_recovery_key(vault: &Vault, typed: &str) -> Result<VaultKey, Failure> {
    unlocking::key_from_recovery_key(&vault.id, &vault.recovery, typed).map_err(Failure::Key)
}

pub fn entries_of(vault: &Vault, key: &VaultKey) -> Result<Vec<Entry>, Failure> {
    let Some(data) = &vault.data else {
        return Ok(Vec::new());
    };
    let text =
        unlocking::open_the_entries(&vault.id, data, key).map_err(Failure::EntriesNotOpened)?;
    serde_json::from_slice(&text).map_err(Failure::NotEntries)
}
