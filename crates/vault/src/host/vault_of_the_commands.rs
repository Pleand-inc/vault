use crate::key;
use crate::own_file::OwnFile;
use crate::vault_in_wsl;
use std::ffi::OsString;
use std::io;
use std::process::Command;

#[derive(Clone)]
pub struct VaultOfTheCommands {
    pub own_file: OwnFile,
    pub value_of: fn(&str) -> Option<OsString>,
}

impl VaultOfTheCommands {
    pub fn as_the_part(&self, words: &[&str]) -> io::Result<Command> {
        if cfg!(windows) {
            vault_in_wsl::as_the_part(self.value_of, words)
        } else {
            self.own_file.as_the_part(words)
        }
    }

    pub fn may_hold_a_connection(&self) -> bool {
        cfg!(windows) || key::is_installed(&self.own_file).is_ok_and(|installed| installed)
    }
}
