#![cfg(test)]

use crate::host_process::HostProcess;
use crate::keys::{give_a_value, key_of, ADD_RECORDS};
use crate::support::{fields_in, list_of, vault_with, World, MAIL};
use crate::terminal::{Terminal, PROMPT};
use crate::writing_the_file::{vault_with_more_fields, without_spaces, write_the_fields, PASSKEYS};
use std::fs;
use vault_file::changing::NewVault;

pub const PROMPT_FOR_A_KEY: &str = "복구 키 (입력은 화면에 보이지 않음): ";
const NEW_PASSWORD: &str = "another long secret";
const NEW: &str = "새 마스터 비밀번호";

pub fn put_passkeys_in_the_place_of_the_password(world: &World) {
    let fields = fields_in(&String::from_utf8(world.bytes()).unwrap());
    let fields: Vec<(&str, &str)> = fields
        .iter()
        .map(|(name, value)| match name.as_str() {
            "password" => ("passkeys", PASSKEYS),
            name => (name, value.as_str()),
        })
        .collect();
    write_the_fields(world, &fields);
}

fn vault_without_a_master_password() -> (World, NewVault) {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL, &key_of("staging", "")]));
    put_passkeys_in_the_place_of_the_password(&world);
    (world, made)
}

fn answer_as_the_command_asks(terminal: &mut Terminal, line: &[&str]) {
    match line {
        ["login", "add", ..] => {
            terminal.answer("이메일: ", "");
            terminal.answer_twice("비밀번호", "new-secret-1");
        }
        ["key", "add", ..] => give_a_value(terminal, "new-value-1"),
        [_, "remove", ..] => terminal.answer("지울까요? (y/N) ", "y"),
        ["login", "list"] => terminal.expect("Mail"),
        ["key", "list", ..] => terminal.expect("records"),
        ["master", "change"] => terminal.answer_twice(NEW, NEW_PASSWORD),
        _ => {
            terminal.note_the_new_recovery_key();
        }
    }
}

#[test]
fn each_command_asks_for_the_recovery_key_and_keeps_the_passkeys() {
    for line in [
        &["login", "add", "New"][..],
        &["login", "list"],
        &["login", "remove", "Mail"],
        &ADD_RECORDS,
        &["key", "list", "--vault"],
        &[
            "key",
            "remove",
            "records",
            "--vault",
            "--environment",
            "staging",
        ],
        &["master", "change"],
        &["master", "recovery-key"],
    ] {
        let (world, made) = vault_without_a_master_password();
        let mut terminal = world.runs(line);
        terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
        answer_as_the_command_asks(&mut terminal, line);
        terminal.ends_with(0);

        assert!(!terminal
            .screen()
            .replace(&format!("{NEW}: "), "")
            .contains(PROMPT));
        let fields = fields_in(&fs::read_to_string(world.vault_file()).unwrap());
        assert_eq!(without_spaces(&fields["passkeys"]), PASSKEYS);
        assert_eq!(
            fields.contains_key("password"),
            line == ["master", "change"]
        );
    }
}

#[test]
fn a_recovery_key_is_taken_in_lower_case_with_spaces() {
    let (world, made) = vault_without_a_master_password();
    let mut terminal = world.runs(&["login", "list"]);
    terminal.answer(
        PROMPT_FOR_A_KEY,
        &made.recovery_key.to_lowercase().replace('-', " "),
    );
    terminal.expect("Mail");
    terminal.ends_with(0);
}

#[test]
fn three_wrong_recovery_keys_write_nothing() {
    let (world, _made) = vault_without_a_master_password();
    let before = world.bytes();
    let of_another_vault = vault_with(&list_of(&[MAIL])).recovery_key;
    let mut terminal = world.runs(&["login", "add", "New"]);
    for (typed, said) in [
        (
            of_another_vault.as_str(),
            "복구 키가 올바르지 않습니다.\r\n",
        ),
        ("no recovery key", "복구 키 형식이 올바르지 않습니다"),
        ("no recovery key", "vault: 복구 키가 세 번 틀렸습니다.\r\n"),
    ] {
        terminal.answer(PROMPT_FOR_A_KEY, typed);
        terminal.expect(said);
    }
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn a_new_recovery_key_is_the_way_in_beside_the_passkeys() {
    let (world, made) = vault_without_a_master_password();
    let mut terminal = world.runs(&["master", "recovery-key"]);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    let key = terminal.note_the_new_recovery_key();
    terminal.expect("복구 키를 새로 발급했습니다.\r\n");
    terminal.ends_with(0);
    assert!(terminal
        .screen()
        .contains("패스키를 쓸 수 없을 때 금고를 여는 유일한 수단입니다."));
    assert!(world.opens_with_the_recovery_key(&key));
    assert!(!world.opens_with_the_recovery_key(&made.recovery_key));
}

#[test]
fn a_first_master_password_opens_the_vault_beside_the_same_recovery_key() {
    let (world, made) = vault_without_a_master_password();
    let mut terminal = world.runs(&["master", "change"]);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    terminal.answer_twice(NEW, NEW_PASSWORD);
    terminal.expect("마스터 비밀번호를 만들었습니다.\r\n");
    terminal.ends_with(0);
    assert!(world.opens_with_the_password(NEW_PASSWORD));
    assert!(world.opens_with_the_recovery_key(&made.recovery_key));
}

#[test]
fn a_recovery_keeps_the_passkeys_and_gives_the_vault_a_master_password() {
    let (world, made) = vault_without_a_master_password();
    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    terminal.answer_twice(NEW, NEW_PASSWORD);
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
    let fields = fields_in(&fs::read_to_string(world.vault_file()).unwrap());
    assert_eq!(without_spaces(&fields["passkeys"]), PASSKEYS);
    assert!(world.opens_with_the_password(NEW_PASSWORD));
}

#[test]
fn a_vault_with_both_asks_for_the_master_password_alone() {
    let (world, _made) = vault_with_more_fields(&[("passkeys", PASSKEYS)]);
    let mut terminal = world.runs(&["login", "list"]);
    terminal.unlock();
    terminal.ends_with(0);
    assert!(!terminal.screen().contains(PROMPT_FOR_A_KEY));
}

#[test]
fn the_host_gives_and_writes_such_a_vault_with_its_passkeys() {
    let (world, _made) = vault_without_a_master_password();
    let before = world.bytes();
    let mut host = HostProcess::in_the_world(&world);

    let given = host.ask(r#"{"type":"read"}"#);
    let (vault, revision) = (&given["vault"], &given["revision"]);
    let written = host.ask(&format!(
        r#"{{"type":"write","vault":{vault},"baseRevision":{revision}}}"#
    ));

    assert_eq!(fields_in(vault)["passkeys"], PASSKEYS);
    assert_eq!(written["ok"], "true", "{written:?}");
    let [before, after] =
        [before, world.bytes()].map(|bytes| without_spaces(&String::from_utf8(bytes).unwrap()));
    assert_eq!(after, before);
}

#[test]
fn passkeys_of_another_form_are_refused_before_a_secret() {
    let (world, _made) = vault_with_more_fields(&[("passkeys", "{}")]);
    let before = world.bytes();
    let mut terminal = world.runs(&["login", "add", "New"]);
    terminal.ends_with(1);
    assert_eq!(
        terminal.screen(),
        "vault: 금고 파일 형식이 올바르지 않습니다\r\n"
    );
    assert!(before == world.bytes());
}
