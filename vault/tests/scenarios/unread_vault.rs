#![cfg(test)]

use crate::computer::Computer;
use crate::installation::texts_under;
use crate::servers::{Answer, Server};
use crate::support::{said_by, Said};
use crate::written_program::write_a_program;
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

pub struct UnreadVault {
    computer: Computer,
    server: Server,
    file: PathBuf,
}

impl UnreadVault {
    pub fn new() -> Self {
        let server = Server::that_answers(|_| Answer::of(404));
        let mut computer = Computer::with_the_source(&server);
        let programs = computer.world.folder.join("programs");
        fs::create_dir(&programs).unwrap();
        fs::copy(&computer.program, programs.join("vault")).unwrap();
        computer.program = programs.join("vault");
        write_a_program(&programs.join("vault-key"), r#"echo > "${0%/*}/started""#);
        server.now_answers(computer.release("1.1.9").answers());
        let file = computer.world.folder.join("pipe");
        let made = Command::new("/usr/bin/mkfifo").arg(&file).status().unwrap();
        assert!(made.success());
        let unread = Self {
            computer,
            server,
            file,
        };
        unread
            .computer
            .world
            .write_the_configuration(r#"{"vaultFile":"~/vault.json"}"#);
        fs::create_dir(unread.folder_of_the_registration()).unwrap();
        fs::write(
            unread
                .folder_of_the_registration()
                .join("com.pleand.vault.json"),
            "{}",
        )
        .unwrap();
        unread
    }

    pub fn folder_of_the_registration(&self) -> PathBuf {
        self.computer.world.home().join("hosts")
    }

    pub fn said(&self, line: &[&str]) -> Said {
        said_by(
            self.computer
                .command_without_a_terminal(line)
                .env("VAULT_FILE", &self.file),
        )
    }

    pub fn assert_that_vault_key_was_not_started(&self) {
        assert!(!self.computer.program.with_file_name("started").exists());
    }

    pub fn settings_and_registration(&self) -> BTreeMap<String, String> {
        texts_under(&self.computer.world.home())
    }

    pub fn assert_that_no_request_was_sent(&self) {
        assert_eq!(self.server.paths(), [""; 0]);
    }
}
