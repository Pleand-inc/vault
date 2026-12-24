use crate::configuration::{self, Configuration};
use crate::place::{self, absolute_path_from, Folders};
use crate::write::{self, write_whole};
use std::path::{Path, PathBuf};

#[derive(Debug)]
pub enum Failure {
    NoPath(place::Failure),
    NotUnicode(PathBuf),
    NotRead(configuration::Failure),
    NotJson(serde_json::Error),
    NotWritten(write::Failure),
}

pub fn change(folders: &Folders, change: impl FnOnce(&mut Configuration)) -> Result<(), Failure> {
    let folder = &folders.of_the_configuration;
    let mut configuration = configuration::read_in(folder).map_err(Failure::NotRead)?;
    change(&mut configuration);
    let text = serde_json::to_string_pretty(&configuration).map_err(Failure::NotJson)?;
    write_whole(
        &configuration::file_in(folder),
        format!("{text}\n").as_bytes(),
    )
    .map_err(Failure::NotWritten)
}

fn text_of(path: &Path) -> Result<String, Failure> {
    path.to_str()
        .map(ToOwned::to_owned)
        .ok_or_else(|| Failure::NotUnicode(path.to_owned()))
}

pub fn use_the_file(folders: &Folders, written: &str) -> Result<PathBuf, Failure> {
    let file = absolute_path_from(written, &folders.home).map_err(Failure::NoPath)?;
    let named = text_of(&file)?;
    change(folders, |configuration| {
        configuration.vault_file = Some(named);
    })?;
    Ok(file)
}

pub fn remember_the_folder_of_a_recovery_key(
    folders: &Folders,
    folder: &Path,
) -> Result<(), Failure> {
    let named = text_of(folder)?;
    change(folders, |configuration| {
        configuration.recovery_key_dir = Some(named);
    })
}

pub fn folder_for_a_recovery_key(folders: &Folders) -> Result<PathBuf, Failure> {
    let configuration: Configuration =
        configuration::read_in(&folders.of_the_configuration).map_err(Failure::NotRead)?;
    Ok(configuration
        .recovery_key_dir
        .filter(|written| !written.is_empty())
        .map_or_else(
            || folders.home.join("Documents").join("vault-recovery"),
            PathBuf::from,
        ))
}
