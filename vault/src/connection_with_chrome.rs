use crate::place_of_the_file::name_of;
use crate::registration::{self, folder_of_the_user, KEY_OF_THE_REGISTRY};
use crate::surroundings::{self, Surroundings};
use std::fmt;
use std::path::{Path, PathBuf};
use vault_file::place::Location;

#[derive(Debug)]
pub enum Failure {
    Surroundings(surroundings::Failure),
    Registration(registration::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Surroundings(cause) => cause.fmt(formatter),
            Self::Registration(cause) => cause.fmt(formatter),
        }
    }
}

fn folder_named(surroundings: &Surroundings, folder: Option<&str>) -> Result<PathBuf, Failure> {
    match folder {
        Some(folder) => Ok(PathBuf::from(folder)),
        None => surroundings
            .folders()
            .map(|folders| folder_of_the_user(&folders))
            .map_err(Failure::Surroundings),
    }
}

fn line_on_the_registry(file: &Path) -> String {
    if cfg!(windows) {
        format!(
            "  레지스트리: HKCU\\{KEY_OF_THE_REGISTRY} → {}\n",
            file.display()
        )
    } else {
        String::new()
    }
}

fn warning_of_another_file(surroundings: &Surroundings, of_chrome: &Location) -> String {
    match surroundings.location() {
        Ok(of_the_shell) if of_the_shell.file != of_chrome.file => {
            let file = of_the_shell.file.display().to_string();
            format!("\n주의: 이 셸은 VAULT_FILE 로 {file} 를 쓰지만 Chrome 은 그 환경변수를 모릅니다.\n  같은 파일을 쓰려면: vault file use {file:?}\n")
        }
        Ok(_) | Err(_) => String::new(),
    }
}

pub fn connect(surroundings: &Surroundings, folder: Option<&str>) -> Result<String, Failure> {
    let registered = registration::register_in(&folder_named(surroundings, folder)?)
        .map_err(Failure::Registration)?;
    let of_chrome = surroundings
        .location_without_the_variable()
        .map_err(Failure::Surroundings)?;
    Ok(format!(
        "Chrome 확장과 연결했습니다.\n  호스트 설정: {}\n{}  호스트 실행 파일: {}\n  Chrome 이 쓸 금고 파일: {} ({})\n{}\n확장이 열려 있으면 팝업을 다시 여세요. 실행 파일을 옮기면 이 명령을 다시 실행해야 합니다.\n",
        registered.file.display(),
        line_on_the_registry(&registered.file),
        registered.program.display(),
        of_chrome.file.display(),
        name_of(&of_chrome.source),
        warning_of_another_file(surroundings, &of_chrome),
    ))
}

pub fn disconnect(surroundings: &Surroundings, folder: Option<&str>) -> Result<String, Failure> {
    registration::take_away_from(&folder_named(surroundings, folder)?)
        .map(|file| format!("Chrome 연결을 해제했습니다: {}\n", file.display()))
        .map_err(Failure::Registration)
}
