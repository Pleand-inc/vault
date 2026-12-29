#![cfg(test)]

use crate::support::{copy_the_program_to, said_by, Said, World};
use crate::terminal::Terminal;
use crate::without_a_terminal::STARTS_WITHOUT_A_TERMINAL;
use crate::written_program::write_a_program;
use std::fs::{self, Permissions};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::Command;

pub const FORMS: [&str; 3] = [
    "vault otp enroll",
    "vault otp open <6자리 코드>",
    "vault otp forget",
];
pub const ID_OF_THE_USER: u32 = 7001;
const FOLDER_OF_VAULT: &str = "Library/Application Support/vault/bin";
const WRITES_ITS_WORDS: &str = r#"printf '%s\n' "$@" > "${0%/*}/words""#;

pub fn set_mode(path: &Path, mode: u32) {
    fs::set_permissions(path, Permissions::from_mode(mode)).unwrap();
}

pub struct MacWithCodes {
    pub world: World,
    pub program: PathBuf,
    pub trusted_owner: u32,
    pub place_of_the_user: Option<PathBuf>,
    root: PathBuf,
}

impl MacWithCodes {
    fn with(folder_of_vault: &str, script: &str) -> Self {
        let world = World::new();
        let root = world.folder.join("of root");
        fs::create_dir(&root).unwrap();
        write_a_program(&root.join("sudo"), &format!("{WRITES_ITS_WORDS}\n{script}"));
        let folder_of_vault = world.folder.join(folder_of_vault);
        fs::create_dir_all(&folder_of_vault).unwrap();
        for folder in folder_of_vault
            .ancestors()
            .take_while(|folder| folder.starts_with(&world.folder))
        {
            set_mode(folder, 0o755);
        }
        let program = folder_of_vault.join("vault");
        copy_the_program_to(&program);
        set_mode(&program, 0o755);
        Self {
            trusted_owner: fs::metadata(&program).unwrap().uid(),
            place_of_the_user: None,
            world,
            program,
            root,
        }
    }

    pub fn whose_sudo_does(script: &str) -> Self {
        Self::with(FOLDER_OF_VAULT, script)
    }

    pub fn whose_vault_is_in(folder: &str) -> Self {
        Self::with(folder, "exit 0")
    }

    pub fn new() -> Self {
        Self::whose_vault_is_in(FOLDER_OF_VAULT)
    }

    pub fn folder_above_vault(&self, folders: usize) -> PathBuf {
        self.program.ancestors().nth(folders).unwrap().to_owned()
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

    fn variables(&self) -> Vec<(&'static str, String)> {
        let path_of = |name: &str| self.root.join(name).display().to_string();
        let installed_vault = self.world.folder.join(FOLDER_OF_VAULT).join("vault");
        let place_of_the_user = self.place_of_the_user.as_ref().map(|place| {
            (
                "VAULT_OTP_OWNER_OF_PLACES",
                format!("{ID_OF_THE_USER} {}", place.display()),
            )
        });
        [
            ("VAULT_OTP_SUDO", path_of("sudo")),
            ("VAULT_OTP_VISUDO", path_of("visudo")),
            ("VAULT_OTP_DSCL", path_of("dscl")),
            ("VAULT_OTP_TRUSTED_OWNER", self.trusted_owner.to_string()),
            (
                "VAULT_OTP_INSTALLED_VAULT",
                installed_vault.display().to_string(),
            ),
        ]
        .into_iter()
        .chain(place_of_the_user)
        .collect()
    }

    pub fn command(&self, words: &[&str]) -> Command {
        let mut command = Command::new(&self.program);
        self.world.surround(&mut command);
        command.envs(self.variables()).arg("otp").args(words);
        command
    }

    pub fn said(&self, words: &[&str]) -> Said {
        said_by(&mut self.command(words))
    }

    pub fn said_without_a_terminal(&self, words: &[&str]) -> Said {
        let mut command = Command::new("/usr/bin/perl");
        self.world.surround(&mut command);
        command
            .envs(self.variables())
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
        let variables: Vec<String> = self
            .variables()
            .into_iter()
            .map(|(name, value)| format!("{name}={value}"))
            .collect();
        let line: Vec<&str> = ["/usr/bin/env"]
            .into_iter()
            .chain(variables.iter().map(String::as_str))
            .chain(["/bin/sh", "-c", script, self.program.to_str().unwrap()])
            .chain(words.iter().copied())
            .collect();
        Terminal::of(&self.world, &line)
    }
}
