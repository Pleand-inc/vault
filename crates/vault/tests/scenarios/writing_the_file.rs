#![cfg(test)]

use crate::entries_of_other_programs::answer_as_the_command_asks;
use crate::host_process::HostProcess;
use crate::logins::give_a_login;
use crate::making_a_vault::make_a_vault;
use crate::support::{fields_in, fields_of, list_of, names_in, Fields, World, MAIL, PASSWORD};
use crate::terminal::PROMPT;
use serde::Deserialize;
use std::fs;
use std::process::Command;
use vault_file::changing::NewVault;
use vault_file::stored::revision_of;

const NEW_PASSWORD: &str = "another long secret";
pub const PASSKEYS: &str = r#"[{"kdf":"HKDF-SHA256","credential":"Y3JlZGVudGlhbA==","rpId":"vault.company.example","salt":"lpeYmZqbnJ2en6ChoqOkpaanqKmqq6ytrq+wsbKztLU=","accountSalt":"yMnKy8zNzs/Q0dLT1NXW19jZ2tvc3d7f4OHi4+Tl5uc=","wrapped":{"iv":"BwgJCgsMDQ4PEBES","ct":"F7c5ArQ9b5094GHl8G8cb3aYIBERxGgm1N4TNSNUEuSBtfdMOgO0RrNZJ7DVVO7h"},"addedAt":"2026-12-22T00:00:00.000Z","transports":["internal","<hybrid>"]}]"#;
const CONNECTED_AT: &str = r#""2026-11-21T09:00:00.000Z""#;
const ANOTHER_TIME: &str = r#""2026-10-03T07:30:00.000Z""#;

#[derive(Deserialize, PartialEq, Eq, Debug)]
struct Sealed {
    iv: String,
    ct: String,
}

#[derive(Deserialize)]
struct Slot {
    salt: String,
    iterations: Option<u32>,
    wrapped: Sealed,
}

struct Values {
    password: Slot,
    recovery: Slot,
    data: Sealed,
}

fn fields_of_the_file(world: &World) -> Fields {
    fields_in(&String::from_utf8(world.bytes()).unwrap())
}

fn values_in(world: &World) -> Values {
    let fields = fields_of_the_file(world);
    Values {
        password: serde_json::from_str(&fields["password"]).unwrap(),
        recovery: serde_json::from_str(&fields["recovery"]).unwrap(),
        data: serde_json::from_str(&fields["data"]).unwrap(),
    }
}

pub fn write_the_fields(world: &World, fields: &[(&str, &str)]) {
    let written: Vec<String> = fields
        .iter()
        .map(|(name, value)| format!("\"{name}\":{value}"))
        .collect();
    fs::write(world.vault_file(), format!("{{{}}}", written.join(","))).unwrap();
}

pub fn vault_with_more_fields(more: &[(&str, &str)]) -> (World, NewVault) {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let fields = fields_of_the_file(&world);
    let mut fields: Vec<(&str, &str)> = fields
        .iter()
        .map(|(name, value)| (name.as_str(), value.as_str()))
        .collect();
    fields.extend(more);
    write_the_fields(&world, &fields);
    (world, made)
}

fn change_the_password(world: &World, new: &str) {
    let mut terminal = world.runs(&["master", "change"]);
    terminal.unlock();
    terminal.answer_twice("새 마스터 비밀번호", new);
    terminal.ends_with(0);
}

pub fn without_spaces(json: &str) -> String {
    json.split_whitespace().collect()
}

#[test]
fn a_command_writes_the_fields_in_the_order_of_the_form() {
    let (world, _made) =
        vault_with_more_fields(&[("passkeys", PASSKEYS), ("connectedAt", CONNECTED_AT)]);

    change_the_password(&world, NEW_PASSWORD);

    let text = String::from_utf8(world.bytes()).unwrap();
    let names: Vec<&str> = text
        .lines()
        .filter_map(|line| line.strip_prefix("  \"")?.split('"').next())
        .collect();
    assert_eq!(
        names,
        [
            "format",
            "version",
            "id",
            "createdAt",
            "updatedAt",
            "connectedAt",
            "password",
            "recovery",
            "passkeys",
            "data"
        ]
    );
    let fields = fields_in(&text);
    assert_eq!(fields["connectedAt"], CONNECTED_AT);
    assert_eq!(without_spaces(&fields["passkeys"]), PASSKEYS);
}

