#![cfg(test)]

use crate::computer::Computer;
use crate::host_process::HostProcess;
use crate::servers::{Answer, Server};
use crate::support::{fields_in, refusal, said_by, Said, World, PROGRAM};
use std::fs;
use std::process::Command;

const HOW_TO_APPLY: &str = "사용법: vault update --apply <파일> <latest.json>  (vault update install 이 관리자 권한으로 실행합니다)";

const FIRST_WORDS_OF_THE_HELP: [&str; 8] = [
    "file", "login", "master", "chrome", "otp", "key", "version", "update",
];

const ACTS_OF_THE_CODES: [&str; 3] = ["enroll", "open", "forget"];
pub const ACTS_ON_THE_KEYS: [&str; 9] = [
    "add", "list", "remove", "run", "stand", "record", "state", "lock", "enroll",
];
const ACTS_ON_THE_KEYS_OF_THE_VAULT: [&str; 3] = ["add", "list", "remove"];
const ACTS_OF_THE_GROUPS: [(&str, &[&str]); 7] = [
    ("file", &["init", "where", "use"]),
    ("login", &["add", "list", "remove"]),
    ("master", &["change", "recover", "recovery-key"]),
    ("chrome", &["connect", "disconnect"]),
    ("otp", &ACTS_OF_THE_CODES),
    ("key", &ACTS_ON_THE_KEYS),
    ("update", &["check", "install", "source"]),
];
const PARTS_OF_NO_SYSTEM: [&[&str]; 3] = [
    &["part"],
    &["part", "run", "records", "ADDRESS", "TOKEN", "--", "true"],
    &["part", "Agent"],
];
const PARTS_OF_MACOS: [&[&str]; 5] = [
    &["part", "presence"],
    &["part", "presence", "make"],
    &["part", "code", "forget"],
    &["part", "install"],
    &["part", "update"],
];
const PARTS_OF_MACOS_AND_LINUX: [&[&str]; 5] = [
    &["part", "agent"],
    &["part", "asking-device", "status"],
    &["part", "login", "ask"],
    &["part", "lock"],
    &["part", "hold"],
];
pub const WAYS_TO_THE_HELP_OF_THE_CODES: [&[&str]; 9] = [
    &["otp"],
    &["--help", "otp"],
    &["otp", "--help"],
    &["otp", "-h"],
    &["otp", "--help", "enroll"],
    &["otp", "enroll", "--help"],
    &["otp", "open", "-h"],
    &["otp", "forget", "now", "--help"],
    &["otp", "show", "--help"],
];
pub const WAYS_TO_THE_HELP_OF_THE_KEYS: [&[&str]; 7] = [
    &["key"],
    &["--help", "key"],
    &["-h", "key", "run", "records"],
    &["key", "--help"],
    &["key", "-h"],
    &["key", "run", "--help"],
    &["key", "lock", "-h"],
];
const COMMAND_OF_VAULT_KEY: &str = include_str!("../../../vault-key/src/command.rs");
const START_OF_THE_FORMS: &str = "pub const FORMS_OF_VAULT_KEY: &str = \"\\";
const LINES_BEFORE_THE_FORMS: usize = 3;
const OPTION_OF_THE_VAULT: &str = "--vault";

pub fn parts_that_the_system_does_not_have() -> Vec<&'static [&'static str]> {
    let mut lines = PARTS_OF_NO_SYSTEM.to_vec();
    if !cfg!(target_os = "macos") {
        lines.extend(PARTS_OF_MACOS);
    }
    if cfg!(windows) {
        lines.extend(PARTS_OF_MACOS_AND_LINUX);
    }
    lines
}

fn words_after(start: &str, text: &str) -> Vec<String> {
    let mut words: Vec<String> = text
        .lines()
        .filter_map(|line| line.strip_prefix(start)?.split(' ').next())
        .map(str::to_owned)
        .collect();
    words.dedup();
    words
}

pub fn assert_holds_the_forms_of(group: &str, text: &str) {
    let (_group, acts) = ACTS_OF_THE_GROUPS
        .into_iter()
        .find(|(name, _acts)| *name == group)
        .unwrap();
    assert_eq!(
        words_after(&format!("  vault {group} "), text),
        acts,
        "{text}"
    );
}

fn is_of_the_vault(form: &str) -> bool {
    form.split(' ').any(|word| word == OPTION_OF_THE_VAULT)
}

