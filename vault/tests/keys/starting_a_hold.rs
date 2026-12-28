#![cfg(test)]

use crate::commands::{command_of_the_part, input_of, text_of, vault_key, Started};
use crate::home::Home;
use crate::process_of_the_keys::when;
use crate::world::World;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs::{self, File};
use std::io::Read;
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};

pub const LINE_OF_OPEN_KEYS: &str = "키를 열었습니다.\n";
pub const KEY_OF_ANOTHER_VAULT: [u8; 32] = [7; 32];

pub fn line_of(vault_key: &[u8]) -> String {
    format!("{}\n", STANDARD.encode(vault_key))
}

pub fn output_when_it_ended(command: &mut Command) -> Output {
    let mut started = Started {
        child: command
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap(),
    };
    when(|| started.child.try_wait().unwrap().is_some());
    let mut output = Output {
        status: started.child.wait().unwrap(),
        stdout: Vec::new(),
        stderr: Vec::new(),
    };
    let mut stdout = started.child.stdout.take().unwrap();
    stdout.read_to_end(&mut output.stdout).unwrap();
    let mut stderr = started.child.stderr.take().unwrap();
    stderr.read_to_end(&mut output.stderr).unwrap();
    output
}

pub struct Holding {
    pub process: Started,
    errors: PathBuf,
}

impl Holding {
    pub fn errors(&self) -> String {
        text_of(&fs::read(&self.errors).unwrap())
    }
}

impl Home {
    pub fn command_of_a_hold_of(&self, vault: &World, line: &str) -> Command {
        let mut command = command_of_the_part(self, &["hold"]);
        command
            .arg(vault.places().vault_file)
            .env_remove("VAULT_FILE")
            .stdin(input_of(self, line));
        command
    }

    pub fn command_of_a_hold_with(&self, line: &str) -> Command {
        self.command_of_a_hold_of(&self.world, line)
    }

    pub fn output_of_a_hold_with(&self, line: &str) -> Output {
        output_when_it_ended(&mut self.command_of_a_hold_with(line))
    }

    pub fn holds_by(&self, command: &mut Command) -> Holding {
        let [output, errors] =
            ["output-of-the-hold", "errors-of-the-hold"].map(|name| self.folder.join(name));
        let mut process = Started {
            child: command
                .stdout(File::create(&output).unwrap())
                .stderr(File::create(&errors).unwrap())
                .spawn()
                .unwrap(),
        };
        let written = || text_of(&fs::read(&output).unwrap());
        when(|| !written().is_empty() || process.child.try_wait().unwrap().is_some());
        let holding = Holding { process, errors };
        assert_eq!(written(), LINE_OF_OPEN_KEYS, "{}", holding.errors());
        holding
    }

    pub fn holds_its_keys(&self) -> Holding {
        self.holds_by(&mut self.command_of_a_hold_with(&line_of(&self.world.vault_key)))
    }

    pub fn keys_are_open(&self) -> bool {
        vault_key(self, &["state"]).status.code() == Some(0)
    }
}
