#![cfg(test)]

use crate::support::{
    command_of_the_program_at, command_of_vault_key, error_of, holding_with_its_line, input_of,
    key_entry, line_of_the_key, no_service, program_whose_presence_marks_a_file, vault_key,
    Holding, Home, World, LINE_OF_OPEN_KEYS,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io::{Read, Seek};
use std::path::Path;
use std::process::{Command, Output, Stdio};
use std::sync::mpsc;
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::protocol::{Answer, Ask, Why};

const TIME_TO_END: Duration = Duration::from_secs(10);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);

fn hold_with(home: &Home, input: &str, arguments: &[&str]) -> Output {
    command_of_vault_key(home, arguments)
        .stdin(input_of(home, input))
        .output()
        .unwrap()
}

fn run_of_the_key_that_touches(file: &Path) -> Vec<String> {
    [
        "run",
        "measuring-1",
        "ADDRESS",
        "TOKEN",
        "--",
        "touch",
        &file.display().to_string(),
    ]
    .map(String::from)
    .to_vec()
}

fn words_of(arguments: &[String]) -> Vec<&str> {
    arguments.iter().map(String::as_str).collect()
}

#[test]
fn a_key_that_opens_the_vault_says_so_and_a_run_after_it_starts_its_command_without_a_presence() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);
    let started = home.folder.join("started");

    let (_holding, line) = holding_with_its_line(&home);
    let run = command_of_the_program_at(
        &marking.program,
        &home,
        &words_of(&run_of_the_key_that_touches(&started)),
    )
    .output()
    .unwrap();

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(started.exists());
    assert!(!marking.asked.exists());
}

#[test]
fn a_key_that_does_not_open_the_vault_ends_with_1_and_a_run_after_it_asks_for_presence() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(&home);
    let started = home.folder.join("started");
    let another_key = format!("{}\n", STANDARD.encode([7_u8; 32]));

    let held = hold_with(&home, &another_key, &["hold"]);
    let run = command_of_the_program_at(
        &marking.program,
        &home,
        &words_of(&run_of_the_key_that_touches(&started)),
    )
    .output()
    .unwrap();
    command_of_the_program_at(&marking.program, &home, &["lock"])
        .output()
        .unwrap();

    assert_eq!(held.status.code(), Some(1));
    assert!(error_of(&held).contains("이 키로는 금고가 열리지 않습니다"));
    assert_eq!(held.stdout, b"");
    assert_eq!(run.status.code(), Some(1));
    assert!(marking.asked.exists());
    assert!(!started.exists());
}

#[test]
fn an_empty_input_a_line_that_is_no_base64_and_16_bytes_end_with_1_and_hold_no_keys() {
    let home = Home::with_a_vault();
    let lines = [
        (String::new(), "표준 입력에 금고 키가 없습니다"),
        (
            String::from("not base64!\n"),
            "표준 입력의 줄이 base64 가 아닙니다",
        ),
        (
            format!("{}\n", STANDARD.encode([7_u8; 16])),
            "금고 키가 32바이트가 아니라 16바이트입니다",
        ),
    ];

    for (line, what_is_wrong) in lines {
        let held = hold_with(&home, &line, &["hold"]);

        assert_eq!(held.status.code(), Some(1), "{line:?}");
        assert!(error_of(&held).contains(what_is_wrong), "{line:?}");
        assert!(!home.has_a_process_that_holds_the_keys(), "{line:?}");
    }
}

struct InATerminal {
    status: String,
    error: String,
    left_in_the_terminal: String,
    shown_in_the_terminal: String,
}