pub fn assert_holds_the_forms_of_the_keys(text: &str) {
    assert_holds_the_forms_of("key", text);
    let on_the_vault: Vec<&str> = text.lines().filter(|line| is_of_the_vault(line)).collect();
    assert_eq!(
        words_after("  vault key ", &on_the_vault.join("\n")),
        ACTS_ON_THE_KEYS_OF_THE_VAULT,
        "{text}"
    );
}

fn without_the_forms_of_the_vault(text: &str) -> Vec<&str> {
    let mut is_left_out = false;
    text.lines()
        .filter(|line| {
            if line.starts_with("  vault ") {
                is_left_out = is_of_the_vault(line);
            }
            !is_left_out
        })
        .collect()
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
        &["help", "version"],
        &["help", "show"],
        &["help", "show", "key"],
        &["show", "--help"],
        &["show", "-h"],
    ] {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_eq!(
            words_after("  vault ", &said.output),
            FIRST_WORDS_OF_THE_HELP,
            "{line:?}"
        );
        for (group, _acts) in ACTS_OF_THE_GROUPS {
            assert_holds_the_forms_of(group, &said.output);
        }
        assert_holds_the_forms_of_the_keys(&said.output);
    }
}

#[test]
fn the_word_help_on_either_side_of_a_group_prints_what_the_option_prints() {
    let world = World::new();
    for (group, _acts) in ACTS_OF_THE_GROUPS {
        let by_the_option = said_by(&mut world.command(&[group, "--help"]));

        assert_eq!(by_the_option.status, 0, "{group}");
        for line in [
            &["help", group][..],
            &["help", group, "run"],
            &[group, "help"],
            &[group, "help", "run"],
        ] {
            assert_eq!(said_by(&mut world.command(line)), by_the_option, "{line:?}");
        }
    }
}

#[test]
fn the_whole_help_ends_with_the_way_to_the_help_of_a_group_and_that_of_a_group_does_not_hold_it() {
    const WAY: &str = "한 묶음의 명령만 보려면 vault help key 처럼 묶음의 이름을 적습니다.";
    let world = World::new();

    assert_eq!(help().lines().last(), Some(WAY));
    for (group, _acts) in ACTS_OF_THE_GROUPS {
        let of_the_group = said_by(&mut world.command(&["help", group])).output;
        assert!(!of_the_group.contains(WAY), "{group}");
    }
}

#[test]
fn an_option_that_is_refused_is_told_before_the_help_that_the_word_asks_for() {
    let world = World::new();
    for (line, sentence) in [
        (&["help", "key", "--bogus"], "알 수 없는 옵션: --bogus"),
        (&["login", "help", "--bogus"], "알 수 없는 옵션: --bogus"),
        (
            &["update", "help", "--check"],
            "vault update --check 는 vault update check 로 바뀌었습니다",
        ),
    ] {
        assert_eq!(said_by(&mut world.command(line)), refusal(64, sentence));
    }
    assert_eq!(
        said_by(&mut world.command(&["key", "help", "--key", "bearer"])),
        refusal(64, "--key 는 --scheme 으로 바뀌었습니다")
    );
}

#[test]
fn a_part_that_the_system_does_not_have_is_a_command_that_vault_does_not_know() {
    let world = World::new();
    for line in parts_that_the_system_does_not_have() {
        assert_eq!(
            said_by(&mut world.command(line)),
            refusal(64, "알 수 없는 명령 \"part\". vault help 를 보세요."),
            "{line:?}"
        );
    }
}

#[test]
fn each_way_to_the_help_of_the_keys_prints_the_text_that_vault_key_shows_and_the_forms_of_the_vault(
) {
    let (_, after) = COMMAND_OF_VAULT_KEY.split_once(START_OF_THE_FORMS).unwrap();
    let (shown, _) = after.split_once("\";").unwrap();
    let shown: Vec<&str> = shown.lines().skip(LINES_BEFORE_THE_FORMS).collect();
    assert_holds_the_forms_of("key", &shown.join("\n"));
    let world = World::new();
    for line in WAYS_TO_THE_HELP_OF_THE_KEYS {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_holds_the_forms_of_the_keys(&said.output);
        assert_eq!(
            without_the_forms_of_the_vault(&said.output),
            shown,
            "{line:?}"
        );
    }
}

