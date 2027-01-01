#![cfg(test)]

use crate::command_lines::{assert_holds_the_forms_of, assert_holds_the_forms_of_the_keys};
use crate::computer::Computer;
use crate::servers::{Answer, Server};
use crate::support::{refusal, said_by, Said};
use crate::unread_vault::UnreadVault;
use crate::without_a_terminal::NO_TERMINAL;

const START_OF_A_LINE_ON_A_FORM: &str = "      ";

fn assert_is_the_part_of_the_help_for(group: &str, text: &str, help: &str) {
    assert_holds_the_forms_of(group, text);
    let start = format!("  vault {group} ");
    for line in text.lines() {
        assert!(
            line.starts_with(&start) || line.starts_with(START_OF_A_LINE_ON_A_FORM),
            "{line}"
        );
    }
    let (_before, after) = help.split_once(text).unwrap();
    assert!(!after.starts_with(START_OF_A_LINE_ON_A_FORM), "{text}");
}

#[test]
fn each_way_to_the_help_of_a_group_prints_its_lines_and_does_nothing_else() {
    let vault = UnreadVault::new();
    let before = vault.settings_and_registration();
    let help = vault.said(&["help"]).output;
    let folder = vault.folder_of_the_registration();
    let folder = folder.to_str().unwrap();

    for (group, line) in [
        ("file", &["file"][..]),
        ("file", &["file", "--help"]),
        ("file", &["file", "--help", "extra"]),
        ("file", &["file", "use", "/tmp/other.vault", "-h"]),
        ("file", &["file", "show", "--help"]),
        ("file", &["--help", "file"]),
        ("login", &["login"]),
        ("login", &["login", "--help"]),
        ("login", &["login", "add", "Bank", "--help"]),
        ("login", &["login", "list", "-h"]),
        ("login", &["--help", "login", "remove", "Mail"]),
        ("login", &["login", "show", "--help"]),
        ("master", &["master"]),
        ("master", &["master", "--help"]),
        ("master", &["master", "change", "--help"]),
        ("master", &["--help", "master"]),
        ("chrome", &["chrome"]),
        ("chrome", &["chrome", "-h"]),
        ("chrome", &["-h", "chrome"]),
        ("chrome", &["chrome", "connect", "--dir", folder, "--help"]),
        ("key", &["key", "add", "records", "--vault", "--help"]),
        ("key", &["key", "list", "--vault", "-h"]),
        ("key", &["key", "remove", "records", "--help", "--vault"]),
        ("key", &["--help", "key", "remove", "records", "--vault"]),
        ("update", &["update"]),
        ("update", &["update", "--help"]),
        ("update", &["--help", "update"]),
        ("update", &["update", "install", "--yes", "--help"]),
        ("file", &["help", "file"]),
        ("file", &["file", "help"]),
        ("login", &["help", "login"]),
        ("login", &["login", "help", "add", "Bank"]),
        ("master", &["help", "master"]),
        ("master", &["master", "help"]),
        ("chrome", &["help", "chrome"]),
        ("chrome", &["chrome", "--dir", folder, "help"]),
        ("otp", &["help", "otp"]),
        ("otp", &["otp", "help", "enroll"]),
        ("key", &["help", "key", "run"]),
        ("key", &["key", "help", "run"]),
        ("update", &["help", "update"]),
        ("update", &["update", "help"]),
    ] {
        let said = vault.said(line);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_is_the_part_of_the_help_for(group, &said.output, &help);
    }
    assert_eq!(vault.settings_and_registration(), before);
    vault.assert_that_no_request_was_sent();
}

#[test]
fn an_option_that_a_command_does_not_know_ends_it_before_anything_is_opened() {
    let vault = UnreadVault::new();

    for (option, line) in [
        ("--vault", &["login", "list", "--vault"][..]),
        ("--vault", &["login", "add", "Mail", "--vault"]),
        ("--vault", &["master", "change", "--vault"]),
        ("--vault", &["file", "where", "--vault"]),
        ("--vault", &["--vault", "key", "list"]),
        (
            "--until",
            &[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "bearer",
                "--url",
                "https://api.example.com/",
                "--until",
                "2027-06-30",
            ],
        ),
        (
            "--until",
            &["key", "list", "--vault", "--until", "2027-06-30"],
        ),
        (
            "--access-key-id",
            &[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "sigv4",
                "--url",
                "https://s3.example.com/",
                "--access-key-id",
                "AKIDEXAMPLE",
            ],
        ),
        (
            "--in",
            &["key", "remove", "records", "--vault", "--in", "staging"],
        ),
    ] {
        assert_eq!(
            vault.said(line),
            refusal(64, &format!("알 수 없는 옵션: {option}")),
            "{line:?}"
        );
    }
}

