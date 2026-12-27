#![cfg(test)]

use crate::mac_with_added_keys::{program_on_a_mac, program_on_the_mac_of, text_of, ProgramOnAMac};
use crate::starting_to_stand::{has_ended_within, has_no_listener, home_with_a_standing};
use crate::support::{
    command_of_the_program_at, copy_of_vault_key_in, holding_by_the_program_at,
    program_whose_presence_marks_a_file, script_at_a_terminal, Holding, Home,
};
use std::ffi::OsStr;
use std::fs;
use std::io::{self, Read, Seek, Write};
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::Duration;

const LINE_OF_IN: &str = "--in 은 --environment 로 바뀌었습니다\n";
const LINE_OF_KEY: &str = "--key 는 --scheme 으로 바뀌었습니다\n";
const TIME_TO_END: Duration = Duration::from_secs(10);
const RECORDS_OF_PRODUCTION: [&str; 7] = [
    "records",
    "--scheme",
    "bearer",
    "--url",
    "https://example.com",
    "--environment",
    "production",
];

fn command_of_the_old_words(mac: &ProgramOnAMac, words: &[&str]) -> Command {
    command_of_the_program_at(&mac.program, &mac.home, words)
}

fn line_of_the_old_word(old: &str, act: &str) -> String {
    format!("vault-key {old} 는 vault key {act} 로 바뀌었습니다\n")
}

fn assert_ends_with_2_and_writes(line: &str, mut command: Command) {
    let child = command
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut started = Holding { child };
    assert!(has_ended_within(&mut started, TIME_TO_END), "{line}");
    let mut output = String::new();
    let mut errors = String::new();
    let child = &mut started.child;
    child
        .stdout
        .take()
        .unwrap()
        .read_to_string(&mut output)
        .unwrap();
    child
        .stderr
        .take()
        .unwrap()
        .read_to_string(&mut errors)
        .unwrap();

    assert_eq!(errors, line);
    assert_eq!(output, "", "{line}");
    assert_eq!(child.wait().unwrap().code(), Some(2), "{line}");
}

struct MacWithAKeyAndAPort {
    mac: ProgramOnAMac,
    port: u16,
}

impl MacWithAKeyAndAPort {
    fn new() -> Self {
        let (home, port) = home_with_a_standing();
        let mac = program_on_the_mac_of(home);
        let added = mac.add(&RECORDS_OF_PRODUCTION, "the-value");
        assert!(added.status.success(), "{}", text_of(&added.stderr));
        Self { mac, port }
    }

    fn assert_that_an_act_ends_with(&self, line: &str, words: &[&str]) {
        let made = self.mac.home.folder.join("made");
        let mut value = self.mac.input_of("another-value");
        let mut command = self.mac.command(words);
        command.stdin(value.try_clone().unwrap());
        if words.first() == Some(&"run") {
            command.args(["--", "touch"]).arg(&made);
        }

        assert_ends_with_2_and_writes(line, command);

        assert_eq!(value.stream_position().unwrap(), 0, "{words:?}");
        assert!(!made.exists(), "{words:?}");
        assert!(has_no_listener(self.port), "{words:?}");
        assert_eq!(self.mac.labels_in_the_file(), ["records (production)"]);
    }
}

#[test]
fn each_old_word_ends_with_the_line_of_its_act_whatever_words_follow() {
    let mac = program_on_a_mac();

    for word in ["add", "remove", "run", "stand", "record", "state", "lock"] {
        let line = line_of_the_old_word(word, word);
        assert_ends_with_2_and_writes(&line, command_of_the_old_words(&mac, &[word]));
        assert_ends_with_2_and_writes(&line, command_of_the_old_words(&mac, &[word, "--help"]));
        let mut with_a_word_that_is_no_utf_8 = command_of_the_old_words(&mac, &[word]);
        with_a_word_that_is_no_utf_8.arg(OsStr::from_bytes(b"\xff"));
        assert_ends_with_2_and_writes(&line, with_a_word_that_is_no_utf_8);
    }
    assert_ends_with_2_and_writes(
        &line_of_the_old_word("run", "run"),
        command_of_the_old_words(
            &mac,
            &[
                "run",
                "records",
                "--in",
                "production",
                "ADDRESS",
                "TOKEN",
                "--",
                "true",
            ],
        ),
    );
}

