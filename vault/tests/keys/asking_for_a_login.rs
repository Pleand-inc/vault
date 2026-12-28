#![cfg(test)]

use crate::asking_by_the_program::{parts_of_the_secrets, text_of_the_files_in, Mac};
use crate::asking_that_goes_on::{
    answer_with_the_login_at, line_with_the_error, EVENT_OF_THE_APPROVAL, EVENT_OF_THE_TURN,
    LINE_WITH_THE_LOGIN, PAGE, PASSWORD_OF_THE_LOGIN, USER_NAME,
};
use crate::connected_mac::presence_of_the_tests;
use crate::server_of_the_tests::{Kept, StateOfAnApproval};
use crate::support::{
    command_of_the_part_at, command_of_the_program_at, error_of, holding_by_the_program_at,
    text_of_the_answer_to, when,
};
use crate::written_program::write_a_program;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::os::unix::net::UnixStream;
use std::path::Path;
use std::process::{Child, ChildStdin, ChildStdout, Command, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const MOST_TIME_OF_A_WITHDRAWAL: Duration = Duration::from_secs(5);
const STATUS_OF_NO_ORIGIN: i32 = 2;

struct AskingOfTheProgram {
    child: Child,
    input: Option<ChildStdin>,
    output: BufReader<ChildStdout>,
    lines: Vec<String>,
}

struct EndedAsking {
    status: Option<i32>,
    lines: Vec<String>,
    errors: String,
}

impl Drop for AskingOfTheProgram {
    fn drop(&mut self) {
        if self.child.try_wait().unwrap().is_none() {
            self.child.kill().unwrap();
            self.child.wait().unwrap();
        }
    }
}

impl AskingOfTheProgram {
    fn until_it_told(&mut self, event: &str) {
        while self.lines.last().is_none_or(|line| line != event) {
            let mut line = String::new();
            assert_ne!(self.output.read_line(&mut line).unwrap(), 0, "{event}");
            self.lines.push(line.trim_end().to_owned());
        }
    }

    fn send_the(&self, signal: &str) {
        let status = Command::new("kill")
            .args([signal, &self.child.id().to_string()])
            .status()
            .unwrap();
        assert!(status.success());
    }

    fn end_its_input(&mut self) {
        self.input = None;
    }

    fn ended(mut self) -> EndedAsking {
        let mut rest = String::new();
        self.output.read_to_string(&mut rest).unwrap();
        let mut errors = String::new();
        let mut stderr = self.child.stderr.take().unwrap();
        stderr.read_to_string(&mut errors).unwrap();
        let told = rest.lines().map(str::to_owned);
        EndedAsking {
            status: self.child.wait().unwrap().code(),
            lines: self.lines.drain(..).chain(told).collect(),
            errors,
        }
    }

    fn assert_it_ends_without_a_last_line(self) {
        let withdrawn_at = Instant::now();
        let ended = self.ended();
        assert!(withdrawn_at.elapsed() < MOST_TIME_OF_A_WITHDRAWAL);
        assert_eq!(ended.status, Some(1));
        assert!(ended
            .lines
            .iter()
            .all(|line| [EVENT_OF_THE_TURN, EVENT_OF_THE_APPROVAL].contains(&line.as_str())));
    }
}

fn arguments_and_variables_in_proc_of(process: &str) -> String {
    let of_the_process = Path::new("/proc").join(process);
    ["cmdline", "environ"]
        .map(|part| {
            let words = fs::read(of_the_process.join(part)).unwrap();
            String::from_utf8_lossy(&words).replace('\0', " ")
        })
        .concat()
}

fn arguments_and_variables_that_ps_gives_of(process: &str) -> String {
    let output = Command::new("ps")
        .args(["-E", "-ww", "-o", "command=", "-p", process])
        .output()
        .unwrap();
    String::from_utf8_lossy(&output.stdout).into_owned()
}

impl Mac {
    fn arguments_and_variables_of(&self, process: &str) -> String {
        let text = if cfg!(target_os = "linux") {
            arguments_and_variables_in_proc_of(process)
        } else {
            arguments_and_variables_that_ps_gives_of(process)
        };
        let program = self.program.display().to_string();
        let home = format!("HOME={}", self.home.folder.display());
        let is_of_the_program = text.split(' ').next().unwrap().ends_with(&program);
        assert!(is_of_the_program, "no arguments of {program}");
        assert!(text.contains(&home), "no variables of {program}");
        text
    }

    fn arguments_and_variables_of_the_process_that_holds_the_keys(&self) -> String {
        let output = Command::new("pgrep")
            .args(["-f", &self.program.display().to_string()])
            .output()
            .unwrap();
        let found = String::from_utf8(output.stdout).unwrap();
        assert_eq!(found.lines().count(), 1);
        self.arguments_and_variables_of(found.trim())
    }

    fn command_that_asks_for_a_login(&self) -> Command {
        let mut command = command_of_the_program_at(&self.program, &self.home, &["login", "ask"]);
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command
    }

    fn asks_with_the_input(&self, input: &str) -> AskingOfTheProgram {
        let mut child = self.command_that_asks_for_a_login().spawn().unwrap();
        let mut stdin = child.stdin.take().unwrap();
        stdin.write_all(input.as_bytes()).unwrap();
        AskingOfTheProgram {
            input: Some(stdin),
            output: BufReader::new(child.stdout.take().unwrap()),
            child,
            lines: Vec::new(),
        }
    }

    fn asks_for_the_login_of(&self, page: &str) -> AskingOfTheProgram {
        self.asks_with_the_input(&format!("{{\"page\":\"{page}\"}}\n"))
    }

    fn answer_at(&self, page: &str, plaintext: String) {
        self.server.until_an_approval_of(&[page]);
        self.server.with(move |kept| kept.answer_with(&plaintext));
    }

    fn is_given_the_login(&self) -> EndedAsking {
        let asking = self.asks_for_the_login_of(PAGE);
        self.answer_at(PAGE, answer_with_the_login_at(PAGE));
        let ended = asking.ended();
        assert_eq!(ended.status, Some(0));
        ended
    }

    fn output_of(&self, act: &[&str]) -> Output {
        command_of_the_part_at(&self.program, &self.home, act)
            .output()
            .unwrap()
    }

    fn lines_of_the_record(&self) -> usize {
        fs::read_to_string(self.home.record_file())
            .unwrap_or_default()
            .lines()
            .count()
    }

    fn count_of_withdrawals(&self) -> usize {
        self.server.count_of("DELETE")
    }
}

#[test]
fn an_asking_writes_its_event_and_its_login_to_its_output_and_nothing_to_its_errors() {
    let mac = Mac::new();

    let ended = mac.is_given_the_login();

    assert_eq!(ended.lines, [EVENT_OF_THE_APPROVAL, LINE_WITH_THE_LOGIN]);
    assert_eq!(ended.errors, "");
}

#[test]
fn an_asking_beside_a_run_writes_that_it_waits_for_its_turn_and_then_for_its_approval() {
    let mac = Mac::new();
    let run = mac.starts(&["first"]);
    mac.server.until_an_approval_of(&["first"]);
    let mut asking = mac.asks_for_the_login_of(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);

    mac.press_yes_at(&["first"]);
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));

    assert_eq!(run.output().status.code(), Some(0));
    assert_eq!(
        asking.ended().lines,
        [
            EVENT_OF_THE_TURN,
            EVENT_OF_THE_APPROVAL,
            LINE_WITH_THE_LOGIN
        ]
    );
}

