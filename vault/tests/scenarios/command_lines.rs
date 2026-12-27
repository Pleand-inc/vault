#![cfg(test)]

use crate::host_process::HostProcess;
use crate::support::{fields_in, refusal, said_by, Said, World, PROGRAM};
use std::fs;
use std::process::Command;

const HOW_TO_APPLY: &str = "사용법: vault update --apply <파일> <latest.json>  (vault update 가 관리자 권한으로 실행합니다)";

const COMMANDS_OF_THE_HELP: [&str; 14] = [
    "init",
    "add",
    "list",
    "rm",
    "passwd",
    "recover",
    "recovery-key",
    "where",
    "use",
    "connect-chrome",
    "disconnect-chrome",
    "version",
    "update",
    "update-source",
];

const ACTS_OF_THE_CODES: [&str; 3] = ["enroll", "open", "forget"];
pub const ACTS_ON_THE_KEYS: [&str; 9] = [
    "add", "list", "remove", "run", "stand", "record", "state", "lock", "enroll",
];
const COMMAND_OF_VAULT_KEY: &str = include_str!("../../../vault-key/src/command.rs");
const START_OF_THE_FORMS: &str = "pub const FORMS_OF_VAULT_KEY: &str = \"\\";
const LINES_BEFORE_THE_FORMS: usize = 3;

fn command_of(line: &str) -> Option<&str> {
    line.strip_prefix("  vault ")?.split(' ').next()
}

fn acts_of_the_codes_in(help: &str) -> Vec<&str> {
    help.lines()
        .filter_map(|line| line.strip_prefix("  vault otp ")?.split(' ').next())
        .collect()
}

pub fn assert_holds_the_forms_of_the_keys(text: &str) {
    let mut acts: Vec<&str> = text
        .lines()
        .filter_map(|line| line.strip_prefix("  vault key ")?.split(' ').next())
        .collect();
    acts.dedup();
    assert_eq!(acts, ACTS_ON_THE_KEYS, "{text}");
}

fn help() -> String {
    let world = World::new();
    said_by(&mut world.command(&["help"])).output
}

#[test]
fn each_way_to_the_help_prints_a_line_for_each_command() {
    let world = World::new();
    for line in [
        &[][..],
        &["help"],
        &["add", "--help"],
        &["list", "-h"],
        &["show", "--help"],
    ] {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        for command in COMMANDS_OF_THE_HELP {
            assert!(
                said.output
                    .lines()
                    .any(|line| command_of(line) == Some(command)),
                "{line:?}: {command}"
            );
        }
        assert_eq!(acts_of_the_codes_in(&said.output), ACTS_OF_THE_CODES);
        assert_holds_the_forms_of_the_keys(&said.output);
    }
}

#[test]
fn each_way_to_the_help_of_the_keys_prints_the_text_that_vault_key_shows_and_no_other_line() {
    let (_, after) = COMMAND_OF_VAULT_KEY.split_once(START_OF_THE_FORMS).unwrap();
    let (shown, _) = after.split_once("\";").unwrap();
    let shown: Vec<&str> = shown.lines().skip(LINES_BEFORE_THE_FORMS).collect();
    assert_holds_the_forms_of_the_keys(&shown.join("\n"));
    let world = World::new();
    for line in [
        &["key"][..],
        &["--help", "key"],
        &["key", "--help"],
        &["key", "-h"],
        &["key", "run", "--help"],
        &["key", "lock", "-h"],
    ] {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_eq!(said.output.lines().collect::<Vec<_>>(), shown, "{line:?}");
    }
}

#[test]
fn each_way_to_the_help_of_the_codes_prints_their_lines_alone() {
    let world = World::new();
    for line in [
        &["otp"][..],
        &["--help", "otp"],
        &["otp", "--help"],
        &["otp", "-h"],
        &["otp", "enroll", "--help"],
        &["otp", "open", "-h"],
        &["otp", "forget", "now", "--help"],
        &["otp", "show", "--help"],
    ] {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_eq!(
            acts_of_the_codes_in(&said.output),
            ACTS_OF_THE_CODES,
            "{line:?}"
        );
        assert_eq!(said.output.lines().count(), 3, "{line:?}");
    }
}

#[test]
fn the_help_names_the_options_at_their_commands() {
    let help = help();
    let lines: Vec<&str> = help.lines().collect();
    let text_at = |command: &str| {
        lines
            .iter()
            .enumerate()
            .filter(|(_, line)| {
                line.strip_prefix("  vault ")
                    .and_then(|form| form.strip_prefix(command))
                    .is_some_and(|rest| rest.starts_with(' '))
            })
            .flat_map(|(start, first)| {
                lines[start + 1..]
                    .iter()
                    .take_while(|line| line.starts_with("     "))
                    .chain([first])
            })
            .copied()
            .collect::<String>()
    };
    for (command, options) in [
        (
            "add",
            &[
                "--url",
                "--key",
                "--environment",
                "--asked",
                "--open",
                "--maker",
            ][..],
        ),
        ("rm", &["--environment"]),
        ("recover", &["--key-file"]),
        ("connect-chrome", &["--dir"]),
        ("update", &["--check", "--yes"]),
        ("update-source", &["--token"]),
        (
            "key add",
            &[
                "--scheme",
                "--url",
                "--environment",
                "--until",
                "--access-key-id",
            ],
        ),
        ("key remove", &["--environment"]),
        ("key run", &["--environment", "--then"]),
        ("key stand", &["--environment", "--then"]),
        ("key record", &["--last"]),
    ] {
        for option in options {
            assert!(text_at(command).contains(option), "{command} {option}");
        }
    }
}

