#![cfg(test)]

pub use crate::asking_device::{asking_device, connect_the_commands, presence_of_the_tests};

use crate::support::World;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use vault_key::enclave::HelperProgram;

impl World {
    pub fn connection_file(&self) -> PathBuf {
        self.places().of_the_first_account.connection_file
    }
}

#[derive(Clone)]
pub struct ScreenOfAMac {
    folder: PathBuf,
}

impl ScreenOfAMac {
    pub fn with_its_presence_in(folder: &Path) -> Self {
        let screen = Self {
            folder: folder.to_owned(),
        };
        symlink(presence_of_the_tests(), screen.presence().program).unwrap();
        screen
    }

    pub fn presence(&self) -> HelperProgram {
        HelperProgram {
            program: self.folder.join("vault-key-presence"),
            words: Vec::new(),
        }
    }

    fn uses_before_the_lock(&self) -> PathBuf {
        self.folder.join("uses-before-the-lock")
    }

    pub fn locks_after(&self, uses: u32) {
        let written = self.folder.join("uses-being-written");
        fs::write(&written, uses.to_string()).unwrap();
        fs::rename(written, self.uses_before_the_lock()).unwrap();
    }

    pub fn locks(&self) {
        self.locks_after(0);
    }

    pub fn unlocks(&self) {
        fs::remove_file(self.uses_before_the_lock()).unwrap();
    }
}
