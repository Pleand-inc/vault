#![cfg(test)]

use crate::entries_of_other_programs::with;
use crate::keys::{give_a_value, key_of};
use crate::new_recovery_keys::files_of_keys_in;
use crate::support::{list_of, vault_with, World, MAIL, SHOP};
use crate::terminal::{Terminal, QUESTION_FOR_A_FOLDER};
use std::fs;
use std::path::PathBuf;
use vault_file::changing::NewVault;

const NEW_PASSWORD: &str = "another long secret";
const ADDRESS_OF_A_KEY: &str = "https://api.example.com/";
const ANOTHER_VAULT: &str =
    "vault: 그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요.\r\n";
const NOT_OPENED: &str =
    "vault: 금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다\r\n";

struct CommandThatWaits {
    arguments: &'static [&'static str],
    wait: fn(&mut Terminal, &NewVault),
    answer: fn(&mut Terminal),
    said_at_another_vault: &'static str,
}

fn save_into_the_folder(terminal: &mut Terminal) {
    terminal.type_line("y");
}

fn wait_for_the_folder(terminal: &mut Terminal) {
    terminal.see_the_new_recovery_key();
    terminal.type_line("");
    terminal.answer(QUESTION_FOR_A_FOLDER, "~/keys");
    terminal.expect("저장할까요? (y/N) ");
}

const COMMANDS: [CommandThatWaits; 5] = [
    CommandThatWaits {
        arguments: &["login", "add", "New"],
        wait: |terminal, _| {
            terminal.unlock();
            terminal.answer("이메일: ", "");
            terminal.answer("비밀번호: ", "new-secret-1");
            terminal.expect("비밀번호 확인: ");
        },
        answer: |terminal| terminal.type_line("new-secret-1"),
        said_at_another_vault: NOT_OPENED,
    },
    CommandThatWaits {
        arguments: &["login", "remove", "Mail"],
        wait: |terminal, _| {
            terminal.unlock();
            terminal.expect("(y/N) ");
        },
        answer: |terminal| terminal.type_line("y"),
        said_at_another_vault: NOT_OPENED,
    },
    CommandThatWaits {
        arguments: &["master", "change"],
        wait: |terminal, _| {
            terminal.unlock();
            terminal.answer("새 마스터 비밀번호: ", NEW_PASSWORD);
            terminal.expect("새 마스터 비밀번호 확인: ");
        },
        answer: |terminal| terminal.type_line(NEW_PASSWORD),
        said_at_another_vault: ANOTHER_VAULT,
    },
    CommandThatWaits {
        arguments: &["master", "recover"],
        wait: |terminal, made| {
            terminal.answer("복구 키 (입력은 화면에 보이지 않음): ", &made.recovery_key);
            terminal.answer_twice("새 마스터 비밀번호", NEW_PASSWORD);
            wait_for_the_folder(terminal);
        },
        answer: save_into_the_folder,
        said_at_another_vault: ANOTHER_VAULT,
    },
    CommandThatWaits {
        arguments: &["master", "recovery-key"],
        wait: |terminal, _| {
            terminal.unlock();
            wait_for_the_folder(terminal);
        },
        answer: save_into_the_folder,
        said_at_another_vault: ANOTHER_VAULT,
    },
];

fn after_a_change_of_another_program(
    command: &CommandThatWaits,
    change: impl FnOnce(&World, &NewVault),
) -> (World, NewVault, Terminal) {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let mut terminal = world.runs(command.arguments);
    (command.wait)(&mut terminal, &made);
    change(&world, &made);
    (command.answer)(&mut terminal);
    (world, made, terminal)
}

#[test]
fn an_entry_that_came_meanwhile_stays() {
    for (command, titles) in COMMANDS.iter().zip([
        &["Mail", "Shop", "New"][..],
        &["Shop"],
        &["Mail", "Shop"],
        &["Mail", "Shop"],
        &["Mail", "Shop"],
    ]) {
        let (world, made, mut terminal) =
            after_a_change_of_another_program(command, |world, made| {
                world.save_as_another_program(&made.key, &list_of(&[MAIL, SHOP]));
            });
        terminal.ends_with(0);
        assert_eq!(world.titles(&made.key), titles, "{:?}", command.arguments);
        let has_a_new_password = matches!(command.arguments, ["master", "change" | "recover"]);
        assert_eq!(
            world.opens_with_the_password(NEW_PASSWORD),
            has_a_new_password
        );
        let has_a_new_key = matches!(command.arguments, ["master", "recovery-key" | "recover"]);
        assert_eq!(
            world.opens_with_the_recovery_key(&made.recovery_key),
            !has_a_new_key
        );
    }
}

#[test]
fn a_removal_of_a_key_leaves_an_entry_that_came_meanwhile() {
    let records = key_of("", "");
    let (world, made) = World::with_a_vault_of(&list_of(&[&records]));
    let mut terminal = world.runs(&["key", "remove", "records", "--vault"]);
    terminal.unlock();
    terminal.expect("(y/N) ");
    world.save_as_another_program(&made.key, &list_of(&[&records, SHOP]));
    terminal.type_line("y");
    terminal.ends_with(0);
    assert_eq!(world.titles(&made.key), ["Shop"]);
}

