#![cfg(test)]

use serde_json::value::RawValue;
use std::collections::BTreeMap;
use std::env;
use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant};
use vault_file::changing::{new_vault, with_entries, NewVault};
use vault_file::entry::{Entry, Field};
use vault_file::form::Vault;
use vault_file::opening::{entries_of, key_from_password, key_from_recovery_key};
use vault_file::place::{folders_from, Folders};
use vault_file::sealed::random_bytes;
use vault_file::stored::{vault_in, write_the_vault};
use vault_file::unlocking::VaultKey;

pub const PROGRAM: &str = env!("CARGO_BIN_EXE_vault");
pub const PASSWORD: &str = "correct horse battery";
pub const LONGEST_WAIT: Duration = Duration::from_secs(90);
pub const MAIL: &str = r#"{"id":"11111111-1111-4111-8111-111111111111","title":"Mail","url":"https://mail.example.com","username":"alice@example.com","password":"old-secret-1","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z"}"#;
pub const SHOP: &str = r#"{"id":"22222222-2222-4222-8222-222222222222","title":"Shop","url":"https://shop.example.com","username":"alice@example.com","password":"shop-secret-1","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z"}"#;

pub type Fields = BTreeMap<String, String>;

pub struct World {
    pub folder: PathBuf,
}

fn remove_what_a_test_locked(folder: &Path) -> io::Result<()> {
    let change_all_with = |program: &str, change: &str| {
        Command::new(program)
            .args(["-R", change])
            .arg(folder)
            .status()
    };
    if cfg!(target_os = "macos") {
        change_all_with("/usr/bin/chflags", "nouchg")?;
    }
    change_all_with("/bin/chmod", "u+rwX")?;
    fs::remove_dir_all(folder)
}

pub fn copy_the_program_to(copy: &Path) {
    if cfg!(windows) {
        fs::copy(PROGRAM, copy).unwrap();
    } else {
        let copied = Command::new("cp").arg(PROGRAM).arg(copy).status().unwrap();
        assert!(copied.success());
    }
}

impl Drop for World {
    fn drop(&mut self) {
        let removed = fs::remove_dir_all(&self.folder)
            .or_else(|_locked| remove_what_a_test_locked(&self.folder));
        assert!(
            removed.is_ok() || thread::panicking(),
            "{}: {removed:?}",
            self.folder.display()
        );
    }
}

fn folder_of_temporary_files() -> PathBuf {
    if cfg!(windows) {
        env::temp_dir()
    } else {
        env::temp_dir().canonicalize().unwrap()
    }
}

impl World {
    pub fn new() -> Self {
        Self::under(&folder_of_temporary_files())
    }

    pub fn under(parent: &Path) -> Self {
        let number = u64::from_be_bytes(random_bytes().unwrap());
        let folder = parent.join(format!("vault-commands-{number:016x}"));
        fs::create_dir(&folder).unwrap();
        fs::create_dir(folder.join("home")).unwrap();
        Self { folder }
    }

    pub fn with_a_vault_of(entries: &str) -> (Self, NewVault) {
        let world = Self::new();
        let made = vault_with(entries);
        world.write(&made.vault);
        (world, made)
    }

    pub fn home(&self) -> PathBuf {
        self.folder.join("home")
    }

    pub fn local_folder_of_windows(&self) -> PathBuf {
        self.home().join("AppData").join("Local")
    }

    pub fn folders(&self) -> Folders {
        folders_from(|name| match name {
            "AppData" => Some(self.home().join("AppData").into()),
            "HOME" | "USERPROFILE" => Some(self.home().into()),
            _ => None,
        })
        .unwrap()
    }

    pub fn configuration_file(&self) -> PathBuf {
        self.folders().of_the_configuration.join("config.json")
    }

    pub fn write_the_configuration(&self, text: &str) {
        fs::create_dir_all(self.folders().of_the_configuration).unwrap();
        fs::write(self.configuration_file(), text).unwrap();
    }

    pub fn vault_file(&self) -> PathBuf {
        self.folder.join("vault.json")
    }

    pub fn write(&self, vault: &Vault) {
        write_the_vault(&self.vault_file(), vault).unwrap();
    }

    pub fn bytes(&self) -> Vec<u8> {
        fs::read(self.vault_file()).unwrap()
    }

    pub fn vault(&self) -> Vault {
        vault_in(&self.vault_file()).unwrap().unwrap()
    }

