#![cfg(test)]

use crate::asking_a_device::ServerThatRefusesEachApproval;
use crate::home_of_the_user::{
    line_of, output_while_it_has_time, parts_without_a_helper, read_while_it_has_time, Holding,
    Home, BUILT_PROGRAM, LINE_OF_OPEN_KEYS, VALUE_OF_THE_KEY,
};
use crate::older_process::{
    OlderProcess, REQUESTS_BEFORE_THE_ENVIRONMENTS, REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
    REQUESTS_WITH_A_KEY_OF_A_DEVICE,
};
use crate::support::{
    base64_of, parts_of_8_characters, text_of, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use crate::written_program::write_a_program;
use std::fs;
use std::io::{Read, Seek};
use std::path::Path;
use std::process::Stdio;
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime};
use vault_key::agent;
use vault_key::asking;
use vault_key::asking_a_device;
use vault_key::client::GrantedRun;
use vault_key::escapes::hex_of;
use vault_key::hold;
use vault_key::news::News;
use vault_key::vault_file::VaultKey;

const REQUESTS_OF_ONE_NAME: &[&str] = &["open", "run", "close"];
const KEY_OF_ANOTHER_VAULT: [u8; 32] = [7; 32];
const TIME_TO_GIVE_UP: Duration = Duration::from_secs(15);
const TIME_AFTER_THE_WINDOW: Duration = Duration::from_mins(481);

fn line_of_the_key() -> String {
    line_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
}

fn line_of_the_update() -> String {
    format!("{}\n", News::KeysClosedByTheUpdate)
}

#[test]
fn the_key_of_the_vault_opens_the_keys_for_a_run_and_no_presence_is_asked() {
    let home = Home::with_a_vault();
    let program = home.copy_beside_a_helper_that_marks_a_presence();

    let (_holding, line) = home.holding_at(&program);

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.status_of_a_run().unwrap(), 0);
    assert!(!home.presence_was_asked());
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
        let held = home.output_of_a_hold_given(&line);

        assert_eq!(held.status.code(), Some(1), "{what_is_wrong}");
        assert_eq!(held.stdout, b"");
        assert!(text_of(&held.stderr).contains(what_is_wrong));
        assert!(!home.has_a_process_that_holds_the_keys(), "{what_is_wrong}");
    }
}

#[test]
fn a_run_after_a_hold_with_the_key_of_another_vault_asks_for_a_presence() {
    let home = Home::with_a_vault();
    home.enroll_a_presence();

    let held = home.output_of_a_hold_given(&line_of(&KEY_OF_ANOTHER_VAULT));

    assert_eq!(held.status.code(), Some(1));
    assert!(home.a_run_asks_for_a_presence());
}