#[test]
fn the_old_word_of_the_list_names_the_list_and_prints_no_key() {
    let on_a_mac = MacWithAKeyAndAPort::new();
    let line = line_of_the_old_word("added", "list");

    for words in [&["added"][..], &["added", "x"]] {
        assert_ends_with_2_and_writes(&line, command_of_the_old_words(&on_a_mac.mac, words));
    }
}

#[test]
fn a_run_by_the_old_word_asks_nobody_starts_nothing_and_leaves_no_line_in_the_record() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);
    let made = home.folder.join("made");
    let mut run = command_of_the_program_at(
        &marking.program,
        &home,
        &["run", "records", "ADDRESS", "TOKEN", "--", "touch"],
    );
    run.arg(&made);

    assert_ends_with_2_and_writes(&line_of_the_old_word("run", "run"), run);

    assert!(!marking.asked.exists());
    assert!(!made.exists());
    assert!(!home.record_file().exists());
    assert!(!home.socket().exists());
}

#[test]
fn an_add_by_the_old_word_ends_while_the_pipe_of_its_value_is_open_and_adds_nothing() {
    let mac = program_on_a_mac();
    let (value, mut kept_open) = io::pipe().unwrap();
    kept_open.write_all(b"the-value\n").unwrap();
    let mut add = command_of_the_old_words(
        &mac,
        &[
            "add",
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://example.com",
        ],
    );
    add.stdin(value);

    assert_ends_with_2_and_writes(&line_of_the_old_word("add", "add"), add);

    drop(kept_open);
    let list = mac.output(&["list"]);
    assert_eq!(list.status.code(), Some(0));
    assert!(!text_of(&list.stdout).contains("records"));
    assert_eq!(mac.text_of_the_record(), "");
    assert_eq!(mac.acts_of_the_helper(), Vec::<String>::new());
}

#[test]
fn a_removal_a_lock_and_a_standing_address_by_the_old_word_change_nothing() {
    let MacWithAKeyAndAPort { mac, port } = MacWithAKeyAndAPort::new();
    let added = mac.add(&["records", "--scheme", "variable"], "the-value");
    let (_holding, _line) = holding_by_the_program_at(&mac.program, &mac.home);

    for words in [&["remove", "records"][..], &["lock"], &["stand", "records"]] {
        assert_ends_with_2_and_writes(
            &line_of_the_old_word(words[0], words[0]),
            command_of_the_old_words(&mac, words),
        );
    }

    assert_eq!(added.status.code(), Some(0));
    assert_eq!(
        mac.labels_in_the_file(),
        ["records", "records (production)"]
    );
    assert_eq!(mac.output(&["state"]).status.code(), Some(0));
    assert!(has_no_listener(port));
}

fn assert_ends_at_a_terminal_before_a_line_is_typed(home: &Home, program: &Path, words: &str) {
    let in_the_home = |name: &str| home.folder.join(name);
    let script = format!(
        "'{}' {words} > '{}' 2> '{}'\necho $? > '{}'",
        program.display(),
        in_the_home("output").display(),
        in_the_home("error").display(),
        in_the_home("status").display()
    );
    let (never_written, kept_open) = io::pipe().unwrap();
    let mut child = script_at_a_terminal(home, &script)
        .stdin(never_written)
        .spawn()
        .unwrap();
    let mut terminal = child.stdout.take().unwrap();

    let mut started = Holding { child };
    assert!(has_ended_within(&mut started, TIME_TO_END), "{words}");
    drop(kept_open);

    let mut shown = String::new();
    terminal.read_to_string(&mut shown).unwrap();
    assert_eq!(shown, "", "{words}");
    let text_of = |name| fs::read_to_string(in_the_home(name)).unwrap();
    assert_eq!(text_of("status"), "2\n", "{words}");
    assert_eq!(text_of("output"), "", "{words}");
    assert_eq!(
        text_of("error"),
        line_of_the_old_word("enroll", "enroll"),
        "{words}"
    );
}