    pub fn entries(&self, key: &VaultKey) -> Vec<Entry> {
        entries_of(&self.vault(), key).unwrap()
    }

    pub fn titles(&self, key: &VaultKey) -> Vec<String> {
        self.entries(key)
            .iter()
            .map(|entry| entry.text(Field::Title).to_owned())
            .collect()
    }

    pub fn save_as_another_program(&self, key: &VaultKey, entries: &str) {
        let vault = with_entries(self.vault(), key, &entries_from(entries)).unwrap();
        self.write(&vault);
    }

    pub fn opens_with_the_password(&self, password: &str) -> bool {
        key_from_password(&self.vault(), password).is_ok()
    }

    pub fn opens_with_the_recovery_key(&self, key: &str) -> bool {
        key_from_recovery_key(&self.vault(), key).is_ok()
    }

    pub fn surround(&self, command: &mut Command) {
        command
            .env_remove("XDG_CONFIG_HOME")
            .env("HOME", self.home())
            .env("USERPROFILE", self.home())
            .env("AppData", self.home().join("AppData"))
            .env("LOCALAPPDATA", self.local_folder_of_windows())
            .env("VAULT_FILE", self.vault_file())
            .current_dir(&self.folder);
    }

    pub fn command<Argument: AsRef<OsStr>>(&self, arguments: &[Argument]) -> Command {
        let mut command = Command::new(PROGRAM);
        self.surround(&mut command);
        command.args(arguments);
        command
    }

    pub fn command_on_the_default_file(&self, arguments: &[&str]) -> Command {
        let mut command = self.command(arguments);
        command.env_remove("VAULT_FILE");
        command
    }
}

pub fn entries_from(json: &str) -> Vec<Entry> {
    serde_json::from_str(json).unwrap()
}

pub fn list_of(entries: &[&str]) -> String {
    format!("[{}]", entries.join(","))
}

pub fn vault_with(entries: &str) -> NewVault {
    let made = new_vault(PASSWORD).unwrap();
    NewVault {
        vault: with_entries(made.vault, &made.key, &entries_from(entries)).unwrap(),
        ..made
    }
}

pub fn fields_in(json: &str) -> Fields {
    let fields: BTreeMap<String, Box<RawValue>> = serde_json::from_str(json).unwrap();
    fields
        .into_iter()
        .map(|(name, value)| (name, value.get().to_owned()))
        .collect()
}

pub fn fields_of(entry: &Entry) -> Fields {
    fields_in(&serde_json::to_string(entry).unwrap())
}

pub fn quoted(text: &str) -> String {
    format!("\"{text}\"")
}

pub fn names_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .unwrap()
        .map(|found| found.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

pub fn wait_for<Found>(
    mut find: impl FnMut() -> Option<Found>,
    said_when_it_is_late: impl FnOnce() -> String,
) -> Found {
    let start = Instant::now();
    while start.elapsed() < LONGEST_WAIT {
        if let Some(found) = find() {
            return found;
        }
        thread::sleep(Duration::from_millis(10));
    }
    panic!("{}", said_when_it_is_late());
}

pub fn wait_for_the_end_of(program: &mut Child) {
    let start = Instant::now();
    while program.try_wait().unwrap().is_none() {
        if start.elapsed() > LONGEST_WAIT {
            program.kill().unwrap();
            program.wait().unwrap();
            panic!("the program did not end");
        }
        thread::sleep(Duration::from_millis(10));
    }
}

pub fn output_of(command: &mut Command) -> Output {
    let mut program = command
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    wait_for_the_end_of(&mut program);
    program.wait_with_output().unwrap()
}

#[derive(Debug, PartialEq, Eq)]
pub struct Said {
    pub status: i32,
    pub output: String,
    pub error: String,
}

pub fn said_by(command: &mut Command) -> Said {
    said_with(Stdio::null(), command)
}

pub fn said_with(input: impl Into<Stdio>, command: &mut Command) -> Said {
    let output = output_of(command.stdin(input));
    Said {
        status: output.status.code().unwrap(),
        output: String::from_utf8(output.stdout).unwrap(),
        error: String::from_utf8(output.stderr).unwrap(),
    }
}

pub fn refusal(status: i32, sentence: &str) -> Said {
    Said {
        status,
        output: String::new(),
        error: format!("vault: {sentence}\n"),
    }
}
