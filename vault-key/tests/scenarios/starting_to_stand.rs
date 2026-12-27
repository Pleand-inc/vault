#![cfg(test)]

use crate::support::{
    command_of_the_part, command_of_the_part_at, entries_of, error_of, free_port,
    holding_by_the_program_at, holding_with_its_line, key_entry, output_of_the_part,
    program_under_a_limit, program_whose_presence_marks_a_file, send, service,
    service_that_holds_each_connection, service_whose_first_connection_gets_no_answer, Holding,
    HoldingEachConnection, Home, Recorded, Reply,
};
use std::fs::{self, Permissions};
use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::{Command, Output, Stdio};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::open_files;

const TOKEN: &str = "the-token-of-the-standing-address-of-this-mac";
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o600;
const SOFT_LIMIT_OF_A_TERMINAL: &str = "-S -n 256";
const OPEN_FILES_OF_A_TERMINAL: u32 = 256;
const OPEN_FILES_OF_A_CONNECTION_IN_STAND: u32 = 4;
const OPEN_FILES_OF_AN_IDLE_CONNECTION_IN_THE_HOLDER: u32 = 3;
const CONNECTIONS_AT_ONCE: usize = 200;
const MOST_CONNECTIONS_TO_TRY: usize = 1000;
const CONNECTIONS_AFTER_THE_FIRST_REFUSAL: usize = 5;
const TIME_TO_SEE_IT: Duration = Duration::from_secs(30);

fn hard_limit_of(open_files: u32) -> String {
    format!("-n {open_files}")
}

pub fn has_no_listener(port: u16) -> bool {
    let deadline = Instant::now() + Duration::from_secs(1);
    while TcpStream::connect(("127.0.0.1", port)).is_ok() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    TcpStream::connect(("127.0.0.1", port)).is_err()
}

fn write_the_settings(home: &Home, text: &str) {
    fs::write(home.settings_file(), text).unwrap();
    fs::set_permissions(
        home.settings_file(),
        Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE),
    )
    .unwrap();
}

fn settings_of_a_standing(port: u16) -> String {
    format!(r#"{{"standing":{{"port":{port},"token":"{TOKEN}"}}}}"#)
}

pub fn home_with_a_standing() -> (Home, u16) {
    let home = Home::with_a_vault();
    let port = free_port();
    write_the_settings(&home, &settings_of_a_standing(port));
    (home, port)
}

fn stand_whose_presence_marks_a_file(home: &Home) -> (Output, bool) {
    home.world.enroll();
    let marking = program_whose_presence_marks_a_file(home);
    let output = command_of_the_part_at(&marking.program, home, &["stand", "measuring-1"])
        .output()
        .unwrap();
    (output, marking.asked.exists())
}

pub fn standing_by_the_program(home: &Home, names: &[&str]) -> (Holding, String) {
    standing_by_the_program_at(Path::new(env!("CARGO_BIN_EXE_vault-key")), home, names)
}

fn standing_by_the_program_at(program: &Path, home: &Home, names: &[&str]) -> (Holding, String) {
    let arguments: Vec<&str> = ["stand"].into_iter().chain(names.iter().copied()).collect();
    let mut child = command_of_the_part_at(program, home, &arguments)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.as_mut().unwrap())
        .read_line(&mut line)
        .unwrap();
    (Holding { child }, line)
}

pub fn rest_of_what_it_wrote(standing: &mut Holding) -> String {
    let mut written = String::new();
    standing
        .child
        .stdout
        .take()
        .unwrap()
        .read_to_string(&mut written)
        .unwrap();
    standing
        .child
        .stderr
        .take()
        .unwrap()
        .read_to_string(&mut written)
        .unwrap();
    written
}

pub fn has_ended_within(standing: &mut Holding, time: Duration) -> bool {
    let deadline = Instant::now() + time;
    while standing.child.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    standing.child.try_wait().unwrap().is_some()
}