#[test]
fn a_hold_that_is_refused_for_its_key_or_its_window_ends_no_process_that_it_would_replace() {
    for knows in [
        REQUESTS_WITH_A_KEY_OF_A_DEVICE,
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ] {
        let home = Home::with_a_vault();
        let other = OlderProcess::that_ends_at_once(knows).holds_the_keys_at(&home.places().socket);

        let with_another_key = home.output_of_a_hold_given(&line_of(&KEY_OF_ANOTHER_VAULT));
        home.write_the_settings(r#"{"keyMinutes":0}"#);
        let without_a_window = home.output_of_a_hold_given(&line_of_the_key());

        for refused in [with_another_key, without_a_window] {
            assert_eq!(refused.status.code(), Some(1));
            assert!(!text_of(&refused.stderr).contains(&line_of_the_update()));
        }
        assert!(!other.has_ended());
        assert!(home.has_a_process_that_holds_the_keys());
    }
}

struct InATerminal {
    status: String,
    error: String,
    left_in_the_terminal: String,
    shown_in_the_terminal: String,
}

fn hold_in_a_terminal(home: &Home, redirection_of_the_input: &str) -> InATerminal {
    let [shell, status, error, left] =
        ["shell", "status", "error", "left"].map(|name| home.folder.join(name));
    write_a_program(
        &shell,
        &format!(
            "'{BUILT_PROGRAM}' part hold {redirection_of_the_input} 2> '{error}'\n\
             echo $? > '{status}'\n\
             read a\n\
             read b\n\
             echo \"$a$b\" > '{left}'",
            error = error.display(),
            status = status.display(),
            left = left.display()
        ),
    );
    let terminal = output_while_it_has_time(
        home.command_at(Path::new("script"), &["-q", "/dev/null"])
            .env("SHELL", shell)
            .stdin(home.input_of(&line_of_the_key())),
    );
    let text_in = |file| fs::read_to_string(file).unwrap();
    InATerminal {
        status: text_in(status),
        error: text_in(error),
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

        let held = hold_in_a_terminal(&home, redirection_of_the_input);

        assert_eq!(held.status, "1\n");
        assert!(held.error.contains(message), "{}", held.error);
        assert_eq!(held.left_in_the_terminal, line_of_the_key());
        assert_eq!(
            without_the_echo_of(&held.shown_in_the_terminal, &line_of_the_key()),
            ""
        );
        assert!(!home.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_program_that_reads_the_output_to_the_end_gets_the_one_line_while_hold_goes_on() {
    let home = Home::with_a_vault();
    let mut child = home
        .command(&["part", "hold"])
        .stdin(home.input_of(&line_of_the_key()))
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let output = child.stdout.take().unwrap();
    let mut holding = Holding { child };

    let read = read_while_it_has_time(output, |output| {
        let mut read = String::new();
        output.read_to_string(&mut read)?;
        Ok(read)
    });

    assert_eq!(read, LINE_OF_OPEN_KEYS);
    assert!(holding.child.try_wait().unwrap().is_none());
    assert!(home.keys_are_open());
}

fn process_whose_window_ended_during_a_run(home: &Home) -> (JoinHandle<()>, GrantedRun) {
    let mark = home.folder.join("window-ended");
    let ended = mark.clone();
    let start = SystemTime::now();
    let places = home.places();
    let listener = agent::listener_at(&places.socket).unwrap().unwrap();
    let serving = thread::spawn(move || {
        let parts = parts_without_a_helper(places, move || {
            if ended.exists() {
                start + TIME_AFTER_THE_WINDOW
            } else {
                start
            }
        });
        let key = VaultKey::from_bytes(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT).unwrap();
        let open = hold::opened_by(&key, &parts).unwrap();
        agent::hold(&listener, open, &parts).unwrap();
    });
    let run = home.granted_run().unwrap();
    fs::write(mark, "").unwrap();
    (serving, run)
}

#[test]
fn a_hold_beside_open_keys_ends_with_1_names_lock_and_leaves_them_open() {
    let home = Home::with_a_vault();
    let (_holding, line) = home.holding();

    let second = home.output_of_a_hold_given(&line_of_the_key());

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(second.status.code(), Some(1));
    assert!(text_of(&second.stderr).contains("vault key lock"));
    assert!(home.keys_are_open());
}

#[test]
fn a_hold_beside_a_process_whose_window_ended_during_a_run_ends_with_1_and_names_lock() {
    let home = Home::with_a_vault();
    let (serving, _going) = process_whose_window_ended_during_a_run(&home);
    assert!(!home.keys_are_open());

    let second = home.output_of_a_hold_given(&line_of_the_key());

    assert_eq!(second.status.code(), Some(1));
    assert!(text_of(&second.stderr).contains("vault key lock"));
    assert!(!serving.is_finished());
}

#[test]
fn a_hold_beside_a_process_from_before_the_keys_of_devices_ends_with_1_and_names_lock() {
    let home = Home::with_a_vault();
    let other = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_KEYS_OF_DEVICES)
        .holds_the_keys_at(&home.places().socket);

    let held = home.output_of_a_hold_given(&line_of_the_key());

    assert_eq!(held.status.code(), Some(1));
    assert!(text_of(&held.stderr).contains("vault key lock"));
    assert!(!other.has_ended());
}

fn assert_a_hold_replaces(other: OlderProcess, errors: &str) {
    let home = Home::with_a_vault();
    let program = home.copy_beside_a_helper_that_marks_a_presence();
    let other = other.holds_the_keys_at(&home.places().socket);

    let (_holding, line) = home.holding_at(&program);

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.errors_of_the_hold(), errors);
    assert!(other.has_ended());
    assert_eq!(home.status_of_a_run().unwrap(), 0);
    assert!(!home.presence_was_asked());
}

#[test]
fn a_hold_ends_a_process_from_before_the_environments_and_says_that_the_update_closed_its_keys() {
    for knows in [REQUESTS_OF_ONE_NAME, REQUESTS_BEFORE_THE_ENVIRONMENTS] {
        assert_a_hold_replaces(
            OlderProcess::that_ends_at_once(knows),
            &line_of_the_update(),
        );
    }
}

#[test]
fn a_hold_waits_for_such_a_process_that_ends_after_8_seconds() {
    assert_a_hold_replaces(
        OlderProcess {
            knows: REQUESTS_BEFORE_THE_ENVIRONMENTS,
            ends_after: Some(Duration::from_secs(8)),
        },
        &line_of_the_update(),
    );
}

#[test]
fn a_hold_ends_a_process_with_a_key_of_a_device_alone_and_says_nothing_of_an_update() {
    assert_a_hold_replaces(
        OlderProcess::that_ends_at_once(REQUESTS_WITH_A_KEY_OF_A_DEVICE),
        "",
    );
}

#[test]
fn after_a_hold_on_a_connected_mac_a_run_of_the_key_that_the_ended_process_had_adds_an_approval() {
    let home = Home::with_a_vault();
    let server = ServerThatRefusesEachApproval::new();
    home.connect_the_commands_to(&server);
    let program = home.copy_beside_a_helper_that_marks_a_presence();
    let other = OlderProcess::that_ends_at_once(REQUESTS_WITH_A_KEY_OF_A_DEVICE)
        .holds_the_keys_at(&home.places().socket);

    let (_holding, line) = home.holding_at(&program);

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert!(other.has_ended());
    assert_eq!(home.status_of_a_run_on_a_connected_mac("first").unwrap(), 0);
    assert!(!server.added_an_approval());
    assert!(matches!(
        home.status_of_a_run_on_a_connected_mac("third"),
        Err(asking::Failure::Ended(asking::Ending::OfTheApproval(
            asking_a_device::Ending::Refused
        )))
    ));
    assert!(server.added_an_approval());
    assert!(!home.presence_was_asked());
}

#[test]
fn after_a_lock_that_ended_such_a_process_neither_the_hold_nor_a_run_says_a_word_of_an_update() {
    let home = Home::with_a_vault();
    let program = home.copy_beside_a_helper_that_marks_a_presence();
    let other = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_ENVIRONMENTS)
        .holds_the_keys_at(&home.places().socket);

    let locked = output_while_it_has_time(&mut home.command(&["part", "lock"]));
    let (_holding, line) = home.holding_at(&program);

    assert_eq!(locked.status.code(), Some(0), "{}", text_of(&locked.stderr));
    assert!(other.has_ended());
    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.errors_of_the_hold(), "");
    assert_eq!(home.status_of_a_run().unwrap(), 0);
    assert!(!home.presence_was_asked());
}

