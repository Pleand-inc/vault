#![cfg(test)]

use crate::command_lines::assert_holds_the_forms_of_the_keys;
use crate::computer_with_keys::{pipe_that_holds, ComputerWithKeys, RUN_OF_PRODUCTION};
use crate::support::{refusal, said_by, said_with, vault_with, Said};
use std::ffi::OsStr;
use std::fs::{self, Permissions};
use std::io::{BufRead, BufReader};
use std::net::TcpListener;
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::PermissionsExt;
use std::os::unix::process::{CommandExt, ExitStatusExt};
use std::path::Path;
use std::process::{Child, Command, Stdio};

const NO_TEXT: &[u8] = b"\xff";
const NO_UTF8: &str = "UTF-8 이 아닌 단어는 받지 않습니다.\n";
const STARTS_ITS_WORDS: &str = r#""$@"; status=$?; exit "$status""#;

fn without_the_prefix_of_the_other_commands(said: &Said) -> bool {
    !said.error.lines().any(|line| line.starts_with("vault: "))
}

fn make_a_pipe_into_which_nobody_writes(file: &Path) {
    let made = Command::new("mkfifo").arg(file).status().unwrap();
    assert!(made.success());
}

pub fn standing_address_of(computer: &ComputerWithKeys) -> (Child, u16) {
    let port = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let settings_file = computer.places().settings_file;
    fs::write(
        &settings_file,
        format!(
            r#"{{"standing":{{"port":{port},"token":"the-token-of-the-standing-address-of-a-test"}}}}"#
        ),
    )
    .unwrap();
    fs::set_permissions(settings_file, Permissions::from_mode(0o600)).unwrap();
    let mut standing = computer
        .command(&["stand", "records", "--environment", "production"])
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(standing.stdout.as_mut().unwrap())
        .read_line(&mut line)
        .unwrap();
    assert!(line.contains(&port.to_string()), "{line}");
    (standing, port)
}

#[test]
fn a_command_gets_each_word_as_it_was_given_and_the_words_of_other_commands_among_them() {
    let computer = ComputerWithKeys::with_a_key_of_the_vault();
    let words = [
        r#"echo "a b""#,
        "",
        "--help",
        "--bogus",
        "--key",
        "x",
        "--vault",
    ];
    let notes = r#"printf '%s\0' "$ADDRESS" "$TOKEN" "$@" > words"#;

    let said = computer.said(
        &[
            &RUN_OF_PRODUCTION[..],
            &["--", "sh", "-c", notes, "sh"],
            &words,
        ]
        .concat(),
    );

    assert_eq!(said.status, 0, "{}", said.error);
    let text = fs::read_to_string(computer.world.folder.join("words")).unwrap();
    let given: Vec<&str> = text.strip_suffix('\0').unwrap().split('\0').collect();
    assert!(given[0].starts_with("http://127.0.0.1:"), "{}", given[0]);
    assert_ne!(given[1], "");
    assert_eq!(given[2..], words);
}

#[test]
fn a_program_gets_the_status_of_an_act_and_of_the_command_of_a_run() {
    let computer = ComputerWithKeys::new();
    computer.add_a_value("records");

    let state = computer.said(&["state"]);
    let run = computer.said(&["run", "records", "VALUE", "--", "sh", "-c", "exit 7"]);

    assert_eq!((state.status, state.error.as_str()), (3, ""));
    assert_eq!(run.status, 7);
}

#[test]
fn a_signal_that_ends_an_act_ends_the_process_that_was_started() {
    let computer = ComputerWithKeys::with_open_keys();
    let (mut standing, _port) = standing_address_of(&computer);

    let told = Command::new("kill")
        .args(["-15", &standing.id().to_string()])
        .status()
        .unwrap();

    assert!(told.success());
    assert_eq!(standing.wait().unwrap().signal(), Some(15));
}