#[test]
fn a_command_and_an_option_that_are_not_known_are_named() {
    let world = World::new();
    for (line, sentence) in [
        (
            &["show", "Mail"][..],
            "알 수 없는 명령 \"show\". vault help 를 보세요.",
        ),
        (
            &["add", "Mail", "--password", "old"],
            "알 수 없는 옵션: --password",
        ),
    ] {
        assert_eq!(said_by(&mut world.command(line)), refusal(64, sentence));
    }
}

#[test]
fn an_option_without_its_value_is_named() {
    let world = World::new();
    for (command, option) in [
        ("add", "--url"),
        ("add", "--key"),
        ("rm", "--environment"),
        ("connect-chrome", "--dir"),
        ("recover", "--key-file"),
    ] {
        let said = said_by(&mut world.command(&[command, option]));

        assert_eq!(said.status, 64, "{option}");
        assert!(
            said.error.starts_with(&format!("vault: {option} ")),
            "{}",
            said.error
        );
        assert!(said.error.contains("필요합니다"), "{}", said.error);
    }
}

#[test]
fn a_folder_and_a_file_are_not_taken_in_the_second_form() {
    let world = World::new();
    for (line, option) in [
        (["connect-chrome", "--dir=hosts"], "--dir=hosts"),
        (["recover", "--key-file=key.txt"], "--key-file=key.txt"),
    ] {
        assert_eq!(
            said_by(&mut world.command(&line)),
            refusal(64, &format!("알 수 없는 옵션: {option}"))
        );
    }
    assert!(!world.folder.join("hosts").exists());
}

#[test]
fn an_update_and_a_source_take_no_other_count_of_words() {
    let world = World::new();
    for (line, sentence) in [
        (
            &["update", "extra"][..],
            "사용법: vault update [--check] [--yes]",
        ),
        (
            &["update-source", "a", "b"],
            "사용법: vault update-source [github:소유자/저장소 | https://…/ | default] [--token]",
        ),
        (&["update", "--apply", "a"], HOW_TO_APPLY),
        (&["update", "--apply", "a", "b", "c"], HOW_TO_APPLY),
    ] {
        assert_eq!(said_by(&mut world.command(line)), refusal(64, sentence));
    }
}

#[test]
fn a_word_and_an_option_that_a_command_without_a_terminal_does_not_use_count_for_nothing() {
    let world = World::new();
    let commands: &[&str] = if cfg!(windows) {
        &["where", "version"]
    } else {
        &["where", "version", "connect-chrome", "disconnect-chrome"]
    };
    for command in commands {
        let said = said_by(&mut world.command(&[command, "extra", "--url", "x"]));
        assert_eq!(said, said_by(&mut world.command(&[command])));
        assert_eq!(said.status, 0);
    }
}

#[test]
fn a_build_holds_the_version_and_the_source_that_it_was_given_and_no_token() {
    const TOKEN: &str = "build:1";
    let world = World::new();
    let target = world.folder.join("target");
    let built = Command::new(env!("CARGO"))
        .args(["build", "--locked", "--quiet", "--package", "vault"])
        .arg("--manifest-path")
        .arg(concat!(env!("CARGO_MANIFEST_DIR"), "/Cargo.toml"))
        .arg("--target-dir")
        .arg(&target)
        .env("VAULT_BUILD_VERSION", "1.1.7")
        .env("VAULT_UPDATE_SOURCE", "https://updates.example.com/")
        .env("VAULT_UPDATE_ACCESS_TOKEN", TOKEN)
        .status()
        .unwrap();
    assert!(built.success());
    let program = target
        .join("debug")
        .join(format!("vault{}", std::env::consts::EXE_SUFFIX));
    let holds_the_token = fs::read(&program)
        .unwrap()
        .windows(TOKEN.len())
        .any(|bytes| bytes == TOKEN.as_bytes());
    assert!(!holds_the_token);
    let mut host = HostProcess::of_the_program(program.to_str().unwrap(), &world);
    assert_eq!(
        host.ask(r#"{"type":"ping"}"#),
        fields_in(r#"{"ok":true,"version":"1","build":"1.1.7"}"#)
    );
    drop(host);

    for (program, version, source) in [
        (
            program.to_str().unwrap(),
            "1.1.7\n",
            "업데이트 출처: https://updates.example.com/ (기본값)\n토큰: 없음 (출처가 막혀 있으면 vault update-source --token)\n",
        ),
        (
            PROGRAM,
            "dev\n",
            "업데이트 출처: 없음\n토큰: 없음 (출처가 막혀 있으면 vault update-source --token)\n",
        ),
    ] {
        for (command, output) in [("version", version), ("update-source", source)] {
            let mut program = Command::new(program);
            world.surround(&mut program);
            assert_eq!(
                said_by(program.arg(command).env_remove("VAULT_UPDATE_TOKEN")),
                Said {
                    status: 0,
                    output: output.to_owned(),
                    error: String::new(),
                }
            );
        }
    }
}
