#![cfg(test)]

use crate::commands::{
    command_of_a_run_that_touches, command_of_the_part, error_of, input_of, script_at_a_terminal,
    text_of, Started,
};
use crate::home::Home;
use crate::standing::write_the_settings;
use crate::starting_a_hold::{
    line_of, output_when_it_ended, KEY_OF_ANOTHER_VAULT, LINE_OF_OPEN_KEYS,
};
use std::fs;
use std::io::{Read, Seek};
use std::process::Stdio;

#[test]
fn the_key_of_the_vault_opens_the_keys_for_a_run_and_no_presence_is_asked() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let started = home.folder.join("started");

    let holding = home.holds_its_keys();
    let run = command_of_a_run_that_touches(&started, &home)
        .output()
        .unwrap();

    assert_eq!(holding.errors(), "");
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(started.exists());
    assert!(!home.was_asked_for_a_presence());
}

#[test]
fn a_line_that_is_not_the_key_of_the_vault_ends_with_1_and_no_process_holds_the_keys() {
    let home = Home::with_a_vault();
    for (line, what_is_wrong) in [
        (
            line_of(&KEY_OF_ANOTHER_VAULT),
            "이 키로는 금고가 열리지 않습니다",
        ),
        (String::new(), "표준 입력에 금고 키가 없습니다"),
        (
            String::from("not base64!\n"),
            "표준 입력의 줄이 base64 가 아닙니다",
        ),
        (
            line_of(&[7; 16]),
            "금고 키가 32바이트가 아니라 16바이트입니다",
        ),
    ] {
        let held = home.output_of_a_hold_with(&line);

        assert_eq!(held.status.code(), Some(1), "{what_is_wrong}");
        assert_eq!(held.stdout, b"");
        assert!(error_of(&held).contains(what_is_wrong));
        assert!(!home.has_a_process_that_holds_the_keys(), "{what_is_wrong}");
    }
}

#[test]
fn a_run_after_a_hold_with_the_key_of_another_vault_asks_for_a_presence() {
    let home = Home::with_a_vault();
    home.world.enroll();

    let held = home.output_of_a_hold_with(&line_of(&KEY_OF_ANOTHER_VAULT));
    let run = command_of_a_run_that_touches(&home.folder.join("started"), &home)
        .output()
        .unwrap();

    assert_eq!(held.status.code(), Some(1));
    assert_eq!(run.status.code(), Some(1));
    assert!(home.was_asked_for_a_presence());
}

struct InATerminal {
    status: String,
    errors: String,
    left_in_the_terminal: String,
    shown_in_the_terminal: String,
}

fn hold_in_a_terminal(home: &Home, redirection_of_the_input: &str) -> InATerminal {
    let [status, errors, left] = ["status", "errors", "left"].map(|name| home.folder.join(name));
    let script = format!(
        "'{vault}' part hold '{vault_file}' {redirection_of_the_input} 2> '{errors}'\n\
         echo $? > '{status}'\n\
         read a\n\
         read b\n\
         echo \"$a$b\" > '{left}'",
        vault = home.vault().display(),
        vault_file = home.world.places().vault_file.display(),
        errors = errors.display(),
        status = status.display(),
        left = left.display()
    );
    let terminal = output_when_it_ended(
        script_at_a_terminal(home, &script).stdin(input_of(home, &line_of(&home.world.vault_key))),
    );
    let text_in = |file| fs::read_to_string(file).unwrap();
    InATerminal {
        status: text_in(status),
        errors: text_in(errors),
        left_in_the_terminal: text_in(left),
        shown_in_the_terminal: text_of(&terminal.stdout),
    }
}

fn without_the_echo_of(shown: &str, typed: &str) -> String {
    shown
        .replace(typed.trim_end(), "")
        .replace("^D", "")
        .replace(['\u{8}', '\r', '\n'], "")
}

#[test]
fn in_a_terminal_it_ends_with_1_and_asks_and_reads_nothing_there() {
    for (redirection_of_the_input, message) in [
        ("< /dev/null", "표준 입력에 금고 키가 없습니다"),
        ("", "표준 입력이 터미널이라 읽지 않았습니다"),
    ] {
        let home = Home::with_a_vault();
        let line = line_of(&home.world.vault_key);

        let held = hold_in_a_terminal(&home, redirection_of_the_input);

        assert_eq!(held.status, "1\n");
        assert!(held.errors.contains(message), "{}", held.errors);
        assert_eq!(held.left_in_the_terminal, line);
        assert_eq!(without_the_echo_of(&held.shown_in_the_terminal, &line), "");
        assert!(!home.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_program_that_reads_the_output_to_the_end_gets_the_one_line_while_hold_goes_on() {
    let home = Home::with_a_vault();
    let mut holding = Started {
        child: home
            .command_of_a_hold_with(&line_of(&home.world.vault_key))
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .unwrap(),
    };
    let mut output = holding.child.stdout.take().unwrap();

    let mut read = String::new();
    output.read_to_string(&mut read).unwrap();

    assert_eq!(read, LINE_OF_OPEN_KEYS);
    assert!(holding.child.try_wait().unwrap().is_none());
    assert!(home.keys_are_open());
}

#[test]
fn a_hold_with_minutes_outside_their_range_ends_with_1_and_names_them_and_the_range() {
    let home = Home::with_a_vault();
    for (settings, name, range) in [
        (r#"{"keyMinutes":0}"#, "keyMinutes", "1 에서 1440"),
        (r#"{"keyMinutes":1441}"#, "keyMinutes", "1 에서 1440"),
        (r#"{"askedMinutes":0}"#, "askedMinutes", "1 에서 480"),
        (r#"{"askedMinutes":481}"#, "askedMinutes", "1 에서 480"),
        (r#"{"askedMinutes":"60"}"#, "askedMinutes", "1 에서 480"),
        (r#"{"askedMinutes":1.5}"#, "askedMinutes", "1 에서 480"),
    ] {
        write_the_settings(&home, settings);

        let held = home.output_of_a_hold_with(&line_of(&home.world.vault_key));

        assert_eq!(held.status.code(), Some(1), "{settings}");
        assert!(error_of(&held).contains(name), "{settings}");
        assert!(error_of(&held).contains(range), "{settings}");
        assert!(!home.has_a_process_that_holds_the_keys(), "{settings}");
    }
}

#[test]
fn a_hold_without_one_word_ends_with_2_repeats_no_word_and_reads_nothing() {
    let home = Home::with_a_vault();
    let vault_file = home.world.places().vault_file.display().to_string();
    let line = line_of(&home.world.vault_key);
    for words in [&[][..], &[vault_file.as_str(), line.trim_end()]] {
        let mut input = input_of(&home, &line);

        let held = output_when_it_ended(
            command_of_the_part(&home, &["hold"])
                .args(words)
                .stdin(input.try_clone().unwrap()),
        );

        assert_eq!(held.status.code(), Some(2), "{words:?}");
        assert_eq!(
            error_of(&held),
            "hold 뒤에는 금고 파일의 경로 하나만 적습니다.\n"
        );
        assert_eq!(held.stdout, b"");
        assert_eq!(input.stream_position().unwrap(), 0);
        assert!(!home.has_a_process_that_holds_the_keys());
    }
}
