#![cfg(test)]

use crate::support::{
    entries_from, fields_in, json_of_entries, vault_with, FieldsAsWritten, World,
};
use std::ffi::OsStr;
use std::fs;
use std::path::Path;
use std::process::Command;
use unicode_normalization::UnicodeNormalization;
use vault_file::changing::{new_vault, with_entries};
use vault_file::entry::{Entry, Field};
use vault_file::form::Vault;
use vault_file::moment;
use vault_file::opening::{entries_of, key_from_password, key_from_recovery_key};
use vault_file::stored::{vault_in, write_the_vault};
use vault_file::unlocking::VaultKey;

const PASSWORD_OF_THE_EXTENSION: &str = "js made this vault 한글";

pub struct Extension {
    command: &'static str,
    file: Box<Path>,
}

impl Extension {
    pub fn does(command: &'static str, file: &Path) -> Self {
        Self {
            command,
            file: file.into(),
        }
    }

    pub fn with<Argument: AsRef<OsStr>>(&self, arguments: &[Argument]) -> String {
        let script = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../..")
            .join("extension")
            .join("test")
            .join("xlang.ts");
        let done = Command::new("node")
            .arg(script)
            .arg(self.command)
            .arg(self.file.as_ref())
            .args(arguments)
            .output()
            .expect("these tests need Node.js");
        assert!(
            done.status.success(),
            "{}: {}",
            self.command,
            String::from_utf8_lossy(&done.stderr)
        );
        String::from_utf8(done.stdout).unwrap()
    }
}

pub fn open_with(file: &Path, password: &str) -> (Vault, VaultKey) {
    let vault = vault_in(file).unwrap().unwrap();
    let key = key_from_password(&vault, password).unwrap();
    (vault, key)
}

pub fn entries_in(file: &Path, password: &str) -> Vec<Entry> {
    let (vault, key) = open_with(file, password);
    entries_of(&vault, &key).unwrap()
}

fn sorted(entries: &str) -> String {
    json_of_entries(&entries_from(entries))
}

fn entry_of_the_extension() -> String {
    sorted(
        r#"[{"id":"e1","title":"회사 메일 🙂","url":"https://mail.example.com","username":"alice@example.com","password":"S3cret!pw","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z","favorite":true}]"#,
    )
}

#[test]
fn a_vault_of_the_extension_opens_with_both_secrets_and_the_extension_reads_what_is_written_back() {
    let world = World::new();
    let file = world.vault_file();
    let recovery_key = Extension::does("create", &file)
        .with(&[PASSWORD_OF_THE_EXTENSION, entry_of_the_extension().as_str()]);
    let as_a_person_types_it = recovery_key.to_lowercase().replace('-', " ");

    let (vault, key) = open_with(&file, PASSWORD_OF_THE_EXTENSION);
    let by_the_recovery_key = key_from_recovery_key(&vault, &as_a_person_types_it).unwrap();
    let mut entries = entries_of(&vault, &key).unwrap();

    assert_eq!(by_the_recovery_key.bytes(), key.bytes());
    assert_eq!(json_of_entries(&entries), entry_of_the_extension());

    entries[0].set(Field::Title, "회사 메일 (수정)");
    write_the_vault(&file, &with_entries(vault, &key, &entries).unwrap()).unwrap();
    let read = Extension::does("open", &file).with(&[PASSWORD_OF_THE_EXTENSION]);
    let read: Vec<FieldsAsWritten> = serde_json::from_str(&read).unwrap();
    assert_eq!(read[0]["title"].get(), r#""회사 메일 (수정)""#);
    assert_eq!(read[0]["favorite"].get(), "true");
}

#[test]
fn a_vault_with_a_decomposed_password_opens_in_the_extension_with_both_secrets() {
    let world = World::new();
    let file = world.vault_file();
    let composed: String = "러스트에서 만든 금고입니다".nfc().collect();
    let decomposed: String = composed.nfd().collect();
    let made = new_vault(&decomposed).unwrap();
    let mut entry = Entry::new_at(&moment::now()).unwrap();
    entry.set(Field::Title, "깃허브 🙂");
    entry.set(Field::Url, "https://github.com");
    entry.set(Field::Username, "bob@example.com");
    entry.set(Field::Password, "p@ss 한글 🙂");
    let written = json_of_entries(&[entry.clone()]);
    write_the_vault(
        &file,
        &with_entries(made.vault, &made.key, &[entry]).unwrap(),
    )
    .unwrap();

    for (command, secret) in [
        ("open", composed.as_str()),
        ("open-rk", made.recovery_key.as_str()),
    ] {
        let read = Extension::does(command, &file).with(&[secret]);
        assert_eq!(sorted(&read), written, "{command}");
    }
}

#[test]
fn the_extension_reads_the_recovery_key_from_the_line_of_its_file() {
    let world = World::new();
    let file = world.vault_file();
    let made = vault_with(r#"[{"id":"one","password":"p@ss"}]"#);
    write_the_vault(&file, &made.vault).unwrap();
    let issued = vault_file::recovery_key_file::IssuedKey {
        key: made.recovery_key,
        id_of_the_vault: made.vault.id().to_owned(),
        moment: time::OffsetDateTime::now_utc(),
    };
    let saved = issued.save(&world.folders(), "~/keys").unwrap();
    let text = fs::read_to_string(saved.file).unwrap();
    let line_of_the_key = text.lines().nth(4).unwrap();

    let read = Extension::does("open-rk", &file).with(&[line_of_the_key]);

    assert_eq!(sorted(&read), r#"[{"id":"one","password":"p@ss"}]"#);
    assert!(!fields_in(&fs::read_to_string(&file).unwrap()).is_empty());
}