#[test]
fn a_hold_gives_up_within_15_seconds_on_a_process_that_goes_on_after_it_was_told_to_close() {
    let gives_up_on = |knows, message: &str| {
        let home = Home::with_a_vault();
        let other = OlderProcess {
            knows,
            ends_after: None,
        }
        .holds_the_keys_at(&home.places().socket);
        let started_at = Instant::now();

        let held = home.output_of_a_hold_given(&line_of_the_key());

        assert!(started_at.elapsed() < TIME_TO_GIVE_UP);
        assert_eq!(held.status.code(), Some(1));
        assert_eq!(held.stdout, b"");
        assert_eq!(text_of(&held.stderr), format!("{message}\n"));
        assert!(!other.has_ended());
    };

    thread::scope(|scope| {
        scope.spawn(|| {
            gives_up_on(
                REQUESTS_WITH_A_KEY_OF_A_DEVICE,
                "다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.",
            );
        });
        scope.spawn(|| {
            gives_up_on(
                REQUESTS_BEFORE_THE_ENVIRONMENTS,
                "업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.",
            );
        });
    });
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
        home.write_the_settings(settings);

        let held = home.output_of_a_hold_given(&line_of_the_key());

        assert_eq!(held.status.code(), Some(1), "{settings}");
        assert!(text_of(&held.stderr).contains(name), "{settings}");
        assert!(text_of(&held.stderr).contains(range), "{settings}");
        assert!(!home.has_a_process_that_holds_the_keys(), "{settings}");
    }
}

#[test]
fn a_hold_with_a_word_after_it_ends_with_2_shows_the_forms_and_reads_nothing() {
    let home = Home::with_a_vault();
    let mut input = home.input_of(&line_of_the_key());
    let word = base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT);

    let held = output_while_it_has_time(
        home.command(&["part", "hold", &word])
            .stdin(input.try_clone().unwrap()),
    );

    assert_eq!(held.status.code(), Some(2));
    for form in [
        "vault otp enroll\n",
        "vault otp open <6자리 코드>\n",
        "vault otp forget\n",
    ] {
        assert!(text_of(&held.stderr).contains(form));
    }
    assert!(!text_of(&held.stderr).contains(&word));
    assert_eq!(input.stream_position().unwrap(), 0);
    assert!(!home.has_a_process_that_holds_the_keys());
}

#[test]
fn neither_lock_nor_a_hold_that_opens_or_that_fails_prints_a_part_of_a_secret() {
    let home = Home::with_a_vault();
    let shortened = line_of_the_key().replace('=', "");
    let (_holding, line) = home.holding();
    let errors_of_the_hold = home.errors_of_the_hold();
    let locked = output_while_it_has_time(&mut home.command(&["part", "lock"]));
    let with_another_key = home.output_of_a_hold_given(&line_of(&KEY_OF_ANOTHER_VAULT));
    let with_a_shortened_key = home.output_of_a_hold_given(&shortened);
    home.write_the_settings(r#"{"keyMinutes":0}"#);
    let without_a_window = home.output_of_a_hold_given(&line_of_the_key());

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(locked.status.code(), Some(0), "{}", text_of(&locked.stderr));
    let failed = [with_another_key, with_a_shortened_key, without_a_window];
    for output in &failed {
        assert_eq!(output.status.code(), Some(1));
    }
    let written: String = [line, errors_of_the_hold]
        .into_iter()
        .chain(
            failed
                .iter()
                .chain([&locked])
                .flat_map(|output| [text_of(&output.stdout), text_of(&output.stderr)]),
        )
        .collect();
    for secret in [
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
        base64_of(&KEY_OF_ANOTHER_VAULT),
        hex_of(&KEY_OF_ANOTHER_VAULT),
        String::from(VALUE_OF_THE_KEY),
    ] {
        for part in parts_of_8_characters(&secret) {
            assert!(!written.contains(&part), "{part} in {written}");
        }
    }
}
