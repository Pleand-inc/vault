use crate::sentences;
use std::ffi::OsString;
use std::fmt;
use std::path::{Path, PathBuf};
use vault_file::place::{self, Folders, Location};

const VARIABLE_OF_THE_FILE: &str = "VAULT_FILE";

#[derive(Debug)]
pub enum Failure {
    VariableNotUnicode(OsString),
    NoFolders(place::Failure),
    Place(place::Failure, PathBuf),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::VariableNotUnicode(value) => write!(
                formatter,
                "{VARIABLE_OF_THE_FILE} 를 글자로 읽을 수 없습니다: {}",
                value.display()
            ),
            Self::NoFolders(cause) => {
                formatter.write_str(&sentences::of_a_place(cause, Path::new("")))
            }
            Self::Place(cause, folder) => {
                formatter.write_str(&sentences::of_a_place(cause, folder))
            }
        }
    }
}

pub struct Surroundings {
    pub value_of: fn(&str) -> Option<OsString>,
}

impl Surroundings {
    pub fn folders(&self) -> Result<Folders, Failure> {
        place::folders_from(self.value_of).map_err(Failure::NoFolders)
    }

    fn variable(&self) -> Result<Option<String>, Failure> {
        (self.value_of)(VARIABLE_OF_THE_FILE)
            .map(OsString::into_string)
            .transpose()
            .map_err(Failure::VariableNotUnicode)
    }

    fn location_under_the_folders(&self, variable: Option<&str>) -> Result<Location, Failure> {
        let folders = self.folders()?;
        place::find(&folders, variable)
            .map_err(|cause| Failure::Place(cause, folders.of_the_configuration))
    }

    pub fn location_without_the_variable(&self) -> Result<Location, Failure> {
        self.location_under_the_folders(None)
    }

    pub fn location(&self) -> Result<Location, Failure> {
        let variable = self.variable()?;
        let without_a_home = place::find_without_a_home(variable.as_deref())
            .map_err(|cause| Failure::Place(cause, PathBuf::new()))?;
        match without_a_home {
            Some(location) => Ok(location),
            None => self.location_under_the_folders(variable.as_deref()),
        }
    }
}