#[test]
fn an_asking_that_is_refused_writes_its_reason_and_ends_with_1() {
    let mac = Mac::new();
    let asking = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);

    mac.server.with(Kept::refuse);

    let ended = asking.ended();
    assert_eq!(ended.status, Some(1));
    let last_line = line_with_the_error("device-refused", "승인이 거절됐어요");
    assert_eq!(ended.lines, [EVENT_OF_THE_APPROVAL, last_line.as_str()]);
    assert_eq!(ended.errors, "");
}

#[test]
fn an_input_that_holds_no_origin_ends_the_command_with_2() {
    let mac = Mac::new();
    let of_pages = [
        "https://shop.example.com/",
        "https://shop.example.com:443",
        "https://SHOP.example.com",
        "https://person@shop.example.com",
        "http://shop.example.com",
        "chrome://settings",
    ]
    .map(|page| format!("{{\"page\":\"{page}\"}}\n"));
    let others = ["", "no JSON\n", "{}\n"].map(str::to_owned);
    for input in others.into_iter().chain(of_pages) {
        let mut asking = mac.asks_with_the_input(&input);
        if input.is_empty() {
            asking.end_its_input();
        }

        let ended = asking.ended();

        assert_eq!(ended.status, Some(STATUS_OF_NO_ORIGIN), "{input}");
        assert_eq!(ended.lines, Vec::<String>::new(), "{input}");
    }
    assert_eq!(mac.lines_of_the_record(), 0);
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn a_page_as_an_argument_ends_the_command_with_2_before_it_reads_its_input() {
    let mac = Mac::new();
    let mut child = command_of_the_program_at(&mac.program, &mac.home, &["login", "ask", PAGE])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let input_that_stays_open = child.stdin.take().unwrap();

    let output = child.wait_with_output().unwrap();

    drop(input_that_stays_open);
    assert_eq!(output.status.code(), Some(STATUS_OF_NO_ORIGIN));
    assert_eq!(output.stdout, Vec::<u8>::new());
    assert_eq!(mac.lines_of_the_record(), 0);
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn a_page_of_the_own_computer_is_asked_for() {
    let mac = Mac::new();
    for page in [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://[::1]:3000",
    ] {
        let mut asking = mac.asks_for_the_login_of(page);
        mac.server.until_an_approval_of(&[page]);

        asking.end_its_input();
        asking.assert_it_ends_without_a_last_line();
    }
}

#[test]
fn the_end_of_the_input_and_each_signal_withdraw_an_asking_that_waits_for_its_approval() {
    let mac = Mac::new();
    for (count, signal) in [None, Some("-INT"), Some("-TERM"), Some("-HUP")]
        .into_iter()
        .enumerate()
    {
        let mut asking = mac.asks_for_the_login_of(PAGE);
        mac.server.until_an_approval_of(&[PAGE]);
        when(|| mac.server.count_of("GET") > count);

        match signal {
            Some(signal) => asking.send_the(signal),
            None => asking.end_its_input(),
        }

        asking.assert_it_ends_without_a_last_line();
        assert_eq!(mac.count_of_withdrawals(), count + 1, "{signal:?}");
        assert_eq!(mac.server.names_that_wait(), Vec::<String>::new());
    }
}

#[test]
fn the_end_of_the_input_ends_an_asking_that_waits_for_its_turn_and_leaves_the_run() {
    let mac = Mac::new();
    let run = mac.starts(&["first"]);
    mac.server.until_an_approval_of(&["first"]);
    let mut asking = mac.asks_for_the_login_of(PAGE);
    asking.until_it_told(EVENT_OF_THE_TURN);

    asking.end_its_input();

    asking.assert_it_ends_without_a_last_line();
    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(mac.server.names_that_wait(), ["first"]);
    mac.press_yes_at(&["first"]);
    assert_eq!(run.output().status.code(), Some(0));
}

#[test]
fn the_asking_after_one_that_was_killed_withdraws_the_approval_of_that_one() {
    let mac = Mac::new();
    let killed = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    killed.send_the("-KILL");
    assert_eq!(killed.ended().status, None);

    let mut asking = mac.asks_for_the_login_of(PAGE);
    when(|| mac.server.with(|kept| kept.approvals.len()) == 2);

    let states: Vec<_> = mac.server.with(|kept| {
        kept.approvals
            .iter()
            .map(|approval| (approval.is_withdrawn, approval.state.clone()))
            .collect()
    });
    assert_eq!(
        states,
        [
            (true, StateOfAnApproval::Ended),
            (false, StateOfAnApproval::Waits)
        ]
    );
    asking.end_its_input();
    asking.assert_it_ends_without_a_last_line();
}

#[test]
fn an_asking_asks_for_the_state_every_2_seconds_and_removes_its_answer_once() {
    let mac = Mac::new();
    let asking = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);

    thread::sleep(Duration::from_secs(60));
    let questions_before_the_answer = mac.server.count_of("GET");
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));

    assert_eq!(asking.ended().status, Some(0));
    assert_eq!(
        ["POST", "DELETE"].map(|method| mac.server.count_of(method)),
        [1, 1]
    );
    assert!(
        (28..=31).contains(&questions_before_the_answer),
        "{questions_before_the_answer}"
    );
    let statuses = mac.server.with(|kept| {
        let statuses = kept.received.iter().filter_map(|received| received.status);
        statuses.collect::<Vec<_>>()
    });
    assert!(statuses.iter().all(|status| [200, 201].contains(status)));
}

