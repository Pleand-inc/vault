use crate::sentences;
use crate::surroundings::{self, Surroundings};
use std::fmt;
use std::path::{Path, PathBuf};
use vault_file::configuration;
use vault_file::place::Source;
use vault_file::settings::{self, use_the_file};
use vault_file::stored::{is_open_to_others, vault_in};

#[derive(Debug)]
pub enum Failure {
    Surroundings(surroundings::Failure),
    NotSet(settings::Failure, PathBuf),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Surroundings(cause) => cause.fmt(formatter),
            Self::NotSet(cause, folder) => {
                formatter.write_str(&sentences::of_a_setting(cause, folder))
            }
        }
    }
}

pub fn name_of(source: &Source) -> String {
    match source {
        Source::Variable => String::from("VAULT_FILE 환경변수"),
        Source::ConfigurationFile(file) => format!("설정 파일 {}", file.display()),
        Source::Default => String::from("기본값"),
    }
}

fn state_of(file: &Path) -> String {
    match vault_in(file) {
        Err(cause) => format!(
            "  상태: 읽을 수 없음 ({})\n",
            sentences::of_the_stored_file(&cause, file)
        ),
        Ok(None) => String::from("  상태: 없음 (vault file init 으로 만드세요)\n"),
        Ok(Some(_vault)) if matches!(is_open_to_others(file), Ok(true)) => String::from(
            "  상태: 금고 있음\n  경고: 다른 사용자도 읽을 수 있는 권한입니다. chmod 600 을 권합니다.\n",
        ),
        Ok(Some(_vault)) => String::from("  상태: 금고 있음\n"),
    }
}

pub fn told(surroundings: &Surroundings) -> Result<String, Failure> {
    let location = surroundings.location().map_err(Failure::Surroundings)?;
    Ok(format!(
        "{}\n  설정: {}\n{}",
        location.file.display(),
        name_of(&location.source),
        state_of(&location.file)
    ))
}

pub fn set(surroundings: &Surroundings, written: &str) -> Result<String, Failure> {
    let folders = surroundings.folders().map_err(Failure::Surroundings)?;
    let file = use_the_file(&folders, written)
        .map_err(|cause| Failure::NotSet(cause, folders.of_the_configuration.clone()))?;
    Ok(format!(
        "금고 위치를 {} 로 정했습니다.\n  설정 파일: {}\n",
        file.display(),
        configuration::file_in(&folders.of_the_configuration).display()
    ))
}
