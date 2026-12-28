#![cfg(test)]

use serde::Deserialize;
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use vault_file::changing::{new_vault, with_entries, NewVault};
use vault_file::entry::{Entry, Field};
use vault_file::form::{self, Vault};
use vault_file::place::Folders;
use vault_file::sealed::random_bytes;

pub const PASSWORD: &str = "correct horse battery";
pub const ONE_LOGIN: &str = r#"[{"id":"one","password":"S3cret!pw","title":"메일"}]"#;

pub type FieldsAsWritten = BTreeMap<String, Box<RawValue>>;

pub struct World {
    pub folder: PathBuf,
}

impl Drop for World {
    fn drop(&mut self) {
        let removed = fs::remove_dir_all(&self.folder);
        assert!(
            removed.is_ok() || thread::panicking(),
            "{}: {removed:?}",
            self.folder.display()
        );
    }
}

impl World {
    pub fn new() -> Self {
        let number = u64::from_be_bytes(random_bytes().unwrap());
        let folder = env::temp_dir().join(format!("vault-file-{number:016x}"));
        fs::create_dir(&folder).unwrap();
        Self { folder }
    }

    pub fn folders(&self) -> Folders {
        Folders {
            home: self.folder.join("home"),
            of_the_configuration: self.folder.join("configuration"),
        }
    }

    pub fn configuration_file(&self) -> PathBuf {
        self.folder.join("configuration").join("config.json")
    }

    pub fn write_the_configuration(&self, text: &str) {
        fs::create_dir_all(self.folder.join("configuration")).unwrap();
        fs::write(self.configuration_file(), text).unwrap();
    }

    pub fn vault_file(&self) -> PathBuf {
        self.folder.join("vault.json")
    }
}

pub fn raw(json: &str) -> Box<RawValue> {
    RawValue::from_string(json.to_owned()).unwrap()
}

pub fn text_in(raw: &RawValue) -> String {
    serde_json::from_str(raw.get()).unwrap()
}

pub fn fields_in(text: &str) -> FieldsAsWritten {
    serde_json::from_str(text).unwrap()
}

pub fn json_of(fields: &FieldsAsWritten) -> String {
    serde_json::to_string(fields).unwrap()
}

pub fn vault_from(fields: &FieldsAsWritten) -> Vault {
    form::read(json_of(fields).as_bytes()).unwrap()
}

pub fn fields_of(vault: &Vault) -> FieldsAsWritten {
    fields_in(&vault.text().unwrap())
}

pub fn entries_from(json: &str) -> Vec<Entry> {
    serde_json::from_str(json).unwrap()
}

pub fn json_of_entries(entries: &[Entry]) -> String {
    serde_json::to_string(entries).unwrap()
}

pub fn ids_of(entries: &[&Entry]) -> Vec<String> {
    entries
        .iter()
        .map(|entry| entry.text(Field::Id).to_owned())
        .collect()
}

pub fn vault_with(entries: &str) -> NewVault {
    let made = new_vault(PASSWORD).unwrap();
    NewVault {
        vault: with_entries(made.vault, &made.key, &entries_from(entries)).unwrap(),
        ..made
    }
}

pub fn names_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .unwrap()
        .map(|found| found.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

#[derive(Deserialize)]
pub struct SealedAsWritten {
    pub iv: String,
    pub ct: String,
}

#[derive(Deserialize)]
pub struct SlotAsWritten {
    pub salt: String,
    pub iterations: Option<u32>,
    pub wrapped: SealedAsWritten,
}

pub fn slot_in(fields: &FieldsAsWritten, name: &str) -> SlotAsWritten {
    serde_json::from_str(fields[name].get()).unwrap()
}

pub fn data_in(fields: &FieldsAsWritten) -> SealedAsWritten {
    serde_json::from_str(fields["data"].get()).unwrap()
}