fn time_of_the_connection_in(world: &World) -> Option<String> {
    fields_of_the_file(world).remove("connectedAt")
}

fn assert_each_command_that_writes_keeps_the_time_of(world: &World, made: &NewVault) {
    let time = time_of_the_connection_in(world);
    let is_kept_by = |line: &[&str], before: &[u8]| {
        assert_ne!(world.bytes(), before, "{line:?}");
        assert_eq!(time_of_the_connection_in(world), time, "{line:?}");
    };
    let before = world.bytes();
    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer("복구 키 (입력은 화면에 보이지 않음): ", &made.recovery_key);
    terminal.answer_twice("새 마스터 비밀번호", PASSWORD);
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
    is_kept_by(&["master", "recover"], &before);

    for line in [
        &["login", "add", "New"][..],
        &["login", "remove", "New"],
        &[
            "key",
            "add",
            "records",
            "--vault",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com/",
        ],
        &["key", "remove", "records", "--vault"],
        &["master", "recovery-key"],
        &["master", "change"],
    ] {
        let before = world.bytes();
        answer_as_the_command_asks(&mut world.runs(line), line);
        is_kept_by(line, &before);
    }
}

#[test]
fn each_command_that_writes_the_file_keeps_the_time_of_the_connection() {
    let (world, made) = vault_with_more_fields(&[("connectedAt", CONNECTED_AT)]);
    assert_eq!(
        time_of_the_connection_in(&world).as_deref(),
        Some(CONNECTED_AT)
    );

    assert_each_command_that_writes_keeps_the_time_of(&world, &made);
}

#[test]
fn no_command_that_writes_the_file_adds_a_time_of_the_connection_to_it() {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    assert_eq!(time_of_the_connection_in(&world), None);

    assert_each_command_that_writes_keeps_the_time_of(&world, &made);
}

#[test]
fn a_backup_that_the_extension_writes_brings_its_own_time_of_the_connection_or_none() {
    let backup = World::with_a_vault_of(&list_of(&[MAIL])).0;
    let of_the_backup = fields_of_the_file(&backup);
    for time in [Some(ANOTHER_TIME), None] {
        let (world, _made) = vault_with_more_fields(&[("connectedAt", CONNECTED_AT)]);
        let mut fields: Vec<(&str, &str)> = of_the_backup
            .iter()
            .map(|(name, value)| (name.as_str(), value.as_str()))
            .collect();
        fields.extend(time.map(|time| ("connectedAt", time)));
        write_the_fields(&backup, &fields);
        let restore = format!(
            r#"{{"type":"write","vault":{},"baseRevision":"{}"}}"#,
            String::from_utf8(backup.bytes()).unwrap(),
            revision_of(&world.bytes())
        );

        let answer = HostProcess::in_the_world(&world).ask(&restore);

        assert_eq!(answer["ok"], "true", "{answer:?}");
        assert_eq!(fields_of_the_file(&world)["id"], of_the_backup["id"]);
        assert_eq!(time_of_the_connection_in(&world).as_deref(), time);
    }
}

#[test]
fn a_command_drops_a_field_of_the_file_that_it_does_not_know() {
    let (world, made) = vault_with_more_fields(&[("later", "true")]);
    let mut terminal = world.runs(&["login", "add", "New"]);
    give_a_login(&mut terminal);
    terminal.ends_with(0);
    assert_eq!(world.titles(&made.key), ["Mail", "New"]);
    assert!(!fields_of_the_file(&world).contains_key("later"));
}

