#![cfg(test)]

use crate::host_of_the_extension::{assert_failure, json_of, with_more, write_of, LATER, READ};
use crate::host_process::HostProcess;
use crate::support::{fields_in, list_of, quoted, vault_with, World, MAIL};
use std::fs;
use std::path::PathBuf;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::Duration;
use vault_file::lock;
use vault_file::stored::revision_of;

const LIST: &str = r#"{"type":"further-list"}"#;
const OLDER: (&str, &str) = (
    "/////////////////////w==",
    "ffffffffffffffffffffffffffffffff.json",
);
const YOUNGER: (&str, &str) = (
    "AAAAAAAAAAAAAAAAAAAAAA==",
    "00000000000000000000000000000000.json",
);
const OF_ANOTHER_VAULT: (&str, &str) = (
    "EREREREREREREREREREREQ==",
    "11111111111111111111111111111111.json",
);
const IN_SEPTEMBER: &str = "2026-09-22T00:00:00.000Z";
const IN_DECEMBER: &str = "2026-12-22T00:00:00.000Z";
const SEALED: &str = r#"{"iv":"BwgJCgsMDQ4PEBES","ct":"F7c5ArQ9b5094GHl8G8cbw=="}"#;
const ANOTHER_VAULT: &str = "IiIiIiIiIiIiIiIiIiIiIg==";

fn further_vault(id: &str, opener: &str, made: &str) -> String {
    format!(
        r#"{{"format":"chrome-vault","version":1,"id":"{id}","createdAt":"{made}","updatedAt":"{made}","openedBy":{{"vault":"{opener}","wrapped":{SEALED}}},"account":{SEALED},"data":{SEALED}}}"#
    )
}

struct VaultWithAFolder {
    host: HostProcess,
    world: World,
    id: String,
}

impl VaultWithAFolder {
    fn new() -> Self {
        let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
        let host = HostProcess::in_the_world(&world);
        Self {
            host,
            world,
            id: made.vault.id().to_owned(),
        }
    }

    fn folder(&self) -> PathBuf {
        folder_in(&self.world)
    }

    fn holds(&self, name: &str, text: &str) -> PathBuf {
        fs::create_dir_all(self.folder()).unwrap();
        let file = self.folder().join(name);
        fs::write(&file, text).unwrap();
        file
    }
}

fn folder_in(world: &World) -> PathBuf {
    world.folder.join("vault.json.further")
}