#[test]
fn what_stand_prints_holds_the_address_and_not_the_token() {
    let (home, port) = home_with_a_standing();
    let (_holding, _line_of_the_hold) = holding_with_its_line(&home);

    let (mut standing, line) = standing_by_the_program(&home, &["measuring-1"]);
    standing.child.kill().unwrap();
    standing.child.wait().unwrap();
    let rest = rest_of_what_it_wrote(&mut standing);

    assert!(line.contains(&format!("http://127.0.0.1:{port}")), "{line}");
    assert!(!line.contains(TOKEN));
    assert!(!rest.contains(TOKEN));
}

#[test]
fn a_name_that_no_open_key_has_ends_stand_with_1_and_names_it() {
    let (home, port) = home_with_a_standing();
    let (_holding, _line_of_the_hold) = holding_with_its_line(&home);

    let output = command_of_the_part(&home, &["stand", "absent"])
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains("absent"));
    assert!(has_no_listener(port));
}

#[test]
fn another_word_after_a_name_ends_stand_with_2_and_starts_no_command() {
    let (home, port) = home_with_a_standing();
    let started = home.folder.join("started");
    let started = started.display().to_string();
    let misuses: [&[&str]; 4] = [
        &["stand"],
        &["stand", "first", "second"],
        &["stand", "first", "--then"],
        &[
            "stand", "first", "ADDRESS", "TOKEN", "--", "touch", &started,
        ],
    ];

    for misuse in misuses {
        let output = command_of_the_part(&home, misuse).output().unwrap();

        assert_eq!(output.status.code(), Some(2), "{misuse:?}");
        assert!(
            error_of(&output).contains("stand 에는 이름을 적고"),
            "{misuse:?}"
        );
        assert!(has_no_listener(port), "{misuse:?}");
    }
    assert!(!home.folder.join("started").exists());
}