fn hold_in_a_terminal(home: &Home, redirection_of_the_input: &str) -> InATerminal {
    let status = home.folder.join("status");
    let error = home.folder.join("error");
    let left = home.folder.join("left");
    let script = format!(
        r#""$0" hold {redirection_of_the_input} 2> "$1"; echo $? > "$2"; read a; read b; echo "$a$b" > "$3""#
    );
    let mut terminal = Command::new("script")
        .args(["-q", "/dev/null", "sh", "-c", &script])
        .arg(env!("CARGO_BIN_EXE_vault-key"))
        .args([&error, &status, &left])
        .env("HOME", &home.folder)
        .env("VAULT_FILE", home.world.places().vault_file)
        .stdin(input_of(home, &line_of_the_key(home)))
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let deadline = Instant::now() + TIME_TO_END;
    while terminal.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
    let ended = terminal.try_wait().unwrap().is_some();
    if !ended {
        terminal.kill().unwrap();
    }
    let mut shown = String::new();
    terminal
        .stdout
        .take()
        .unwrap()
        .read_to_string(&mut shown)
        .unwrap();
    assert!(ended, "the terminal did not end: {shown}");
    InATerminal {
        status: fs::read_to_string(status).unwrap(),
        error: fs::read_to_string(error).unwrap(),
        left_in_the_terminal: fs::read_to_string(left).unwrap(),
        shown_in_the_terminal: shown,
    }
}

fn without_the_echo_of(shown: &str, typed: &str) -> String {
    shown
        .replace(typed.trim_end(), "")
        .replace("^D", "")
        .replace(['\u{8}', '\r', '\n'], "")
}

#[test]
fn in_a_terminal_with_an_empty_input_it_ends_with_1_and_asks_and_reads_nothing_at_the_terminal() {
    let home = Home::with_a_vault();

    let held = hold_in_a_terminal(&home, "< /dev/null");

    assert_eq!(held.status, "1\n");
    assert!(held.error.contains("표준 입력에 금고 키가 없습니다"));
    assert_eq!(held.left_in_the_terminal, line_of_the_key(&home));
    assert_eq!(
        without_the_echo_of(&held.shown_in_the_terminal, &line_of_the_key(&home)),
        ""
    );
    assert!(!home.has_a_process_that_holds_the_keys());
}

#[test]
fn an_input_that_is_the_terminal_is_not_read_and_ends_with_1() {
    let home = Home::with_a_vault();

    let held = hold_in_a_terminal(&home, "");

    assert_eq!(held.status, "1\n");
    assert!(held
        .error
        .contains("표준 입력이 터미널이라 읽지 않았습니다"));
    assert_eq!(held.left_in_the_terminal, line_of_the_key(&home));
    assert!(!home.has_a_process_that_holds_the_keys());
}

#[test]
fn a_program_that_reads_the_output_to_the_end_gets_the_one_line_while_hold_goes_on() {
    let home = Home::with_a_vault();
    let mut child = command_of_vault_key(&home, &["hold"])
        .stdin(input_of(&home, &line_of_the_key(&home)))
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut output = child.stdout.take().unwrap();
    let mut holding = Holding { child };

    let (sender, reads) = mpsc::channel();
    thread::spawn(move || {
        let mut read = String::new();
        output.read_to_string(&mut read).unwrap();
        sender.send(read).unwrap();
    });
    let read = reads.recv_timeout(TIME_TO_END).unwrap();

    assert_eq!(read, LINE_OF_OPEN_KEYS);
    assert!(holding.child.try_wait().unwrap().is_none());
    assert!(home.has_a_process_that_holds_the_keys());
}

#[test]
fn a_hold_while_another_process_holds_the_keys_ends_with_1_names_lock_and_leaves_them_open() {
    let home = Home::with_a_vault();
    let (_holding, line) = holding_with_its_line(&home);

    let second = hold_with(&home, &line_of_the_key(&home), &["hold"]);
    let state = vault_key(&home, &["state"]);

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(second.status.code(), Some(1));
    assert!(error_of(&second).contains("vault-key lock"));
    assert_eq!(state.status.code(), Some(0), "{}", error_of(&state));
}