#[test]
fn a_command_encrypts_anew_what_it_changes_alone() {
    let world = World::new();
    make_a_vault(&world);
    let first = values_in(&world);
    assert_ne!(first.password.wrapped.iv, first.recovery.wrapped.iv);
    assert_ne!(first.password.wrapped.iv, first.data.iv);
    assert_ne!(first.recovery.wrapped.iv, first.data.iv);

    change_the_password(&world, NEW_PASSWORD);
    let second = values_in(&world);
    assert_ne!(second.password.wrapped.iv, first.password.wrapped.iv);
    assert_eq!(second.recovery.wrapped, first.recovery.wrapped);
    assert_eq!(second.data, first.data);

    let mut terminal = world.runs(&["master", "recovery-key"]);
    terminal.answer(PROMPT, NEW_PASSWORD);
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
    let third = values_in(&world);
    assert_eq!(third.password.wrapped, second.password.wrapped);
    assert_ne!(third.recovery.wrapped.iv, second.recovery.wrapped.iv);
    assert_eq!(third.data, second.data);
}

#[test]
fn the_same_password_gets_a_salt_of_its_own_each_time_that_it_is_set() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let after_each: Vec<Slot> = (0..2)
        .map(|_| {
            change_the_password(&world, PASSWORD);
            assert!(world.opens_with_the_password(PASSWORD));
            values_in(&world).password
        })
        .collect();
    assert_ne!(after_each[0].salt, after_each[1].salt);
    assert_ne!(after_each[0].wrapped, after_each[1].wrapped);
    for slot in after_each {
        assert_eq!(slot.iterations, Some(600_000));
    }
}

fn is_a_random_identifier(text: &str) -> bool {
    let groups: Vec<&str> = text.split('-').collect();
    groups.iter().map(|group| group.len()).eq([8, 4, 4, 4, 12])
        && text
            .chars()
            .all(|each| each == '-' || each.is_ascii_digit() || ('a'..='f').contains(&each))
        && groups[2].starts_with('4')
        && groups[3].starts_with(['8', '9', 'a', 'b'])
}

fn has_the_form_of_a_time(text: &str) -> bool {
    let form: String = text
        .chars()
        .map(|each| if each.is_ascii_digit() { '0' } else { each })
        .collect();
    form == "\"0000-00-00T00:00:00.000Z\""
}

#[test]
fn a_login_that_is_added_holds_eight_fields_with_an_identifier_of_its_own_and_one_time() {
    let (world, made) = World::with_a_vault_of("[]");
    for name in ["One", "Two"] {
        let mut terminal = world.runs(&["login", "add", name]);
        give_a_login(&mut terminal);
        terminal.ends_with(0);
    }

    let added: Vec<Fields> = world.entries(&made.key).iter().map(fields_of).collect();

    assert_eq!(added.len(), 2);
    assert_ne!(added[0]["id"], added[1]["id"]);
    for fields in added {
        assert!(fields.keys().eq([
            "createdAt",
            "id",
            "notes",
            "password",
            "title",
            "updatedAt",
            "url",
            "username"
        ]));
        assert_eq!(
            (fields["url"].as_str(), fields["notes"].as_str()),
            ("\"\"", "\"\"")
        );
        assert!(is_a_random_identifier(fields["id"].trim_matches('"')));
        assert_eq!(fields["createdAt"], fields["updatedAt"]);
        assert!(has_the_form_of_a_time(&fields["createdAt"]));
    }
}

#[test]
fn a_file_that_the_system_keeps_from_being_replaced_stays_and_no_new_file_is_left() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let before = world.bytes();
    let kept = Command::new("/usr/bin/chflags")
        .arg("uchg")
        .arg(world.vault_file())
        .status()
        .unwrap();
    assert!(kept.success());
    let names_before = names_in(&world.folder);
    let mut terminal = world.runs(&["login", "add", "New"]);

    give_a_login(&mut terminal);

    terminal.expect("vault: ");
    terminal.ends_with(1);
    assert!(before == world.bytes());
    let new: Vec<String> = names_in(&world.folder)
        .into_iter()
        .filter(|name| !names_before.contains(name))
        .collect();
    assert_eq!(new, [".vault.json.lock"]);
}