#[test]
fn an_asking_that_fails_names_the_settings_file_in_its_errors_alone() {
    let mac = Mac::new();
    fs::write(mac.home.settings_file(), "no JSON").unwrap();

    let ended = mac.asks_for_the_login_of(PAGE).ended();

    assert_eq!(ended.status, Some(1));
    let last_line = line_with_the_error("failed", "계정을 받지 못했어요. 다시 눌러 주세요");
    assert_eq!(ended.lines, [last_line]);
    assert!(ended.errors.contains("설정 파일 vault-key.json"));
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn the_state_says_that_the_keys_are_closed_and_nothing_of_a_held_login() {
    let mac = Mac::new();
    let of_no_process = mac.output_of(&["state"]);
    mac.is_given_the_login();

    let of_a_held_login = mac.output_of(&["state"]);

    assert_eq!(of_a_held_login.status.code(), Some(3));
    assert_eq!(of_a_held_login, of_no_process);
}

#[test]
fn a_code_that_opens_the_keys_takes_a_held_login_away() {
    let mac = Mac::new();
    mac.is_given_the_login();

    let (holding, _line) = holding_by_the_program_at(&mac.program, &mac.home);

    assert_eq!(mac.output_of(&["state"]).status.code(), Some(0));
    let mut asking = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    asking.end_its_input();
    asking.assert_it_ends_without_a_last_line();
    drop(holding);
}

fn answers_of_the_process_beside_a_held_login(mac: &Mac) -> String {
    let lines = [
        r#"{"ask":"run-without-a-person","names":{"name":"first","then":[],"environment":null},"program":null}"#,
        r#"{"ask":"state-of-each-key"}"#,
        r#"{"ask":"state-of-keys"}"#,
        r#"{"ask":"state"}"#,
        r#"{"ask":"give","name":"first"}"#,
        r#"{"ask":"take-keys","keys":[]}"#,
        r#"{"ask":"give-login","page":"https://pay.shop.example.com"}"#,
        r#"{"ask":"close"}"#,
    ];
    lines
        .map(|line| {
            let mut connection = BufReader::new(UnixStream::connect(mac.home.socket()).unwrap());
            text_of_the_answer_to(&mut connection, line)
        })
        .concat()
}

fn write_down_what_the_presence_is_started_with(mac: &Mac) {
    write_a_program(
        &mac.home.folder.join("vault-key-presence"),
        &format!(
            "{{ echo \"$@\"; env; }} >> '{}'\nexec '{}' \"$@\"",
            mac.home.folder.join("starts-of-the-presence").display(),
            presence_of_the_tests().display()
        ),
    );
}

#[test]
fn neither_a_file_nor_an_argument_nor_another_output_holds_a_part_of_a_login() {
    let mac = Mac::new();
    write_down_what_the_presence_is_started_with(&mac);
    let mut texts = Vec::new();
    let of_another_site = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    texts.push(mac.arguments_and_variables_of(&of_another_site.child.id().to_string()));
    mac.answer_at(PAGE, answer_with_the_login_at("https://bank.example.com"));
    let ended = of_another_site.ended();
    texts.extend(ended.lines);
    texts.push(ended.errors);
    let given = mac.is_given_the_login();
    let held = mac.asks_for_the_login_of(PAGE).ended();
    for ended in [given, held] {
        let (last_line, before_it) = ended.lines.split_last().unwrap();
        assert_eq!(last_line, LINE_WITH_THE_LOGIN);
        texts.extend(before_it.iter().cloned());
        texts.push(ended.errors);
    }
    texts.push(mac.arguments_and_variables_of_the_process_that_holds_the_keys());
    for act in ["state", "record"] {
        let output = mac.output_of(&[act]);
        texts.push(String::from_utf8_lossy(&output.stdout).into_owned());
        texts.push(error_of(&output));
    }
    texts.push(answers_of_the_process_beside_a_held_login(&mac));
    texts.push(text_of_the_files_in(mac.home.folder.join("Library")));
    texts.push(fs::read_to_string(mac.home.folder.join("starts-of-the-presence")).unwrap());
    let answers = mac.server.with(|kept| {
        kept.approvals
            .iter()
            .filter_map(|approval| approval.answered_with.clone())
            .collect::<Vec<_>>()
    });

    let texts = texts.join("\n");

    assert_eq!(answers.len(), 2);
    for expected in [PAGE, "HOME=", "answer-not-opened", "no-login-held"] {
        assert!(texts.contains(expected), "{expected}");
    }
    let found: Vec<String> = parts_of_the_secrets(PASSWORD_OF_THE_LOGIN.to_owned(), &answers)
        .into_iter()
        .chain([USER_NAME.to_owned()])
        .filter(|part| texts.contains(part))
        .collect();
    assert_eq!(found, Vec::<String>::new());
}
