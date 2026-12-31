use super::{Failure, Proven};
use crate::administrator::{Administrator, PlacesOfTheVault};
use crate::bundle::{Bundle, NAME_OF_THE_PROGRAM};
use crate::folders::new_folder;
use crate::installed::Installed;
use crate::replacing::{Owner, Replacement};
use crate::turn::Turn;
use crate::version::is_newer;
use rustix::process::geteuid;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::time::Duration;

const TIME_OF_AN_ANSWER: Duration = Duration::from_secs(10);
const VARIABLE_OF_THE_PROGRAM: &str = "VAULT_BIN_DIR";
const VARIABLE_OF_THE_EXTENSION: &str = "VAULT_EXT_DIR";
const START_OF_A_FOLDER_OF_THE_ADMINISTRATOR: &str = "vault-update-";
const START_OF_A_FOLDER_OF_A_USER: &str = "vault-update-apply-";
const EACH_RIGHT: u32 = 0o777;
const FOR_THE_OWNER_ALONE: u32 = 0o700;

pub struct Workplace {
    folder: PathBuf,
    places: PlacesOfTheVault,
    owner: Option<Owner>,
}

fn places_in(value_of: fn(&str) -> Option<OsString>) -> Option<PlacesOfTheVault> {
    let folder_in = |name| {
        value_of(name)
            .filter(|folder| !folder.is_empty())
            .map(PathBuf::from)
    };
    Some(PlacesOfTheVault {
        folder_of_the_program: folder_in(VARIABLE_OF_THE_PROGRAM)?,
        extension: folder_in(VARIABLE_OF_THE_EXTENSION)?,
    })
}

fn is_of_the_user_alone(folder: &Path, user: u32) -> bool {
    fs::symlink_metadata(folder).is_ok_and(|metadata| {
        metadata.is_dir()
            && metadata.uid() == user
            && metadata.mode() & EACH_RIGHT == FOR_THE_OWNER_ALONE
    })
}

impl Workplace {
    fn of_the_administrator(administrator: &Administrator) -> Result<Self, Failure> {
        let folder = new_folder(
            &administrator.folder_of_the_copies,
            START_OF_A_FOLDER_OF_THE_ADMINISTRATOR,
        )
        .map_err(Failure::Folder)?;
        if !is_of_the_user_alone(&folder, administrator.user) {
            return Err(Failure::FolderOfAnother(folder));
        }
        Ok(Self {
            folder,
            places: administrator.places.clone(),
            owner: Some(Owner {
                user: administrator.user,
                group: administrator.group,
            }),
        })
    }

    pub fn of(
        administrator: &Administrator,
        value_of: fn(&str) -> Option<OsString>,
    ) -> Result<Self, Failure> {
        if geteuid().as_raw() == administrator.user {
            return Self::of_the_administrator(administrator);
        }
        let places = places_in(value_of).ok_or(Failure::NoAdministratorOfMacos)?;
        Ok(Self {
            folder: new_folder(&env::temp_dir(), START_OF_A_FOLDER_OF_A_USER)
                .map_err(Failure::Folder)?,
            places,
            owner: None,
        })
    }

    pub fn folder(&self) -> &Path {
        &self.folder
    }

    pub fn is_of_an_administrator(&self) -> bool {
        self.owner.is_some()
    }

    fn turn_of(&self, owner: &Owner) -> Result<Turn, Failure> {
        let folder = self
            .places
            .folder_of_the_vault_given_to(owner)
            .map_err(Failure::NotReplaced)?;
        Turn::of(owner.user, &folder).map_err(Failure::Turn)
    }

    fn refuse_an_older_version(&self, owner: &Owner, version: &str) -> Result<(), Failure> {
        let program = self.places.folder_of_the_program.join(NAME_OF_THE_PROGRAM);
        match (Installed { program }).version_within(TIME_OF_AN_ANSWER, owner.user) {
            Some(installed) if is_newer(&installed, version) => Err(Failure::Older {
                installed,
                version: version.to_owned(),
            }),
            Some(_) | None => Ok(()),
        }
    }

    fn replace_with(&self, bundle: &Bundle, steps: &mut Vec<String>) -> Result<(), Failure> {
        Replacement {
            places: self.places.clone(),
            owner: self.owner.clone(),
        }
        .install(bundle, steps)
        .map_err(Failure::NotReplaced)
    }

    pub fn install(&self, proven: &Proven, steps: &mut Vec<String>) -> Result<(), Failure> {
        let bundle = Bundle::taken_from(&proven.file, &self.folder.join("bundle"))
            .map_err(Failure::Bundle)?;
        let Some(owner) = &self.owner else {
            return self.replace_with(&bundle, steps);
        };
        let turn = self.turn_of(owner)?;
        self.refuse_an_older_version(owner, &proven.version)?;
        let replaced = self.replace_with(&bundle, steps);
        drop(turn);
        replaced
    }
}