fn read_of(id: &str) -> String {
    format!(r#"{{"type":"further-read","furtherVault":"{id}"}}"#)
}

fn further_write_of(vault: &str, revision: &str) -> String {
    write_of(vault, revision).replacen("write", "further-write", 1)
}

#[test]
fn the_further_files_that_the_vault_opens_are_listed_the_older_one_first() {
    let mut there = VaultWithAFolder::new();
    let id = there.id.clone();
    there.holds(YOUNGER.1, &further_vault(YOUNGER.0, &id, IN_DECEMBER));
    there.holds(OLDER.1, &further_vault(OLDER.0, &id, IN_SEPTEMBER));
    there.holds(
        OF_ANOTHER_VAULT.1,
        &further_vault(OF_ANOTHER_VAULT.0, ANOTHER_VAULT, IN_SEPTEMBER),
    );
    there.holds(&format!(".{}.lock", OLDER.1), "");
    there.holds(&format!(".{}", OLDER.1), "{}");
    there.holds("notes.txt", "{}");

    let answer = there.host.ask(LIST);

    assert_eq!(
        answer,
        fields_in(&format!(
            r#"{{"ok":true,"furtherVaults":["{}","{}"],"unread":[]}}"#,
            OLDER.0, YOUNGER.0
        ))
    );
}

#[test]
fn a_further_file_that_is_not_read_is_told_by_its_path() {
    let mut there = VaultWithAFolder::new();
    let id = there.id.clone();
    let empty = there.holds("a.json", "{}");
    let folder = there.folder().join("b.json");
    fs::create_dir(&folder).unwrap();
    let misnamed = there.holds("c.json", &further_vault(OLDER.0, &id, IN_SEPTEMBER));

    let answer = there.host.ask(LIST);

    assert_eq!(answer["furtherVaults"], "[]");
    assert_eq!(
        answer["unread"],
        format!(
            "[{},{},{}]",
            json_of(&empty),
            json_of(&folder),
            json_of(&misnamed)
        )
    );
}

#[test]
fn without_a_further_file_both_lists_are_empty_and_no_folder_is_made() {
    let (with_a_vault, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    for world in [with_a_vault, World::new()] {
        let mut host = HostProcess::in_the_world(&world);

        let answer = host.ask(LIST);

        assert_eq!(
            answer,
            fields_in(r#"{"ok":true,"furtherVaults":[],"unread":[]}"#)
        );
        assert!(!folder_in(&world).exists());
    }
}

#[test]
fn a_vault_of_another_form_stops_each_request_of_a_further_file() {
    let mut there = VaultWithAFolder::new();
    let further = further_vault(OLDER.0, &there.id, IN_SEPTEMBER);
    fs::write(there.world.vault_file(), "{}").unwrap();

    for request in [LIST, &read_of(OLDER.0), &further_write_of(&further, "null")] {
        assert_failure(&there.host.ask(request), "invalid");
    }
    assert!(!there.folder().exists());
}

#[test]
fn a_further_file_is_given_with_a_field_that_nobody_knows() {
    let mut there = VaultWithAFolder::new();
    let text = with_more(&further_vault(OLDER.0, &there.id, IN_SEPTEMBER), LATER);
    let file = there.holds(OLDER.1, &text);

    let answer = there.host.ask(&read_of(OLDER.0));

    assert_eq!(answer["ok"], "true");
    assert_eq!(fields_in(&answer["vault"]), fields_in(&text));
    assert_eq!(answer["revision"], quoted(&revision_of(text.as_bytes())));
    assert_eq!(answer["location"], json_of(&file));
}

#[test]
fn a_further_file_that_the_vault_does_not_open_is_no_vault() {
    let mut there = VaultWithAFolder::new();
    there.holds(
        OF_ANOTHER_VAULT.1,
        &further_vault(OF_ANOTHER_VAULT.0, ANOTHER_VAULT, IN_SEPTEMBER),
    );
    let of_a_vault_that_went = there.holds(
        YOUNGER.1,
        &further_vault(YOUNGER.0, &there.id, IN_SEPTEMBER),
    );

    for (id, name) in [OLDER, OF_ANOTHER_VAULT] {
        assert_eq!(
            there.host.ask(&read_of(id)),
            fields_in(&format!(
                r#"{{"ok":true,"vault":null,"location":{}}}"#,
                json_of(&there.folder().join(name))
            ))
        );
    }

    fs::remove_file(there.world.vault_file()).unwrap();
    let answer = there.host.ask(&read_of(YOUNGER.0));
    assert_eq!(answer["vault"], "null");
    assert_eq!(answer["location"], json_of(&of_a_vault_that_went));
}

#[test]
fn a_further_file_of_another_form_and_one_that_cannot_be_read_are_told_apart() {
    let mut there = VaultWithAFolder::new();
    let file = there.holds(OLDER.1, "{}");
    assert_failure(&there.host.ask(&read_of(OLDER.0)), "invalid");

    fs::remove_file(&file).unwrap();
    fs::create_dir(&file).unwrap();
    assert_failure(&there.host.ask(&read_of(OLDER.0)), "io");
}

#[test]
fn what_is_no_identifier_of_a_further_file_is_refused() {
    let mut there = VaultWithAFolder::new();

    for request in [
        &read_of("../vault"),
        &read_of("AAAAAAAAAAAAAAAAAAAA"),
        r#"{"type":"further-read"}"#,
    ] {
        assert_failure(&there.host.ask(request), "bad-request");
    }
}

#[test]
fn a_first_further_file_and_a_change_of_it_are_written() {
    let mut there = VaultWithAFolder::new();
    let of_the_vault = there.world.bytes();
    let file = there.folder().join(OLDER.1);
    let first = with_more(&further_vault(OLDER.0, &there.id, IN_SEPTEMBER), LATER);

    let answer = there.host.ask(&further_write_of(&first, "null"));

    assert_eq!(answer["ok"], "true", "{answer:?}");
    assert_eq!(answer["location"], json_of(&file));
    let written = fs::read_to_string(&file).unwrap();
    assert_eq!(answer["revision"], quoted(&revision_of(written.as_bytes())));
    assert!(fields_in(&written)["later"].contains("2.50"));

    let change = with_more(&first, ("change", "true"));
    let changed = there
        .host
        .ask(&further_write_of(&change, &answer["revision"]));
    assert_eq!(changed["ok"], "true");

    let late = there
        .host
        .ask(&further_write_of(&first, &answer["revision"]));
    assert_failure(&late, "conflict");
    assert_eq!(late["revision"], changed["revision"]);
    assert_eq!(
        fields_in(&fs::read_to_string(&file).unwrap())["change"],
        "true"
    );
    assert_eq!(there.world.bytes(), of_the_vault);
}

#[cfg(unix)]
#[test]
fn no_other_user_may_read_a_further_file_or_its_folder() {
    use std::os::unix::fs::PermissionsExt;

    let mut there = VaultWithAFolder::new();
    let further = further_vault(OLDER.0, &there.id, IN_SEPTEMBER);

    let answer = there.host.ask(&further_write_of(&further, "null"));

    assert_eq!(answer["ok"], "true");
    let folder = there.folder();
    let modes = [folder.join(OLDER.1), folder]
        .map(|path| fs::metadata(path).unwrap().permissions().mode() & 0o777);
    assert_eq!(modes, [0o600, 0o700]);
}

#[test]
fn a_write_of_a_further_file_waits_for_the_program_that_holds_its_lock() {
    let there = VaultWithAFolder::new();
    let read = further_vault(OLDER.0, &there.id, IN_SEPTEMBER);
    let by_another = with_more(&read, LATER);
    let file = there.holds(OLDER.1, &read);
    let sent = further_write_of(&read, &quoted(&revision_of(read.as_bytes())));
    let (told, answers) = mpsc::channel();
    let VaultWithAFolder {
        world, mut host, ..
    } = there;

    let waiting = lock::holding(&file, || {
        let asked = thread::spawn(move || told.send(host.ask(&sent)).unwrap());
        assert_eq!(
            answers.recv_timeout(Duration::from_millis(500)),
            Err(RecvTimeoutError::Timeout)
        );
        fs::write(&file, &by_another).unwrap();
        asked
    })
    .unwrap();
    waiting.join().unwrap();

    assert_failure(&answers.recv().unwrap(), "conflict");
    let held = folder_in(&world).join(OLDER.1);
    assert_eq!(fs::read_to_string(held).unwrap(), by_another);
}

#[test]
fn what_is_no_further_file_of_the_vault_is_not_written() {
    let mut there = VaultWithAFolder::new();
    let further = further_vault(OLDER.0, &there.id, IN_SEPTEMBER);
    let with_a_recovery_key = with_more(&further, ("recovery", "{}"));
    let of_another_vault = further_vault(OLDER.0, ANOTHER_VAULT, IN_SEPTEMBER);
    let with_a_password = vault_with(&list_of(&[MAIL])).vault.text().unwrap();

    for (vault, error) in [
        ("null", "bad-request"),
        (with_a_password.as_str(), "invalid"),
        (&with_a_recovery_key, "invalid"),
        (&of_another_vault, "invalid"),
    ] {
        assert_failure(&there.host.ask(&further_write_of(vault, "null")), error);
    }

    fs::remove_file(there.world.vault_file()).unwrap();
    assert_failure(
        &there.host.ask(&further_write_of(&further, "null")),
        "invalid",
    );
    assert!(!there.world.vault_file().exists());
    assert!(!there.folder().exists());
}

#[test]
fn a_further_file_is_not_taken_as_the_file_of_the_vault() {
    let mut there = VaultWithAFolder::new();
    let of_the_vault = there.world.bytes();
    let further = further_vault(OLDER.0, &there.id, IN_SEPTEMBER);
    let revision = there.host.ask(READ)["revision"].clone();

    assert_failure(&there.host.ask(&write_of(&further, &revision)), "invalid");
    assert_eq!(there.world.bytes(), of_the_vault);
}