#[test]
fn each_way_to_the_help_of_the_codes_prints_their_lines_alone() {
    let world = World::new();
    for line in WAYS_TO_THE_HELP_OF_THE_CODES {
        let said = said_by(&mut world.command(line));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line:?}");
        assert_holds_the_forms_of("otp", &said.output);
        assert_eq!(said.output.lines().count(), 3, "{line:?}");
    }
}

#[test]
fn the_option_of_the_vault_after_an_act_of_the_codes_is_answered_with_their_forms() {
    let world = World::new();

    assert_eq!(
        said_by(&mut world.command(&["otp", "enroll", "--vault"])),
        refusal(
            64,
            "사용법:\n  vault otp enroll\n  vault otp open <6자리 코드>\n  vault otp forget"
        )
    );
}

fn text_at(command: &str, help: &str) -> String {
    let lines: Vec<&str> = help.lines().collect();
    let (words, is_wanted_on_the_vault) = command
        .strip_suffix(" --vault")
        .map_or((command, false), |words| (words, true));
    lines
        .iter()
        .enumerate()
        .filter(|(_, line)| {
            line.strip_prefix("  vault ")
                .and_then(|form| form.strip_prefix(words))
                .is_some_and(|rest| rest.starts_with(' '))
                && is_of_the_vault(line) == is_wanted_on_the_vault
        })
        .flat_map(|(start, first)| {
            lines[start + 1..]
                .iter()
                .take_while(|line| line.starts_with("     "))
                .chain([first])
        })
        .copied()
        .collect()
}

#[test]
fn both_helps_name_the_words_of_a_type_and_call_an_asked_key_important() {
    let world = World::new();
    for line in [&["help"][..], &["key", "--help"]] {
        let help = said_by(&mut world.command(line)).output;

        let at_the_add = text_at("key add --vault", &help);
        for words in [
            "service-management(서비스 관리)",
            "sending-and-malls(발송과 쇼핑몰)",
            "customer-data(고객 데이터)",
            "server-secrets(서버 비밀값)",
            "usage-fees(사용료)",
            "team-internal(팀 내부)",
            "none(없음)",
            "--asked 는 종류와 상관없이 중요한 키, --open 은 보통 키",
        ] {
            assert!(at_the_add.contains(words), "{line:?} {words}");
        }
        for command in ["key run", "key stand"] {
            assert!(
                text_at(command, &help).contains("중요한 키는"),
                "{line:?} {command}"
            );
        }
        assert!(!help.contains("쓸 때마다"), "{help}");
    }
}

#[test]
fn the_help_names_the_options_at_their_commands() {
    let help = help();
    for (command, options) in [
        ("login add", &["--url"][..]),
        (
            "key add --vault",
            &[
                "--scheme",
                "--url",
                "--environment",
                "--type",
                "--asked",
                "--open",
                "--maker",
            ],
        ),
        ("key remove --vault", &["--environment"]),
        ("master recover", &["--key-file"]),
        ("chrome connect", &["--dir"]),
        ("chrome disconnect", &["--dir"]),
        ("update install", &["--yes"]),
        ("update source", &["--token"]),
        (
            "key add",
            &[
                "--scheme",
                "--url",
                "--environment",
                "--until",
                "--access-key-id",
                "--only-here",
            ],
        ),
        ("key remove", &["--environment"]),
        ("key run", &["--environment", "--then"]),
        ("key stand", &["--environment", "--then"]),
        ("key record", &["--last"]),
    ] {
        for option in options {
            assert!(
                text_at(command, &help).contains(option),
                "{command} {option}"
            );
        }
    }
}

#[test]
fn the_help_says_where_an_added_key_goes() {
    let world = World::new();
    for line in [
        &[][..],
        &["help"],
        &["show", "--help"],
        &["show", "-h"],
        &["key", "--help"],
    ] {
        let help = said_by(&mut world.command(line)).output;

        let of_an_add = text_at("key add", &help);
        for sentence in [
            "명령이 계정에 연결되어 있으면 금고로도 보냅니다.",
            "--only-here 를 적은 키, --until 을 적은 키, 방식이 variable 인 키는 이 Mac 에만 둡니다.",
        ] {
            assert!(of_an_add.contains(sentence), "{line:?}: {of_an_add}");
        }
        assert_eq!(
            help.matches("--only-here").count(),
            of_an_add.matches("--only-here").count(),
            "{line:?}"
        );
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
            &["login", "add", "Mail", "--password", "old"],
            "알 수 없는 옵션: --password",
        ),
        (&["login", "--bogus", "--help"], "알 수 없는 옵션: --bogus"),
    ] {
        assert_eq!(said_by(&mut world.command(line)), refusal(64, sentence));
    }
}

