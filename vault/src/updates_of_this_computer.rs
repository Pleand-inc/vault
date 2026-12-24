use crate::registration::path_of_this_program;
use crate::sentences;
use crate::surroundings::{self, Surroundings};
use std::fmt;
use std::io;
use std::path::PathBuf;
use std::time::Duration;
use vault_file::configuration;
use vault_update::asking::{self, Installation, InstalledProgram};
use vault_update::build::Build;
use vault_update::downloading::{self, Downloaded};
use vault_update::updates::{self, Updates};

#[derive(Debug)]
pub enum Failure {
    Surroundings(surroundings::Failure),
    Configuration(configuration::Failure, PathBuf),
    NoUpdates(updates::Failure),
    NotDownloaded(downloading::Failure),
    NoPathOfThisProgram(io::Error),
    NotInstalled(asking::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Surroundings(cause) => cause.fmt(formatter),
            Self::Configuration(cause, folder) => {
                formatter.write_str(&sentences::of_the_configuration(cause, folder))
            }
            Self::NoUpdates(cause) => cause.fmt(formatter),
            Self::NotDownloaded(cause) => cause.fmt(formatter),
            Self::NoPathOfThisProgram(cause) => {
                write!(formatter, "이 실행 파일의 경로를 알 수 없습니다 ({cause})")
            }
            Self::NotInstalled(cause) => cause.fmt(formatter),
        }
    }
}

pub fn surroundings_of_an_update(
    surroundings: &Surroundings,
) -> Result<updates::Surroundings, Failure> {
    let folders = surroundings.folders().map_err(Failure::Surroundings)?;
    let configuration = configuration::read_in(&folders.of_the_configuration)
        .map_err(|cause| Failure::Configuration(cause, folders.of_the_configuration.clone()))?;
    Ok(updates::Surroundings {
        value_of: surroundings.value_of,
        folders,
        configuration,
    })
}

pub fn updates_for(surroundings: &Surroundings, build: &Build) -> Result<Updates, Failure> {
    Updates::of(build.clone(), surroundings_of_an_update(surroundings)?).map_err(Failure::NoUpdates)
}

pub fn download(updates: &Updates) -> Result<Downloaded, Failure> {
    updates.download().map_err(Failure::NotDownloaded)
}

pub fn install(
    downloaded: &Downloaded,
    build: &Build,
    wait: Duration,
) -> Result<Installation, Failure> {
    let program = path_of_this_program().map_err(Failure::NoPathOfThisProgram)?;
    InstalledProgram::of(&program, &build.administrator)
        .and_then(|installed| installed.install(downloaded, wait))
        .map_err(Failure::NotInstalled)
}
