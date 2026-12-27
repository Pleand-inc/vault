#![cfg(test)]

use crate::support::{copy_the_program_to, said_by, Said, World};
use crate::written_program::write_a_program;
use std::ffi::{OsStr, OsString};
use std::fs;
use std::os::unix::ffi::OsStringExt;
use std::path::PathBuf;
use std::process::Command;

const WRITES_ITS_WORDS: &str = r#"printf '%s\0' "$@" > "${0%/*}/words""#;

pub struct ComputerWithAKeyProgram {
    pub world: World,
    pub programs: PathBuf,
}

impl ComputerWithAKeyProgram {
    pub fn without_vault_key() -> Self {
        let world = World::new();
        let programs = world.folder.join("programs");
        fs::create_dir(&programs).unwrap();
        copy_the_program_to(&programs.join("vault"));
        Self { world, programs }
    }

    pub fn whose_vault_key_does(script: &str) -> Self {
        let computer = Self::without_vault_key();
        write_a_program(
            &computer.vault_key(),
            &format!("{WRITES_ITS_WORDS}\n{script}"),
        );
        computer
    }

    pub fn new() -> Self {
        Self::whose_vault_key_does("exit 0")
    }

    pub fn vault(&self) -> PathBuf {
        self.programs.join("vault")
    }

    pub fn vault_key(&self) -> PathBuf {
        self.programs.join("vault-key")
    }

    pub fn command<Word: AsRef<OsStr>>(&self, words: &[Word]) -> Command {
        let mut command = Command::new(self.vault());
        self.world.surround(&mut command);
        command.arg("key").args(words);
        command
    }

    pub fn said(&self, words: &[&str]) -> Said {
        said_by(&mut self.command(words))
    }

    pub fn has_started_vault_key(&self) -> bool {
        self.programs.join("words").exists()
    }

    pub fn words_of_vault_key(&self) -> Vec<OsString> {
        let written = fs::read(self.programs.join("words")).unwrap();
        written
            .strip_suffix(b"\0")
            .unwrap()
            .split(|byte| *byte == 0)
            .map(|word| OsString::from_vec(word.to_owned()))
            .collect()
    }

    pub fn text_beside_vault_key(&self, name: &str) -> String {
        fs::read_to_string(self.programs.join(name)).unwrap()
    }
}