#[test]
fn an_option_for_the_version_is_known_as_the_first_word_alone_and_hides_no_unknown_option() {
    let world = World::new();
    for line in [
        &["login", "--version"][..],
        &["login", "list", "-V"],
        &["--help", "--version"],
        &["--version", "--bogus"],
        &["-v"],
    ] {
        let last = line.last().unwrap();
        assert_eq!(
            said_by(&mut world.command(line)),
            refusal(64, &format!("알 수 없는 옵션: {last}"))
        );
    }
}

#[test]
fn an_option_without_its_value_is_named() {
    let world = World::new();
    for (command, option) in [
        (&["login", "add"][..], "--url"),
        (&["key", "add", "--vault"], "--scheme"),
        (&["key", "remove", "--vault"], "--environment"),
        (&["key", "add", "--vault"], "--type"),
        (&["chrome", "connect"], "--dir"),
        (&["master", "recover"], "--key-file"),
    ] {
        let said = said_by(world.command(command).arg(option));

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
        (["chrome", "connect", "--dir=hosts"], "--dir=hosts"),
        (
            ["master", "recover", "--key-file=key.txt"],
            "--key-file=key.txt",
        ),
    ] {
        assert_eq!(
            said_by(&mut world.command(&line)),
            refusal(64, &format!("알 수 없는 옵션: {option}"))
        );
    }
    assert!(!world.folder.join("hosts").exists());
}

#[test]
fn an_update_a_source_and_the_place_of_the_file_take_no_other_count_of_words() {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    for (line, sentence) in [
        (
            &["update", "check", "extra"][..],
            "사용법: vault update check",
        ),
        (
            &["update", "install", "extra"],
            "사용법: vault update install [--yes]",
        ),
        (
            &["file", "use", "a.vault", "b.vault"],
            "사용법: vault file use <금고 파일 경로>",
        ),
        (
            &["update", "source", "github:example/vault", "extra"],
            "사용법: vault update source [github:소유자/저장소 | https://…/ | default] [--token]",
        ),
        (&["update", "--apply", "a"], HOW_TO_APPLY),
        (&["update", "--apply", "a", "b", "c"], HOW_TO_APPLY),
    ] {
        assert_eq!(computer.said(line), refusal(64, sentence));
    }
    assert!(!computer.world.configuration_file().exists());
    assert_eq!(server.paths(), [""; 0]);
}

#[test]
fn a_word_and_an_option_that_a_command_without_a_terminal_does_not_use_count_for_nothing() {
    let world = World::new();
    for command in [&["file", "where"][..], &["version"]] {
        let said = said_by(world.command(command).args(["extra", "--url", "x"]));
        assert_eq!(said, said_by(&mut world.command(command)));
        assert_eq!(said.status, 0);
    }
}

#[test]
fn an_act_of_another_group_is_no_act() {
    let world = World::new();
    for (group, act) in [
        ("file", "change"),
        ("login", "init"),
        ("master", "init"),
        ("chrome", "check"),
    ] {
        let help = said_by(&mut world.command(&[group])).output;

        assert_eq!(
            said_by(&mut world.command(&[group, act])),
            Said {
                status: 64,
                output: String::new(),
                error: format!("vault: 알 수 없는 명령 \"{group} {act}\".\n{help}"),
            }
        );
        assert_holds_the_forms_of(group, &help);
    }
    assert!(!world.vault_file().exists());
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
            "업데이트 출처: https://updates.example.com/ (기본값)\n토큰: 없음 (출처가 막혀 있으면 vault update source --token)\n",
        ),
        (
            PROGRAM,
            "dev\n",
            "업데이트 출처: 없음\n토큰: 없음 (출처가 막혀 있으면 vault update source --token)\n",
        ),
    ] {
        for (command, output) in [
            (&["version"][..], version),
            (&["--version"], version),
            (&["-V"], version),
            (&["--version", "extra"], version),
            (&["-V", "--url", "x"], version),
            (&["update", "source"], source),
        ] {
            let mut program = Command::new(program);
            world.surround(&mut program);
            assert_eq!(
                said_by(program.args(command).env_remove("VAULT_UPDATE_TOKEN")),
                Said {
                    status: 0,
                    output: output.to_owned(),
                    error: String::new(),
                }
            );
        }
    }
}