#[test]
fn a_new_recovery_key_opens_a_vault_that_got_an_entry_meanwhile() {
    for act in ["recovery-key", "recover"] {
        let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
        let mut terminal = world.runs(&["master", act]);
        if act == "recover" {
            terminal.answer("복구 키 (입력은 화면에 보이지 않음): ", &made.recovery_key);
            terminal.answer_twice("새 마스터 비밀번호", NEW_PASSWORD);
        } else {
            terminal.unlock();
        }
        let key = terminal.see_the_new_recovery_key();
        world.save_as_another_program(&made.key, &list_of(&[MAIL, SHOP]));
        terminal.type_line("");
        terminal.save_the_recovery_key_into("~/keys");
        terminal.ends_with(0);
        assert!(world.opens_with_the_recovery_key(&key));
        assert_eq!(world.titles(&made.key), ["Mail", "Shop"]);
    }
}

#[test]
fn another_vault_that_came_meanwhile_stays_and_no_file_of_a_new_key_is_left() {
    for command in &COMMANDS {
        let another = vault_with("[]").vault;
        let (world, _made, mut terminal) =
            after_a_change_of_another_program(command, |world, _| world.write(&another));
        terminal.expect(command.said_at_another_vault);
        terminal.ends_with(1);
        assert_eq!(
            String::from_utf8(world.bytes()).unwrap(),
            another.text().unwrap()
        );
        assert_eq!(
            files_of_keys_in(&world.home().join("keys")),
            Vec::<PathBuf>::new()
        );
    }
}

#[test]
fn a_file_that_went_meanwhile_is_not_made_again_and_no_file_of_a_new_key_is_left() {
    for command in &COMMANDS {
        let (world, _made, mut terminal) =
            after_a_change_of_another_program(command, |world, _| {
                fs::remove_file(world.vault_file()).unwrap();
            });
        terminal.expect(&format!(
            "vault: 금고가 없습니다: {}\r\n먼저 vault file init 을 실행하세요.\r\n",
            world.vault_file().display()
        ));
        terminal.ends_with(1);
        assert!(!world.vault_file().exists());
        assert_eq!(
            files_of_keys_in(&world.home().join("keys")),
            Vec::<PathBuf>::new()
        );
    }
}

struct ConfirmedChange {
    entry: String,
    arguments: &'static [&'static str],
    answer: fn(&mut Terminal),
}

impl ConfirmedChange {
    fn is_refused_after(&self, entries: &str, sentence: &str) {
        let (world, made) = World::with_a_vault_of(&list_of(&[&self.entry]));
        let mut terminal = world.runs(self.arguments);
        terminal.unlock();
        terminal.answer("수정할까요? (y/N) ", "y");
        world.save_as_another_program(&made.key, entries);
        let before = world.bytes();
        (self.answer)(&mut terminal);
        terminal.expect(&format!("vault: {sentence}\r\n"));
        terminal.ends_with(1);
        assert!(before == world.bytes());
    }
}

fn change_of_mail(answer: fn(&mut Terminal)) -> ConfirmedChange {
    ConfirmedChange {
        entry: MAIL.to_owned(),
        arguments: &["login", "add", "Mail"],
        answer,
    }
}

fn give_another_email_and_password(terminal: &mut Terminal) {
    terminal.answer("이메일 (Enter: 기존 값 유지): ", "bob@example.com");
    terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "new-secret-1");
    terminal.answer("비밀번호 확인: ", "new-secret-1");
}

#[test]
fn a_login_that_went_after_its_change_was_confirmed_is_not_made_again() {
    for change in [
        change_of_mail(|terminal| {
            terminal.answer("이메일 (Enter: 기존 값 유지): ", "");
            terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "");
        }),
        change_of_mail(|terminal| {
            terminal.answer("이메일 (Enter: 기존 값 유지): ", "bob@example.com");
            terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "");
        }),
        change_of_mail(give_another_email_and_password),
        ConfirmedChange {
            entry: MAIL.to_owned(),
            arguments: &[
                "key",
                "add",
                "Mail",
                "--vault",
                "--scheme",
                "bearer",
                "--url",
                ADDRESS_OF_A_KEY,
            ],
            answer: |terminal| give_a_value(terminal, "new-value-1"),
        },
    ] {
        change.is_refused_after(
            &list_of(&[SHOP]),
            "그 사이 \"Mail\" 항목이 없어졌습니다. 다시 실행하세요.",
        );
    }
}

#[test]
fn a_key_that_went_after_its_change_was_confirmed_is_not_made_again() {
    ConfirmedChange {
        entry: key_of("staging", "asked"),
        arguments: &[
            "key",
            "add",
            "records",
            "--vault",
            "--scheme",
            "bearer",
            "--url",
            ADDRESS_OF_A_KEY,
            "--environment",
            "staging",
        ],
        answer: |terminal| give_a_value(terminal, "new-value-1"),
    }
    .is_refused_after(
        &list_of(&[SHOP]),
        "그 사이 \"records\" (staging) 항목이 없어졌습니다. 다시 실행하세요.",
    );
}

#[test]
fn a_login_that_became_a_key_after_its_change_was_confirmed_gets_no_email_and_no_password() {
    let as_a_key = with(MAIL, &[r#""kind":"key""#, r#""scheme":"bearer""#]);
    change_of_mail(give_another_email_and_password).is_refused_after(
        &list_of(&[&as_a_key]),
        "\"Mail\" 은 키입니다. 값을 바꾸려면 이렇게 실행하세요: vault key add Mail --vault --scheme bearer --url <주소>",
    );
}
