#![cfg(test)]

use crate::computer_with_keys::{pipe_that_holds, ComputerWithKeys, NAME_OF_THE_HELPER};
use crate::support::{refusal, said_by, said_with, vault_with, Said, PASSWORD};
use crate::written_program::write_a_program;
use std::ffi::OsStr;
use std::fs::{self, Permissions};
use std::io::{pipe, Read};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{symlink, PermissionsExt};
use std::process::Command;

const NOT_INSTALLED: &str = "vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install-in-wsl.sh 로 설치하세요";
const NOT_ENROLLED: &str =
    "이 Mac 은 이 금고에 등록되지 않았습니다. 터미널에서 vault key enroll 을 실행하세요.";
const VAULT_NEEDS_ITS_HELPER_BESIDE_IT: bool = !cfg!(target_os = "macos");

fn as_without_the_helper(with_it: Said) -> Said {
    if VAULT_NEEDS_ITS_HELPER_BESIDE_IT {
        refusal(1, NOT_INSTALLED)
    } else {
        with_it
    }
}

#[test]
fn an_act_begins_without_the_helper_on_macos_and_names_the_install_on_linux() {
    let computer = ComputerWithKeys::without_the_helper();
    computer.world.write(&vault_with("[]").vault);
    let mark = computer.world.folder.join("helper-started");
    for (status, words) in [
        (0, &["list"][..]),
        (3, &["state"]),
        (2, &["lock", "x"]),
        (2, &["enroll", "x"]),
        (2, &["add"]),
        (2, &["remove"]),
        (2, &["stand"]),
        (2, &["record", "x"]),
        (1, &["run", "records", "ADDRESS", "TOKEN", "--", "true"]),
    ] {
        write_a_program(&computer.helper(), &format!("touch '{}'", mark.display()));
        let with_it = computer.said(words);
        fs::remove_file(computer.helper()).unwrap();
        let without_it = computer.said(words);
        symlink(computer.programs.join("gone"), computer.helper()).unwrap();
        let with_a_link_that_leads_nowhere = computer.said(words);
        fs::remove_file(computer.helper()).unwrap();

        assert_eq!(with_it.status, status, "{words:?}: {}", with_it.error);
        assert!(!with_it.error.contains(NAME_OF_THE_HELPER));
        assert!(!with_it.error.contains("scripts/install"));
        assert_eq!(
            with_it.error.contains(NOT_ENROLLED),
            words[0] == "run",
            "{words:?}: {}",
            with_it.error
        );
        assert_eq!(without_it, with_a_link_that_leads_nowhere, "{words:?}");
        assert_eq!(without_it, as_without_the_helper(with_it), "{words:?}");
    }
    assert!(!mark.exists());
}

#[test]
fn the_helper_is_looked_for_beside_the_file_of_vault_and_not_beside_a_link() {
    let computer = ComputerWithKeys::new();
    computer.put_links_beside_other_programs();
    let through_the_link = || said_by(computer.started(&computer.link()).args(["key", "list"]));

    let beside_the_file = through_the_link();
    fs::remove_file(computer.helper()).unwrap();
    let beside_the_link_alone = through_the_link();

    assert_eq!(
        (beside_the_file.status, beside_the_file.error.as_str()),
        (0, "")
    );
    assert_eq!(
        beside_the_link_alone,
        as_without_the_helper(beside_the_file)
    );
}

#[test]
fn a_helper_that_may_not_be_run_ends_an_act_that_starts_it_with_the_reason_of_the_system() {
    let computer = ComputerWithKeys::new();
    fs::set_permissions(computer.helper(), Permissions::from_mode(0o644)).unwrap();

    let added = said_with(
        pipe_that_holds("the value"),
        &mut computer.command(&["add", "records", "--scheme", "variable"]),
    );
    let list = computer.said(&["list"]);

    assert_eq!((added.status, added.output.as_str()), (1, ""));
    assert!(added.error.contains("Permission denied"), "{}", added.error);
    assert_eq!(list.status, 0, "{}", list.error);
    assert!(!list.output.contains("records"));
}

