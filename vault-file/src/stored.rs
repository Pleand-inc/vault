use crate::access;
use crate::form::{self, Vault};
use crate::hexadecimal::hexadecimal_of;
use crate::write::{self, write_whole};
use sha2::{Digest, Sha256};
use std::fs;
use std::io;
use std::path::Path;

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    Form(form::Failure),
    NotJson(serde_json::Error),
    NotWritten(write::Failure),
}

pub fn bytes_in(file: &Path) -> io::Result<Option<Vec<u8>>> {
    match fs::read(file) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(cause),
    }
}

#[must_use]
pub fn revision_of(bytes: &[u8]) -> String {
    hexadecimal_of(&Sha256::digest(bytes))
}

pub fn vault_in(file: &Path) -> Result<Option<Vault>, Failure> {
    bytes_in(file)
        .map_err(Failure::NotRead)?
        .map(|bytes| form::read(&bytes))
        .transpose()
        .map_err(Failure::Form)
}

pub fn write_the_vault(file: &Path, vault: &Vault) -> Result<(), Failure> {
    let text = vault.text().map_err(Failure::NotJson)?;
    write_whole(file, text.as_bytes()).map_err(Failure::NotWritten)
}

pub fn is_open_to_others(file: &Path) -> io::Result<bool> {
    access::is_open_to_others(file)
}
