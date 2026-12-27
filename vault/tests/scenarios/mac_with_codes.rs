#![cfg(test)]

use crate::support::{said_by, Said, World, PROGRAM};
use crate::terminal::Terminal;
use crate::without_a_terminal::STARTS_WITHOUT_A_TERMINAL;
use crate::written_program::write_a_program;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

pub const FORMS: [&str; 3] = [
    "vault otp enroll",
    "vault otp open <6자리 코드>",
    "vault otp forget",
];
const NAME_OF_THE_EXAMPLE: &str = "vault_with_another_sudo";
const WRITES_ITS_WORDS: &str = r#"printf '%s\n' "$@" > "${0%/*}/words""#;

fn example() -> PathBuf {
    let program = Path::new(PROGRAM)
        .with_file_name("examples")
        .join(NAME_OF_THE_EXAMPLE);
    assert!(
        program.is_file(),
        "{} is not built: cargo build --package vault --example {NAME_OF_THE_EXAMPLE}",
        program.display()
    );
    program
}

pub struct MacWithCodes {
    pub world: World,
    pub program: PathBuf,
    root: PathBuf,
}

impl MacWithCodes {
    pub fn whose_sudo_does(script: &str) -> Self {
        let world = World::new();
        let root = world.folder.join("of root");
        fs::create_dir(&root).unwrap();
        write_a_program(&root.join("sudo"), &format!("{WRITES_ITS_WORDS}\n{script}"));
        write_a_program(&root.join("vault-key-code"), "exit 0");
        Self {
            world,
            program: example(),
            root,
        }
    }

    pub fn new() -> Self {
        Self::whose_sudo_does("exit 0")
    }

    pub fn vault_key_code(&self) -> PathBuf {
        self.root.join("vault-key-code")
    }

    pub fn without_vault_key_code(self) -> Self {
        fs::remove_file(self.vault_key_code()).unwrap();
        self
    }

    pub fn words_of_sudo(&self) -> Option<Vec<String>> {
        let file = self.root.join("words");
        file.is_file().then(|| {
            fs::read_to_string(file)
                .unwrap()
                .lines()
                .map(ToOwned::to_owned)
                .collect()
        })
    }

    pub fn text_beside_sudo(&self, name: &str) -> String {
        fs::read_to_string(self.root.join(name)).unwrap()
    }

    fn surround(&self, command: &mut Command) {
        self.world.surround(command);
        command
            .env("SUDO_OF_A_TEST", self.root.join("sudo"))
            .env("VAULT_KEY_CODE_OF_A_TEST", self.vault_key_code());
    }

    pub fn command(&self, words: &[&str]) -> Command {
        let mut command = Command::new(&self.program);
        self.surround(&mut command);
        command.arg("otp").args(words);
        command
    }

    pub fn said(&self, words: &[&str]) -> Said {
        said_by(&mut self.command(words))
    }

    pub fn said_without_a_terminal(&self, words: &[&str]) -> Said {
        let mut command = Command::new("/usr/bin/perl");
        self.surround(&mut command);
        command
            .args(["-e", STARTS_WITHOUT_A_TERMINAL])
            .arg(&self.program)
            .arg("otp")
            .args(words);
        said_by(&mut command)
    }

    pub fn runs(&self, words: &[&str]) -> Terminal {
        self.runs_in_a_shell(r#""$0" otp "$@""#, words)
    }

    pub fn runs_in_a_shell(&self, script: &str, words: &[&str]) -> Terminal {
        let sudo = format!("SUDO_OF_A_TEST={}", self.root.join("sudo").display());
        let vault_key_code = format!(
            "VAULT_KEY_CODE_OF_A_TEST={}",
            self.vault_key_code().display()
        );
        let start = [
            "/usr/bin/env",
            &sudo,
            &vault_key_code,
            "/bin/sh",
            "-c",
            script,
            self.program.to_str().unwrap(),
        ];
        Terminal::of(&self.world, &[&start, words].concat())
    }
}