#[test]
fn a_command_has_the_folder_the_variables_the_terminal_the_streams_and_the_value() {
    let computer = ComputerWithKeys::new();
    let home = computer.world.home();
    let command = r#"echo "$(pwd -P) $MARK $VALUE"; echo shown >/dev/tty; echo warned >&2"#;
    let written = pipe_that_holds("the value of the pipe");
    let added = said_with(
        written,
        &mut computer.command(&["add", "records", "--scheme", "variable"]),
    );
    assert_eq!(added.status, 0, "{}", added.error);

    let shown = computer.shown_in_a_terminal(&format!(
        "cd '{}'\nMARK=1 '{}' key run records VALUE -- sh -c '{command}' >output.txt 2>error.txt",
        home.display(),
        computer.vault().display()
    ));

    let text_of = |name: &str| fs::read_to_string(home.join(name)).unwrap();
    assert!(shown.contains("shown"), "{shown}");
    assert_eq!(
        text_of("output.txt"),
        format!("{} 1 the value of the pipe\n", home.display())
    );
    assert!(
        text_of("error.txt").ends_with("warned\n"),
        "{}",
        text_of("error.txt")
    );
}

#[test]
fn the_record_names_the_program_that_started_vault() {
    let computer = ComputerWithKeys::new();
    let mut starter = computer.started(Path::new("/bin/sh"));
    starter
        .arg0("claude")
        .args(["-c", STARTS_ITS_WORDS, "sh"])
        .arg(computer.vault())
        .args(["key", "add", "records", "--scheme", "variable"]);

    let said = said_with(pipe_that_holds("the value"), &mut starter);

    assert_eq!(said.status, 0, "{}", said.error);
    let record = fs::read_to_string(computer.places().record_file).unwrap();
    assert!(record.contains(r#""program":"claude""#), "{record}");
}

#[test]
fn each_act_starts_no_other_program_and_the_keys_are_held_by_the_file_of_vault() {
    let computer = ComputerWithKeys::with_a_key_of_the_vault();
    computer.put_links_beside_other_programs();
    let said = |words: &[&str]| said_by(&mut computer.command_by_its_name(words));

    let added = said_with(
        pipe_that_holds("the value"),
        &mut computer.command_by_its_name(&["add", "drafts", "--scheme", "variable"]),
    );
    let acts_of_the_add = computer.acts_of_the_helper();
    let run_of_the_vault = said(&[&RUN_OF_PRODUCTION[..], &["--", "true"]].concat());
    let asker_of_the_presence = computer.askers_of_the_helper().pop();

    assert_eq!(added.status, 0, "{}", added.error);
    assert_eq!(acts_of_the_add, ["make-asking-keys", "open"]);
    assert_eq!(run_of_the_vault.status, 0, "{}", run_of_the_vault.error);
    assert_eq!(
        computer.acts_of_the_helper().pop().as_deref(),
        Some("agree")
    );
    assert_eq!(
        asker_of_the_presence.as_deref().map(str::trim_end),
        Some(format!("{} part agent", computer.vault().display()).as_str())
    );
    for (status, words) in [
        (0, &["list"][..]),
        (0, &["run", "drafts", "VALUE", "--", "true"]),
        (0, &["state"]),
        (0, &["record"]),
        (0, &["lock"]),
        (2, &["stand", "drafts"]),
        (0, &["remove", "drafts"]),
        (2, &["enroll", "x"]),
    ] {
        let said = said(words);

        assert_eq!(said.status, status, "{words:?}: {}", said.error);
    }
    assert!(!computer.has_started_another_program());
}

#[test]
fn a_misuse_of_an_act_is_answered_by_the_act_and_opens_no_file_of_the_vault() {
    let computer = ComputerWithKeys::new();
    computer.add_a_value("records");
    make_a_pipe_into_which_nobody_writes(&computer.world.vault_file());
    for words in [
        &[
            "run", "records", "--vault", "ADDRESS", "TOKEN", "--", "true",
        ][..],
        &["stand", "records", "--vault"],
        &["record", "--vault"],
        &["state", "--vault"],
        &["lock", "--vault"],
        &["enroll", "--vault"],
        &["lock", "x"],
        &["lock", "--bogus"],
        &["lock", "--key", "x"],
        &["add", "drafts", "--key", "bearer"],
        &["remove", "records", "--help"],
        &["remove", "records", "-h"],
    ] {
        let said = computer.said(words);

        assert_eq!((said.status, said.output.as_str()), (2, ""), "{words:?}");
        assert!(
            without_the_prefix_of_the_other_commands(&said),
            "{words:?}: {}",
            said.error
        );
        assert!(!said.error.contains("알 수 없는 옵션: --vault"));
    }
    let without_a_value = computer.said(&["add", "drafts", "--url"]);
    assert_eq!(without_a_value.status, 2);
    assert!(without_the_prefix_of_the_other_commands(&without_a_value));
    assert!(without_a_value.error.contains("--url"));
    assert!(computer.said(&["list"]).output.contains("records"));
}

#[test]
fn a_run_without_a_presence_file_names_the_file_of_vault_and_not_the_link() {
    let computer = ComputerWithKeys::new();
    computer.put_links_beside_other_programs();
    computer.world.write(&vault_with("[]").vault);

    let said = said_by(
        computer
            .started(&computer.link())
            .args(["key", "run", "records", "ADDRESS", "TOKEN", "--", "true"]),
    );

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    assert!(without_the_prefix_of_the_other_commands(&said));
    assert!(said.error.contains("vault key enroll"), "{}", said.error);
    let line = format!(
        "이 vault 의 경로는 {} 입니다. 그 경로로 실행하세요.",
        computer.vault().display()
    );
    assert!(said.error.contains(&line), "{}", said.error);
}

#[test]
fn a_word_of_the_help_that_is_the_first_prints_the_forms_and_does_nothing() {
    let computer = ComputerWithKeys::without_the_helper();
    for words in [
        &[][..],
        &["--help"],
        &["-h"],
        &["run", "--help"],
        &["run", "-h", "x"],
        &["lock", "-h"],
    ] {
        let said = computer.said(words);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{words:?}");
        assert_holds_the_forms_of_the_keys(&said.output);
    }
}

#[test]
fn a_word_that_is_no_act_is_answered_with_the_forms_with_and_without_the_helper() {
    for computer in [
        ComputerWithKeys::new(),
        ComputerWithKeys::without_the_helper(),
    ] {
        for words in [
            &["show"][..],
            &["added"],
            &["Run"],
            &[""],
            &["show", "records"],
            &["show", "--help"],
        ] {
            let said = computer.said(words);

            assert_eq!((said.status, said.output.as_str()), (64, ""), "{words:?}");
            assert_holds_the_forms_of_the_keys(&said.error);
        }
        assert!(!computer.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_word_that_is_no_utf8_is_refused_after_the_words_that_the_act_does_not_take() {
    let computer = ComputerWithKeys::new();
    let no_text = OsStr::from_bytes(NO_TEXT);
    let of = OsStr::new;
    let started = computer.world.folder.join("started");
    for words in [
        &[
            of("run"),
            of("records"),
            of("ADDRESS"),
            of("TOKEN"),
            of("--"),
            of("touch"),
            started.as_os_str(),
            no_text,
        ][..],
        &[
            of("run"),
            no_text,
            of("ADDRESS"),
            of("TOKEN"),
            of("--"),
            of("touch"),
            started.as_os_str(),
        ],
        &[of("stand"), no_text],
    ] {
        assert_eq!(
            said_by(&mut computer.command(words)),
            Said {
                status: 2,
                output: String::new(),
                error: NO_UTF8.to_owned(),
            },
            "{words:?}"
        );
    }
    assert!(!started.exists());

    let after_lock = said_by(&mut computer.command(&[of("lock"), no_text]));
    assert_eq!(after_lock.status, 2);
    assert!(after_lock.error.contains("lock"), "{}", after_lock.error);
    assert!(!after_lock.error.contains(NO_UTF8.trim_end()));

    let on_the_vault = said_by(&mut computer.command(&[of("list"), of("--vault"), no_text]));
    assert_eq!(
        on_the_vault,
        refusal(64, "글자로 읽을 수 없는 인자입니다: \u{fffd}")
    );
}