#[test]
fn an_option_that_only_an_act_on_added_keys_takes_is_refused_beside_the_help_and_other_commands() {
    let vault = UnreadVault::new();

    for line in [
        &["--until", "2099-06-30", "key"][..],
        &["--until", "2099-06-30", "key", "help"],
        &["--then", "drafts", "key", "run", "--help"],
        &["--last", "1", "key", "show"],
        &["--until", "2099-06-30", "login", "list"],
        &["--then", "drafts", "otp", "enroll"],
        &["--last", "1", "file", "where"],
        &["--only-here", "login", "list"],
        &[
            "--only-here",
            "key",
            "add",
            "records",
            "--vault",
            "--scheme",
            "bearer",
        ],
        &[
            "--access-key-id",
            "AKIDEXAMPLE",
            "key",
            "add",
            "records",
            "--vault",
            "--scheme",
            "sigv4",
        ],
        &["--until", "2099-06-30", "key", "list", "--vault"],
        &["--then", "drafts", "key", "remove", "records", "--vault"],
    ] {
        assert_eq!(
            vault.said(line),
            refusal(64, &format!("알 수 없는 옵션: {}", line[0])),
            "{line:?}"
        );
    }
}

#[test]
fn a_new_key_of_the_vault_without_a_scheme_is_answered_with_its_form() {
    let vault = UnreadVault::new();

    for line in [
        &[
            "key",
            "add",
            "records",
            "--vault",
            "--url",
            "https://api.example.com/",
        ][..],
        &["key", "add", "--vault"],
    ] {
        assert_eq!(
            vault.said(line),
            refusal(64, "사용법: vault key add <이름> --vault --scheme <방식> --url <주소> [--environment <환경>] [--type <종류>] [--asked | --open | --maker]"),
            "{line:?}"
        );
    }
}

#[test]
fn the_option_of_the_vault_before_the_act_is_no_act() {
    let vault = UnreadVault::new();

    for line in [&["key", "--vault"][..], &["key", "--vault", "list"]] {
        let said = vault.said(line);

        assert_eq!((said.status, said.output.as_str()), (64, ""), "{line:?}");
        assert_holds_the_forms_of_the_keys(&said.error);
    }
}

#[test]
fn a_help_opens_nothing() {
    let vault = UnreadVault::new();

    for line in [
        &["help"][..],
        &["login", "remove", "--help"],
        &["otp"],
        &["key", "--help"],
    ] {
        assert_eq!(vault.said(line).status, 0, "{line:?}");
    }
    vault.assert_that_no_request_was_sent();
}

#[test]
fn a_word_that_is_no_act_is_named_with_the_lines_of_its_group() {
    let vault = UnreadVault::new();

    for (group, line, named) in [
        ("file", &["file", "show"][..], "file show"),
        ("login", &["login", "rm"], "login rm"),
        ("login", &["login", "show", "Mail"], "login show"),
        ("master", &["master", "passwd"], "master passwd"),
        (
            "chrome",
            &["chrome", "connect-chrome"],
            "chrome connect-chrome",
        ),
        ("update", &["update", "now"], "update now"),
        ("update", &["update", "--dir", "D", "now"], "update now"),
        ("master", &["master", ""], "master "),
    ] {
        let help = vault.said(&[group]).output;

        assert_eq!(
            vault.said(line),
            Said {
                status: 64,
                output: String::new(),
                error: format!("vault: 알 수 없는 명령 \"{named}\".\n{help}"),
            }
        );
    }
    vault.assert_that_no_request_was_sent();
}

#[test]
fn each_act_of_a_group_does_the_work_of_its_command() {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    server.now_answers(computer.release("1.1.7").answers());
    let folder = computer.world.folder.join("hosts");
    let folder = folder.to_str().unwrap();
    let said = |line: &[&str]| said_by(&mut computer.command_without_a_terminal(line));

    for line in [
        &["file", "init"][..],
        &["login", "add", "Bank"],
        &["login", "list"],
        &["login", "remove", "Mail"],
        &["master", "change"],
        &["master", "recover"],
        &["master", "recovery-key"],
    ] {
        assert_eq!(said(line), refusal(2, NO_TERMINAL), "{line:?}");
    }
    for (line, told) in [
        (&["file", "where"][..], "\n  설정: 기본값\n"),
        (&["file", "use", "/tmp/other.vault"], "/tmp/other.vault"),
        (
            &["chrome", "connect", "--dir", folder],
            "Chrome 확장과 연결했습니다.\n",
        ),
        (
            &["chrome", "disconnect", "--dir", folder],
            "Chrome 연결을 해제했습니다: ",
        ),
        (&["update", "check"], "현재 버전: 1.1.7\n"),
        (&["update", "install", "--yes"], "이미 최신 버전입니다.\n"),
        (&["update", "source"], "업데이트 출처: "),
    ] {
        let said = said(line);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert!(said.output.contains(told), "{line:?}: {}", said.output);
    }
}