#[test]
fn stand_without_a_standing_in_the_settings_ends_with_1_and_asks_for_no_presence() {
    let settings: [Option<&str>; 2] = [Some(r#"{"keyMinutes":60}"#), None];

    for written in settings {
        let home = Home::with_a_vault();
        if let Some(text) = written {
            write_the_settings(&home, text);
        }

        let (output, is_asked) = stand_whose_presence_marks_a_file(&home);

        assert_eq!(output.status.code(), Some(1), "{written:?}");
        assert!(
            error_of(&output).contains("standing 이 없습니다"),
            "{written:?}"
        );
        assert!(!is_asked, "{written:?}");
    }
}

#[test]
fn stand_with_a_port_of_another_form_ends_with_1_and_asks_for_no_presence() {
    let ports = [
        ("", "standing.port 가 없습니다"),
        (r#""port":80,"#, "standing.port 가 80 입니다"),
        (r#""port":70000,"#, "standing.port 가 70000 입니다"),
        (r#""port":"18100","#, "standing 을 읽지 못했습니다"),
    ];

    for (port, what_is_wrong) in ports {
        let home = Home::with_a_vault();
        write_the_settings(
            &home,
            &format!(r#"{{"standing":{{{port}"token":"{TOKEN}"}}}}"#),
        );

        let (output, is_asked) = stand_whose_presence_marks_a_file(&home);

        assert_eq!(output.status.code(), Some(1), "{port}");
        assert!(error_of(&output).contains(what_is_wrong), "{port}");
        assert!(!is_asked, "{port}");
    }
}

#[test]
fn stand_with_a_token_of_another_form_ends_with_1_and_asks_for_no_presence() {
    let port = free_port();
    let tokens = [
        (String::new(), "standing.token 이 없습니다"),
        (
            format!(r#","token":"{}""#, "t".repeat(31)),
            "standing.token 이 31자입니다",
        ),
        (
            String::from(r#","token":12345678901234567890123456789012"#),
            "standing 을 읽지 못했습니다",
        ),
    ];

    for (token, what_is_wrong) in tokens {
        let home = Home::with_a_vault();
        write_the_settings(
            &home,
            &format!(r#"{{"standing":{{"port":{port}{token}}}}}"#),
        );

        let (output, is_asked) = stand_whose_presence_marks_a_file(&home);

        assert_eq!(output.status.code(), Some(1), "{token}");
        assert!(error_of(&output).contains(what_is_wrong), "{token}");
        assert!(!is_asked, "{token}");
        assert!(has_no_listener(port), "{token}");
    }
}

#[test]
fn stand_with_a_settings_file_that_another_user_can_read_ends_with_1_and_names_the_file() {
    for mode in [0o644, 0o640] {
        let (home, _port) = home_with_a_standing();
        fs::set_permissions(home.settings_file(), Permissions::from_mode(mode)).unwrap();

        let (output, is_asked) = stand_whose_presence_marks_a_file(&home);

        assert_eq!(output.status.code(), Some(1), "{mode:o}");
        assert!(
            error_of(&output).contains(&home.settings_file().display().to_string()),
            "{mode:o}: {}",
            error_of(&output)
        );
        assert!(!is_asked, "{mode:o}");
    }
}

#[test]
fn stand_at_a_port_that_another_program_listens_at_ends_with_1_and_names_the_port() {
    let home = Home::with_a_vault();
    let another_program = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = another_program.local_addr().unwrap().port();
    write_the_settings(&home, &settings_of_a_standing(port));

    let (output, _is_asked) = stand_whose_presence_marks_a_file(&home);

    assert_eq!(output.status.code(), Some(1));
    assert!(error_of(&output).contains(&port.to_string()));
}

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

#[test]
fn a_signal_ends_stand_within_5_seconds_and_the_port_refuses_a_connection_after_it() {
    for signal in ["-TERM", "-INT"] {
        for has_a_request_without_an_answer in [false, true] {
            let (home, port) = home_with_a_standing();
            let silent = service_whose_first_connection_gets_no_answer(&service(ok));
            if has_a_request_without_an_answer {
                home.world.write_vault(&entries_of(&[key_entry(
                    "measuring-1",
                    &silent.address("/v1/"),
                    "x-api-key",
                )]));
            }
            let (_holding, _line_of_the_hold) = holding_with_its_line(&home);
            let (mut standing, _line) = standing_by_the_program(&home, &["measuring-1"]);
            let _going = has_a_request_without_an_answer.then(|| {
                let mut connection = TcpStream::connect(("127.0.0.1", port)).unwrap();
                write!(
                    connection,
                    "GET /v1/models HTTP/1.1\r\nhost: 127.0.0.1:{port}\r\nx-api-key: {TOKEN}\r\n\r\n"
                )
                .unwrap();
                silent.until_it_holds_a_connection();
                connection
            });

            Command::new("kill")
                .args([signal, &standing.child.id().to_string()])
                .status()
                .unwrap();

            let case =
                format!("{signal}, a request without an answer: {has_a_request_without_an_answer}");
            assert!(
                has_ended_within(&mut standing, Duration::from_secs(5)),
                "{case}"
            );
            assert!(has_no_listener(port), "{case}");
        }
    }
}

fn states_of_the_children_of(pid: u32) -> Vec<String> {
    let output = Command::new("ps")
        .args(["-A", "-o", "ppid=,stat="])
        .output()
        .unwrap();
    let pid = pid.to_string();
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| {
            let mut words = line.split_whitespace();
            (words.next() == Some(pid.as_str()))
                .then(|| words.next().unwrap_or_default().to_owned())
        })
        .collect()
}

#[test]
fn a_process_that_stand_started_and_that_ended_is_not_left_in_the_table_of_processes() {
    let (home, _port) = home_with_a_standing();
    home.world.enroll();
    let (_holding, _line_of_the_hold) = holding_with_its_line(&home);
    let marking = program_whose_presence_marks_a_file(&home);
    let mut child = command_of_the_part_at(&marking.program, &home, &["stand", "measuring-1"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.as_mut().unwrap())
        .read_line(&mut line)
        .unwrap();
    let mut standing = Holding { child };

    output_of_the_part(&home, &["lock"]);
    let mut errors = BufReader::new(standing.child.stderr.take().unwrap());
    let mut said = String::new();
    while !said.contains("60초") && errors.read_line(&mut said).unwrap() > 0 {}
    thread::sleep(Duration::from_secs(1));
    let states = states_of_the_children_of(standing.child.id());

    assert!(marking.asked.exists(), "{said}");
    assert!(said.contains("60초 뒤에 다시 엽니다"), "{said}");
    assert!(standing.child.try_wait().unwrap().is_none());
    assert!(
        !states.iter().any(|state| state.starts_with('Z')),
        "{states:?}"
    );
}

#[test]
fn stand_whose_output_and_errors_nobody_reads_goes_on_after_the_keys_closed() {
    let (home, port) = home_with_a_standing();
    home.world.enroll();
    let (_holding, _line_of_the_hold) = holding_with_its_line(&home);
    let marking = program_whose_presence_marks_a_file(&home);
    let (mut standing, _line) =
        standing_by_the_program_at(&marking.program, &home, &["measuring-1"]);
    drop(standing.child.stdout.take());
    drop(standing.child.stderr.take());

    output_of_the_part(&home, &["lock"]);
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while !marking.asked.exists() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    let has_ended = has_ended_within(&mut standing, Duration::from_secs(1));
    let answer = send(&format!("127.0.0.1:{port}"), &request_through(port));

    assert!(marking.asked.exists());
    assert!(!has_ended);
    assert_eq!(answer.map(|got| got.status), Some(503));
}

fn vault_key_program() -> &'static Path {
    Path::new(env!("CARGO_BIN_EXE_vault-key"))
}

fn request_through(port: u16) -> Vec<u8> {
    format!("GET /v1/models HTTP/1.1\r\nhost: 127.0.0.1:{port}\r\nx-api-key: {TOKEN}\r\n\r\n")
        .into_bytes()
}

fn home_whose_key_reaches(service: &HoldingEachConnection) -> (Home, u16) {
    let (home, port) = home_with_a_standing();
    home.world.write_vault(&entries_of(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )]));
    (home, port)
}

fn errors_in_the_background(standing: &mut Holding) -> JoinHandle<String> {
    let mut errors = standing.child.stderr.take().unwrap();
    thread::spawn(move || {
        let mut written = String::new();
        errors.read_to_string(&mut written).unwrap();
        written
    })
}

fn held_by_the_service(service: &HoldingEachConnection, count: usize) -> Vec<TcpStream> {
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    let mut held = Vec::new();
    while held.len() < count {
        match service
            .held
            .recv_timeout(deadline.saturating_duration_since(Instant::now()))
        {
            Ok(connection) => held.push(connection),
            Err(_) => return held,
        }
    }
    held
}

#[test]
fn stand_started_with_256_open_files_answers_200_requests_when_the_service_answers() {
    open_files::raise_the_limit();
    let service = service_that_holds_each_connection();
    let (home, port) = home_whose_key_reaches(&service);
    let holder = program_under_a_limit(&home, vault_key_program(), SOFT_LIMIT_OF_A_TERMINAL);
    let (_holding, _line_of_the_hold) = holding_by_the_program_at(&holder, &home);
    let stander = program_under_a_limit(&home, vault_key_program(), SOFT_LIMIT_OF_A_TERMINAL);
    let (mut standing, _line) = standing_by_the_program_at(&stander, &home, &["measuring-1"]);
    let _errors = errors_in_the_background(&mut standing);

    let mut programs: Vec<JoinHandle<Option<u16>>> = Vec::new();
    let mut held = Vec::new();
    while held.len() < CONNECTIONS_AT_ONCE {
        programs.push(thread::spawn(move || {
            send(&format!("127.0.0.1:{port}"), &request_through(port)).map(|got| got.status)
        }));
        let next = held_by_the_service(&service, 1);
        if next.is_empty() {
            break;
        }
        held.extend(next);
    }
    let count_held = held.len();
    let answered_before_the_service = programs
        .iter()
        .filter(|program| program.is_finished())
        .count();
    drop(held);
    let answers: Vec<Option<u16>> = programs
        .into_iter()
        .map(|program| program.join().unwrap())
        .collect();

    assert_eq!(count_held, CONNECTIONS_AT_ONCE);
    assert_eq!(answered_before_the_service, 0);
    assert!(
        answers.iter().all(|answer| *answer == Some(502)),
        "{answers:?}"
    );
}

fn has_been_refused(connection: &TcpStream) -> bool {
    let mut byte = [0_u8; 1];
    let mut reader = connection;
    !matches!(
        reader.read(&mut byte),
        Err(cause) if cause.kind() == io::ErrorKind::WouldBlock
    )
}

fn connection_to(port: u16) -> io::Result<TcpStream> {
    let address = SocketAddr::from(([127, 0, 0, 1], port));
    let connection = TcpStream::connect_timeout(&address, Duration::from_secs(2))?;
    connection.set_nonblocking(true)?;
    Ok(connection)
}

fn connections_until_one_is_refused(port: u16) -> Vec<TcpStream> {
    let mut opened = Vec::new();
    while opened.len() < MOST_CONNECTIONS_TO_TRY {
        let Ok(connection) = connection_to(port) else {
            return opened;
        };
        opened.push(connection);
        if opened.iter().any(has_been_refused) {
            return opened;
        }
    }
    panic!("no connection of {MOST_CONNECTIONS_TO_TRY} was refused");
}

fn is_sent_on(port: u16, service: &HoldingEachConnection) -> bool {
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while Instant::now() < deadline {
        thread::spawn(move || send(&format!("127.0.0.1:{port}"), &request_through(port)));
        if service.held.recv_timeout(Duration::from_secs(1)).is_ok() {
            return true;
        }
    }
    false
}

fn state_tells_of_open_keys(home: &Home) -> bool {
    let child = command_of_the_part(home, &["state"])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut asking = Holding { child };
    has_ended_within(&mut asking, Duration::from_secs(5)) && asking.child.wait().unwrap().success()
}

fn has_open_keys(home: &Home) -> bool {
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while Instant::now() < deadline {
        if state_tells_of_open_keys(home) {
            return true;
        }
        thread::sleep(Duration::from_millis(100));
    }
    false
}

fn connections_past_the_open_files_close_no_keys(limits: (&str, &str)) {
    let (limit_of_the_holder, limit_of_stand) = limits;
    let service = service_that_holds_each_connection();
    let (home, port) = home_whose_key_reaches(&service);
    home.world.enroll();
    let holder = program_under_a_limit(&home, vault_key_program(), limit_of_the_holder);
    let (_holding, _line_of_the_hold) = holding_by_the_program_at(&holder, &home);
    let marking = program_whose_presence_marks_a_file(&home);
    let stander = program_under_a_limit(&home, &marking.program, limit_of_stand);
    let (mut standing, _line) = standing_by_the_program_at(&stander, &home, &["measuring-1"]);
    let errors = errors_in_the_background(&mut standing);

    let mut opened = connections_until_one_is_refused(port);
    opened
        .extend((0..CONNECTIONS_AFTER_THE_FIRST_REFUSAL).filter_map(|_| connection_to(port).ok()));
    let told_while_full = state_tells_of_open_keys(&home);
    drop(opened);
    let keys_are_open = has_open_keys(&home);
    let sent_on = is_sent_on(port, &service);
    standing.child.kill().unwrap();
    standing.child.wait().unwrap();
    let errors = errors.join().unwrap();

    assert!(
        keys_are_open,
        "told of open keys while full: {told_while_full}"
    );
    assert!(!marking.asked.exists());
    assert!(sent_on);
    assert!(!errors.contains("키가 닫혔습니다"), "{errors}");
}

#[test]
fn connections_past_the_open_files_of_stand_close_no_keys_and_end_nothing() {
    for spare_files in 0..OPEN_FILES_OF_A_CONNECTION_IN_STAND {
        connections_past_the_open_files_close_no_keys((
            SOFT_LIMIT_OF_A_TERMINAL,
            &hard_limit_of(OPEN_FILES_OF_A_TERMINAL + spare_files),
        ));
    }
}

#[test]
fn connections_past_the_open_files_of_the_holder_close_no_keys_and_end_nothing() {
    for spare_files in 0..OPEN_FILES_OF_AN_IDLE_CONNECTION_IN_THE_HOLDER {
        connections_past_the_open_files_close_no_keys((
            &hard_limit_of(OPEN_FILES_OF_A_TERMINAL + spare_files),
            SOFT_LIMIT_OF_A_TERMINAL,
        ));
    }
}
