#![cfg(test)]

use crate::command_lines::assert_holds_the_forms_of;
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
        ("master", &["master"]),
        ("master", &["master", "--help"]),
        ("master", &["master", "change", "--help"]),
        ("master", &["--help", "master"]),
        ("chrome", &["chrome"]),
        ("chrome", &["chrome", "-h"]),
        ("chrome", &["chrome", "connect", "--dir", folder, "--help"]),
        ("update", &["update"]),
        ("update", &["update", "--help"]),
        ("update", &["update", "install", "--yes", "--help"]),
    ] {
        let said = vault.said(line);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_is_the_part_of_the_help_for(group, &said.output, &help);
    }
    assert_eq!(vault.settings_and_registration(), before);
    vault.assert_that_no_request_was_sent();
}

#[test]
fn a_help_opens_nothing() {
    let vault = UnreadVault::new();

    for line in [
        &["help"][..],
        &["rm", "--help"],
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
        ["file", "init"],
        ["master", "change"],
        ["master", "recover"],
        ["master", "recovery-key"],
    ] {
        assert_eq!(said(&line), refusal(2, NO_TERMINAL), "{line:?}");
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
