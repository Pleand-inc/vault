use crate::configuration::{self, Configuration};
use std::ffi::OsString;
use std::io;
use std::path::{self, Component, Path, PathBuf};

#[derive(Debug)]
pub enum Failure {
    NoHome,
    NoFolderOfConfigurations,
    Configuration(configuration::Failure),
    NotAbsolute(io::Error),
}

pub struct Folders {
    pub home: PathBuf,
    pub of_the_configuration: PathBuf,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Source {
    Variable,
    ConfigurationFile(PathBuf),
    Default,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Location {
    pub file: PathBuf,
    pub source: Source,
}

pub enum Named {
    ByTheVariable(String),
    ByTheConfiguration(String),
    ByNobody,
}

fn is_of_a_folder(value: &OsString) -> bool {
    !value.is_empty()
}

pub fn folders_from(value_of: impl Fn(&str) -> Option<OsString>) -> Result<Folders, Failure> {
    let folder_of = |name: &str| value_of(name).filter(is_of_a_folder).map(PathBuf::from);
    let home =
        folder_of(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).ok_or(Failure::NoHome)?;
    let of_configurations = if cfg!(windows) {
        folder_of("AppData").ok_or(Failure::NoFolderOfConfigurations)?
    } else if cfg!(target_os = "macos") {
        home.join("Library").join("Application Support")
    } else {
        folder_of("XDG_CONFIG_HOME").unwrap_or_else(|| home.join(".config"))
    };
    Ok(Folders {
        home,
        of_the_configuration: of_configurations.join("vault"),
    })
}

#[must_use]
pub fn default_file_in(folder_of_the_configuration: &Path) -> PathBuf {
    folder_of_the_configuration.join("vault.json")
}

fn is_set(variable: Option<&str>) -> bool {
    variable.is_some_and(|written| !written.is_empty())
}

#[must_use]
pub fn named(variable: Option<&str>, configured: Option<String>) -> Named {
    match (variable, configured) {
        (Some(written), _) if is_set(variable) => Named::ByTheVariable(written.to_owned()),
        (_, Some(written)) => Named::ByTheConfiguration(written),
        (_, None) => Named::ByNobody,
    }
}

#[must_use]
pub fn path_from(written: &str, home: &Path) -> PathBuf {
    match written.strip_prefix("~/") {
        Some(under_home) => home.join(under_home),
        None => PathBuf::from(written),
    }
}

#[must_use]
pub fn without_steps_up(path: &Path) -> PathBuf {
    let mut kept = Vec::new();
    for part in path.components() {
        match part {
            Component::ParentDir => match kept.last() {
                Some(Component::Normal(_)) => {
                    kept.pop();
                }
                Some(Component::RootDir) => {}
                None | Some(Component::Prefix(_) | Component::ParentDir | Component::CurDir) => {
                    kept.push(part);
                }
            },
            Component::CurDir => {}
            Component::Prefix(_) | Component::RootDir | Component::Normal(_) => kept.push(part),
        }
    }
    kept.into_iter().collect()
}

fn absolute(path: PathBuf) -> Result<PathBuf, Failure> {
    path::absolute(path)
        .map(|path| without_steps_up(&path))
        .map_err(Failure::NotAbsolute)
}

pub fn absolute_path_from(written: &str, home: &Path) -> Result<PathBuf, Failure> {
    absolute(if written == "~" {
        home.to_owned()
    } else {
        path_from(written, home)
    })
}

fn is_under_the_home(written: &str) -> bool {
    written == "~" || written.starts_with("~/")
}

pub fn find_without_a_home(variable: Option<&str>) -> Result<Option<Location>, Failure> {
    let Some(written) =
        variable.filter(|written| !written.is_empty() && !is_under_the_home(written))
    else {
        return Ok(None);
    };
    Ok(Some(Location {
        file: absolute(PathBuf::from(written))?,
        source: Source::Variable,
    }))
}

pub fn find(folders: &Folders, variable: Option<&str>) -> Result<Location, Failure> {
    let folder = &folders.of_the_configuration;
    let configured = if is_set(variable) {
        None
    } else {
        configuration::read_in::<Configuration>(folder)
            .map_err(Failure::Configuration)?
            .vault_file
            .filter(|written| !written.is_empty())
    };
    let (written, source) = match named(variable, configured) {
        Named::ByTheVariable(written) => (written, Source::Variable),
        Named::ByTheConfiguration(written) => (
            written,
            Source::ConfigurationFile(configuration::file_in(folder)),
        ),
        Named::ByNobody => {
            return Ok(Location {
                file: default_file_in(folder),
                source: Source::Default,
            })
        }
    };
    Ok(Location {
        file: absolute_path_from(&written, &folders.home)?,
        source,
    })
}