#[test]
fn a_missing_helper_comes_before_a_word_that_is_no_utf8() {
    let computer = ComputerWithKeys::without_the_helper();
    let mut words: Vec<&OsStr> = ["run", "records", "ADDRESS", "TOKEN", "--", "printf"]
        .into_iter()
        .map(OsStr::new)
        .collect();
    words.push(OsStr::from_bytes(b"\xff"));

    let said = said_by(&mut computer.command(&words));

    assert_eq!(
        said,
        as_without_the_helper(Said {
            status: 2,
            output: String::new(),
            error: String::from("UTF-8 이 아닌 단어는 받지 않습니다.\n"),
        })
    );
}

#[test]
fn an_act_that_names_the_install_asks_nothing_and_leaves_the_keys_and_the_input() {
    if !VAULT_NEEDS_ITS_HELPER_BESIDE_IT {
        return;
    }
    let computer = ComputerWithKeys::with_open_keys();
    fs::remove_file(computer.helper()).unwrap();
    let mut adding = computer.command(&["add", "records", "--scheme", "variable"]);
    let (never_written, kept_open) = pipe().unwrap();
    let mut input = pipe_that_holds("the value");

    let locked = computer.said(&["lock"]);
    let without_a_value = said_with(never_written, &mut adding);
    let with_a_value = said_with(input.try_clone().unwrap(), &mut adding);

    drop(kept_open);
    for said in [locked, without_a_value, with_a_value] {
        assert_eq!(said, refusal(1, NOT_INSTALLED));
    }
    assert!(computer.has_a_process_that_holds_the_keys());
    assert!(!computer.places().added_keys_file.exists());
    let mut left = String::new();
    input.read_to_string(&mut left).unwrap();
    assert_eq!(left, "the value");
}

#[test]
fn an_enrollment_that_names_the_install_reads_no_file_and_shows_no_prompt() {
    if !VAULT_NEEDS_ITS_HELPER_BESIDE_IT {
        return;
    }
    let computer = ComputerWithKeys::without_the_helper();
    let made = Command::new("mkfifo")
        .arg(computer.world.vault_file())
        .status()
        .unwrap();
    assert!(made.success());

    let shown =
        computer.shown_in_a_terminal(&format!("'{}' key enroll", computer.vault().display()));

    assert_eq!(shown, format!("vault: {NOT_INSTALLED}\r\n"));
    assert!(!computer.places().presence_file.exists());
}

#[test]
fn a_command_on_the_vault_asks_for_a_terminal_and_names_no_install_without_the_helper() {
    let computer = ComputerWithKeys::without_the_helper();
    for words in [
        &["key", "add", "records", "--vault", "--scheme", "bearer"][..],
        &["key", "list", "--vault"],
        &["key", "remove", "records", "--vault"],
    ] {
        let said = said_by(&mut computer.without_a_terminal(words));

        assert_eq!(said.status, 2, "{words:?}");
        assert!(
            said.error.contains("터미널에서 직접 실행하세요"),
            "{}",
            said.error
        );
    }
}

#[test]
fn a_key_of_the_vault_is_added_listed_and_removed_in_a_terminal_without_the_helper() {
    let computer = ComputerWithKeys::without_the_helper();
    let made = vault_with("[]");
    computer.world.write(&made.vault);
    let shown_by = |words: &str, answers_after_the_password: &[(&str, &str)]| {
        let shown = computer.shown_to_a_person_who_answers(
            &format!(
                "'{}' key {words}\necho \"ended with $?\"",
                computer.vault().display()
            ),
            &[
                &[("마스터 비밀번호: ", PASSWORD)],
                answers_after_the_password,
            ]
            .concat(),
        );
        assert!(shown.ends_with("ended with 0\r\n"), "{words}: {shown}");
        for name in ["WSL", "scripts/install", NAME_OF_THE_HELPER] {
            assert!(!shown.contains(name), "{words}: {shown}");
        }
        shown
    };

    shown_by(
        "add records --vault --scheme bearer --url https://api.example.com/",
        &[("키 값: ", "the value"), ("키 값 확인: ", "the value")],
    );
    let listed = shown_by("list --vault", &[]);
    shown_by("remove records --vault", &[("(y/N) ", "y")]);

    assert!(listed.contains("records"), "{listed}");
    assert_eq!(computer.world.titles(&made.key), [""; 0]);
}
