use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    NotAConfiguration(serde_json::Error),
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NameOfTheVaultFile {
    pub vault_file: Option<String>,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Configuration {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vault_file: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recovery_key_dir: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub update_source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub update_token: Option<String>,
}

#[must_use]
pub fn file_in(folder: &Path) -> PathBuf {
    folder.join("config.json")
}

pub fn read_in<Part: DeserializeOwned + Default>(folder: &Path) -> Result<Part, Failure> {
    match fs::read_to_string(file_in(folder)) {
        Ok(text) => serde_json::from_str(&text).map_err(Failure::NotAConfiguration),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(Part::default()),
        Err(cause) => Err(Failure::NotRead(cause)),
    }
}