#[test]
fn a_hold_with_asked_minutes_outside_the_range_ends_with_1_and_names_them_and_the_range() {
    for minutes in ["0", "481", r#""60""#, "1.5"] {
        let home = Home::with_a_vault();
        fs::write(
            home.settings_file(),
            format!(r#"{{"askedMinutes":{minutes}}}"#),
        )
        .unwrap();

        let held = hold_with(&home, &line_of_the_key(&home), &["hold"]);

        assert_eq!(held.status.code(), Some(1), "{minutes}");
        assert!(error_of(&held).contains("askedMinutes"), "{minutes}");
        assert!(error_of(&held).contains("1 에서 480"), "{minutes}");
        assert!(!home.has_a_process_that_holds_the_keys(), "{minutes}");
    }
}

#[test]
fn a_hold_with_key_minutes_outside_the_range_ends_with_1_and_names_key_minutes_and_the_range() {
    for minutes in [0, 1441] {
        let home = Home::with_a_vault();
        fs::write(
            home.settings_file(),
            format!(r#"{{"keyMinutes":{minutes}}}"#),
        )
        .unwrap();

        let held = hold_with(&home, &line_of_the_key(&home), &["hold"]);

        assert_eq!(held.status.code(), Some(1), "{minutes}");
        assert!(error_of(&held).contains("keyMinutes"), "{minutes}");
        assert!(error_of(&held).contains("1 에서 1440"), "{minutes}");
        assert!(!home.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_hold_with_a_word_after_it_ends_with_2_shows_how_it_is_used_and_reads_nothing() {
    let home = Home::with_a_vault();
    let mut input = input_of(&home, &line_of_the_key(&home));

    let held = command_of_vault_key(&home, &["hold", &STANDARD.encode(home.world.vault_key)])
        .stdin(input.try_clone().unwrap())
        .output()
        .unwrap();

    assert_eq!(held.status.code(), Some(2));
    assert!(error_of(&held).contains("hold 뒤에는 아무것도 적지 않습니다"));
    assert!(error_of(&held).contains("vault-key run <이름>"));
    assert_eq!(input.stream_position().unwrap(), 0);
    assert!(!home.has_a_process_that_holds_the_keys());
}

fn two_keys() -> [String; 2] {
    [
        key_entry("measuring-1", "https://localhost:1/v1/", "x-api-key"),
        key_entry("records", "https://localhost:1/records/", "sigv4"),
    ]
}

fn open(name: &str) -> Ask {
    Ask::Open {
        name: name.to_owned(),
    }
}

fn has_ended_within_its_time(held: &JoinHandle<()>) -> bool {
    let deadline = Instant::now() + TIME_TO_END;
    while !held.is_finished() && Instant::now() < deadline {
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
    held.is_finished()
}

#[test]
fn the_keys_of_a_hold_stay_open_470_minutes_and_a_run_after_481_asks_for_presence() {
    let world = World::with_keys(&two_keys());
    let held = world.start_holding(no_service());

    world.set_minutes_after_the_start(470);
    let within = world.ask(&open("measuring-1"));
    let prompts_within = world.prompts().len();
    world.set_minutes_after_the_start(481);
    assert!(has_ended_within_its_time(&held));
    world.start_agent_after(held, no_service());
    let after = world.ask(&open("measuring-1"));

    assert_eq!(within, Answer::Opened);
    assert_eq!(prompts_within, 0);
    assert_eq!(after, Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn the_window_of_a_hold_has_the_length_that_the_settings_file_gave_when_it_opened() {
    let world = World::with_keys(&two_keys());
    world.set_key_minutes(60);
    let held = world.start_holding(no_service());
    world.set_key_minutes(600);

    world.set_minutes_after_the_start(59);
    let within = world.ask(&open("measuring-1"));
    let prompts_within = world.prompts().len();
    world.set_minutes_after_the_start(61);
    assert!(has_ended_within_its_time(&held));
    world.start_agent_after(held, no_service());
    let after = world.ask(&open("measuring-1"));

    assert_eq!(within, Answer::Opened);
    assert_eq!(prompts_within, 0);
    assert_eq!(after, Answer::Opened);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_hold_that_no_program_spoke_to_ends_with_its_window() {
    let world = World::with_keys(&two_keys());
    let held = world.start_holding(no_service());

    world.set_minutes_after_the_start(481);

    assert!(has_ended_within_its_time(&held));
}

#[test]
fn a_hold_whose_window_ended_while_a_run_goes_on_refuses_to_open_and_asks_no_presence() {
    let world = World::with_keys(&two_keys());
    world.start_holding(no_service());
    let _going = world.grant("measuring-1");

    world.set_minutes_after_the_start(481);
    let answer = world.ask(&open("measuring-1"));

    assert_eq!(
        answer,
        Answer::Refused {
            why: Why::KeysNotOpen
        }
    );
    assert_eq!(world.prompts(), Vec::<String>::new());
}
