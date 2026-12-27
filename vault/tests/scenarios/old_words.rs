#![cfg(test)]

use crate::support::{list_of, refusal, World, MAIL};
use crate::unread_vault::UnreadVault;
use std::fs;

const LINES: [(&str, &str); 9] = [
    ("init", "vault init 은 vault file init 으로 바뀌었습니다"),
    ("where", "vault where 는 vault file where 로 바뀌었습니다"),
    ("use", "vault use 는 vault file use 로 바뀌었습니다"),
    (
        "passwd",
        "vault passwd 는 vault master change 로 바뀌었습니다",
    ),
    (
        "recover",
        "vault recover 는 vault master recover 로 바뀌었습니다",
    ),
    (
        "recovery-key",
        "vault recovery-key 는 vault master recovery-key 로 바뀌었습니다",
    ),
    (
        "connect-chrome",
        "vault connect-chrome 은 vault chrome connect 로 바뀌었습니다",
    ),
    (
        "disconnect-chrome",
        "vault disconnect-chrome 은 vault chrome disconnect 로 바뀌었습니다",
    ),
    (
        "update-source",
        "vault update-source 는 vault update source 로 바뀌었습니다",
    ),
];
const LINE_OF_THE_CHECK: &str = "vault update --check 는 vault update check 로 바뀌었습니다";
const LINE_OF_THE_YES: &str = "vault update --yes 는 vault update install --yes 로 바뀌었습니다";

fn line_of(word: &str) -> &'static str {
    let (_word, line) = LINES.into_iter().find(|(old, _line)| *old == word).unwrap();
    line
}

#[test]
fn each_old_word_ends_with_the_command_that_took_its_place() {
    let vault = UnreadVault::new();
    for (word, line) in LINES {
        for after in [&[][..], &["--help"], &["-h"], &["x"]] {
            assert_eq!(
                vault.said(&[&[word], after].concat()),
                refusal(64, line),
                "{word} {after:?}"
            );
        }
    }
}

#[test]
fn the_old_options_of_the_update_end_with_the_act_that_took_their_place() {
    let vault = UnreadVault::new();
    for (words, line) in [
        (&["--check"][..], LINE_OF_THE_CHECK),
        (&["--check", "--yes"], LINE_OF_THE_CHECK),
        (&["--yes", "--check"], LINE_OF_THE_CHECK),
        (&["--check", "--help"], LINE_OF_THE_CHECK),
        (&["install", "--check"], LINE_OF_THE_CHECK),
        (&["--yes"], LINE_OF_THE_YES),
    ] {
        assert_eq!(
            vault.said(&[&["update"], words].concat()),
            refusal(64, line),
            "{words:?}"
        );
    }
    vault.assert_that_no_request_was_sent();
}

#[test]
fn an_old_word_that_wrote_a_setting_writes_none() {
    let vault = UnreadVault::new();
    let before = vault.settings_and_registration();
    let folder = vault.folder_of_the_registration();
    let folder = folder.to_str().unwrap();

    for (word, words) in [
        ("use", &["use", "/tmp/other.vault"][..]),
        ("connect-chrome", &["connect-chrome", "--dir", folder]),
        ("connect-chrome", &["--dir", folder, "connect-chrome"]),
        ("disconnect-chrome", &["disconnect-chrome", "--dir", folder]),
        ("update-source", &["update-source", "github:example/vault"]),
    ] {
        assert_eq!(vault.said(words), refusal(64, line_of(word)), "{words:?}");
    }
    assert_eq!(vault.settings_and_registration(), before);
}

#[test]
fn a_recovery_by_the_old_word_asks_nothing() {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let before = world.bytes();
    fs::write(world.folder.join("key.txt"), &made.recovery_key).unwrap();

    let mut terminal = world.runs(&["recover", "--key-file", "key.txt"]);

    terminal.ends_with(64);
    assert_eq!(
        terminal.screen(),
        format!("vault: {}\r\n", line_of("recover"))
    );
    assert!(before == world.bytes());
}