#[test]
fn the_old_word_of_the_enrollment_ends_at_a_terminal_without_a_prompt_and_enrolls_nothing() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let presence_file = home.world.places().presence_file;
    let before = fs::read(&presence_file).unwrap();
    let marking = program_whose_presence_marks_a_file(&home);

    for words in ["enroll", "enroll x", "enroll --help"] {
        assert_ends_at_a_terminal_before_a_line_is_typed(&home, &marking.program, words);
    }

    assert!(!marking.asked.exists());
    assert_eq!(fs::read(&presence_file).unwrap(), before);
}

#[test]
fn the_old_word_of_the_enrollment_says_nothing_of_a_vault_file_that_is_missing() {
    let home = Home::with_a_vault();
    fs::remove_file(home.world.places().vault_file).unwrap();
    let program = copy_of_vault_key_in(&home.folder);

    assert_ends_at_a_terminal_before_a_line_is_typed(&home, &program, "enroll");
}

#[test]
fn the_old_option_of_the_environment_ends_each_act_that_takes_one_with_its_new_name() {
    let on_a_mac = MacWithAKeyAndAPort::new();
    let acts: [&[&str]; 5] = [
        &["run", "records", "--in", "production", "ADDRESS", "TOKEN"],
        &[
            "run",
            "records",
            "--then",
            "other",
            "--in",
            "production",
            "ADDRESS",
            "TOKEN",
        ],
        &["remove", "records", "--in", "production"],
        &["stand", "records", "--in", "production"],
        &[
            "add",
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://example.com",
            "--in",
            "production",
        ],
    ];

    for act in acts {
        on_a_mac.assert_that_an_act_ends_with(LINE_OF_IN, act);
    }
}

#[test]
fn the_old_option_of_the_scheme_ends_each_act_with_its_new_name() {
    let on_a_mac = MacWithAKeyAndAPort::new();
    let acts: [&[&str]; 4] = [
        &[
            "add",
            "records",
            "--key",
            "bearer",
            "--url",
            "https://example.com",
        ],
        &["remove", "records", "--key", "bearer"],
        &["run", "records", "--key", "bearer", "ADDRESS", "TOKEN"],
        &["stand", "records", "--key", "bearer"],
    ];

    for act in acts {
        on_a_mac.assert_that_an_act_ends_with(LINE_OF_KEY, act);
    }
}

#[test]
fn both_old_options_end_an_add_with_the_line_of_in_and_then_the_line_of_key() {
    let on_a_mac = MacWithAKeyAndAPort::new();

    on_a_mac.assert_that_an_act_ends_with(
        &format!("{LINE_OF_IN}{LINE_OF_KEY}"),
        &[
            "add",
            "records",
            "--key",
            "bearer",
            "--url",
            "https://example.com",
            "--in",
            "production",
        ],
    );
}

#[test]
fn an_old_option_with_its_value_in_one_word_ends_with_the_same_line() {
    let on_a_mac = MacWithAKeyAndAPort::new();

    on_a_mac.assert_that_an_act_ends_with(
        LINE_OF_IN,
        &["run", "records", "--in=production", "ADDRESS", "TOKEN"],
    );
    on_a_mac.assert_that_an_act_ends_with(
        LINE_OF_KEY,
        &[
            "add",
            "records",
            "--key=bearer",
            "--url",
            "https://example.com",
        ],
    );
}

#[test]
fn old_options_among_the_words_of_the_command_of_a_run_are_its_words() {
    let mac = program_on_a_mac();
    let added = mac.add(&["signer", "--scheme", "variable"], "the-value");

    let run = mac.output(&[
        "run",
        "signer",
        "VALUE",
        "--",
        "sh",
        "-c",
        r#"echo "$1" "$2""#,
        "sh",
        "--in",
        "--key",
    ]);

    assert_eq!(added.status.code(), Some(0));
    assert_eq!(run.status.code(), Some(0), "{}", text_of(&run.stderr));
    assert_eq!(text_of(&run.stdout), "--in --key\n");
}
