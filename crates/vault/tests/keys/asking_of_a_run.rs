#![cfg(test)]

use crate::asking_device::{asking_device, connect_the_commands, presence_of_the_tests};
use crate::commands::{command_of_vault_key, error_of, text_of, vault_key, Started};
use crate::device_that_answers::{
    key_from_a_device, value_from_a_device, vault_of_a_device, vault_of_the_mac, AN_ADDRESS,
    LINE_OF_ANOTHER_RUN, LINE_OF_THE_SERVER,
};
use crate::home::Home;
use crate::permissions_that_are_kept::is_of_a_look;
use crate::process_of_the_keys::{answer_to_a_line, when};
use crate::server_of_approvals::{Kept, ServerOfTheTests, StateOfAnApproval};
use crate::service_with_a_certificate::ServiceWithACertificate;
use crate::world::{entries_of, parts_of_8_characters};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::escapes::hex_of;

const MOST_TIME_OF_A_CUT_RUN: Duration = Duration::from_secs(5);
const TIME_OF_THE_COUNTED_QUESTIONS: Duration = Duration::from_secs(60);
const START_OF_THE_LINE_THAT_WAITS: &str = "first, second의 승인을 기다립니다.";

pub struct Mac {
    pub server: ServerOfTheTests,
    pub home: Home,
}

pub struct RunOfTheProgram {
    run: Started,
    started: PathBuf,
}

impl RunOfTheProgram {
    fn send_the(&self, signal: &str) {
        let status = Command::new("kill")
            .args([signal, &self.run.child.id().to_string()])
            .status()
            .unwrap();
        assert!(status.success());
    }

    pub fn output(mut self) -> Output {
        let child = &mut self.run.child;
        let mut output = Output {
            status: child.wait().unwrap(),
            stdout: Vec::new(),
            stderr: Vec::new(),
        };
        let mut stdout = child.stdout.take().unwrap();
        stdout.read_to_end(&mut output.stdout).unwrap();
        let mut stderr = child.stderr.take().unwrap();
        stderr.read_to_end(&mut output.stderr).unwrap();
        output
    }

    fn assert_it_ends_without_its_command(self) {
        let signaled_at = Instant::now();
        let started = self.started.clone();
        let output = self.output();
        assert_eq!(output.status.code(), Some(1), "{}", error_of(&output));
        assert!(signaled_at.elapsed() < MOST_TIME_OF_A_CUT_RUN);
        assert!(!started.exists());
    }
}

impl Mac {
    pub fn new() -> Self {
        let home = Home::with_a_vault();
        home.world
            .write_vault(&entries_of(&vault_of_the_mac(AN_ADDRESS)));
        home.starts_as_its_helper(&format!(
            "exec '{}' \"$@\"",
            presence_of_the_tests().display()
        ));
        let server = ServerOfTheTests::with_the_clock(SystemTime::now);
        connect_the_commands(&home.connection_file(), &server.address());
        Self { server, home }
    }

    fn command_of_a_run(&self, words: &[&str]) -> (Command, PathBuf) {
        let started = self
            .home
            .folder
            .join(format!("started-{}", words.join("-")));
        let of_the_command = started.display().to_string();
        let command = ["ADDRESS", "TOKEN", "--", "/usr/bin/touch", &of_the_command];
        let act = [&["run"], words, &command].concat();
        let mut command = command_of_vault_key(&self.home, &act);
        command.stdout(Stdio::piped()).stderr(Stdio::piped());
        (command, started)
    }

    pub fn starts(&self, words: &[&str]) -> RunOfTheProgram {
        let (mut command, started) = self.command_of_a_run(words);
        RunOfTheProgram {
            run: Started {
                child: command.spawn().unwrap(),
            },
            started,
        }
    }

    pub fn press_yes_at(&self, names: &[&str]) {
        self.server.until_an_approval_of(names);
        self.server.answer_from_the(vault_of_a_device(AN_ADDRESS));
    }

    fn times_of_the_questions_for_the_state(&self) -> Vec<Instant> {
        self.server.with(|kept| {
            kept.received
                .iter()
                .filter(|received| {
                    received.request.method == "GET" && !is_of_a_look(&received.request)
                })
                .map(|received| received.at)
                .collect()
        })
    }
}

#[test]
fn a_run_writes_its_line_to_its_standard_error_and_nothing_to_its_output() {
    let mac = Mac::new();
    let run = mac.starts(&["first", "--then", "second"]);
    let started = run.started.clone();

    mac.press_yes_at(&["first", "second"]);

    let output = run.output();
    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(started.exists());
    assert_eq!(output.stdout, Vec::<u8>::new());
    let errors = error_of(&output);
    assert_eq!(errors.lines().count(), 1, "{errors}");
    assert!(errors.starts_with(START_OF_THE_LINE_THAT_WAITS));
}

#[test]
fn a_run_of_an_allowed_key_starts_its_command_and_writes_nothing_of_the_key() {
    let mac = Mac::new();
    mac.server.allow(key_from_a_device("first", AN_ADDRESS));
    let run = mac.starts(&["first"]);
    let started = run.started.clone();

    let output = run.output();

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(started.exists());
    assert_eq!(mac.server.count_of("POST"), 0);
    assert_eq!(
        [output.stdout, output.stderr],
        [const { Vec::<u8>::new() }; 2]
    );
    let files = text_of_the_files_in(mac.home.folder.join("Library"));
    assert!(files.contains("first"));
    let found: Vec<String> = parts_of_the_secrets(value_from_a_device("first"), &[])
        .into_iter()
        .filter(|part| files.contains(part))
        .collect();
    assert_eq!(found, Vec::<String>::new());
}

#[test]
fn each_signal_withdraws_the_approval_of_a_run_that_waits_and_ends_it_with_1() {
    let mac = Mac::new();
    for (count, signal) in ["-INT", "-TERM", "-HUP"].into_iter().enumerate() {
        let run = mac.starts(&["first"]);
        mac.server.until_an_approval_of(&["first"]);

        run.send_the(signal);
        run.assert_it_ends_without_its_command();

        assert_eq!(mac.server.count_of("DELETE"), count + 1, "{signal}");
        assert_eq!(mac.server.names_that_wait(), Vec::<String>::new());
    }
}

#[test]
fn each_signal_ends_a_run_that_waits_for_another_one_which_goes_on() {
    let mac = Mac::new();
    let first = mac.starts(&["first"]);
    mac.server.until_an_approval_of(&["first"]);
    for signal in ["-INT", "-TERM", "-HUP"] {
        let mut second = mac.starts(&["second"]);
        let mut errors = BufReader::new(second.run.child.stderr.take().unwrap());
        let mut line = String::new();
        errors.read_line(&mut line).unwrap();
        assert_eq!(line.trim_end(), LINE_OF_ANOTHER_RUN);
        second.run.child.stderr = Some(errors.into_inner());

        second.send_the(signal);
        second.assert_it_ends_without_its_command();
    }

    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(mac.server.count_of("DELETE"), 0);
    let state = mac.server.with(|kept| kept.approvals[0].state.clone());
    assert_eq!(state, StateOfAnApproval::Waits);
    first.send_the("-INT");
    first.assert_it_ends_without_its_command();
}

#[test]
fn the_run_after_one_that_was_killed_withdraws_the_approval_of_that_one() {
    let mac = Mac::new();
    let killed = mac.starts(&["first"]);
    mac.server.until_an_approval_of(&["first"]);
    drop(killed);

    let run = mac.starts(&["second"]);
    let started = run.started.clone();
    mac.press_yes_at(&["second"]);

    assert_eq!(run.output().status.code(), Some(0));
    assert!(started.exists());
    let nonces = mac.server.with(|kept| {
        assert!(kept.approvals[0].is_withdrawn);
        [0, 1].map(|place: usize| kept.approvals[place].question().nonce)
    });
    assert_ne!(nonces[0], nonces[1]);
}

#[test]
fn a_run_asks_for_the_state_every_2_seconds() {
    let mac = Mac::new();
    let run = mac.starts(&["first"]);
    when(|| mac.times_of_the_questions_for_the_state().len() == 1);

    thread::sleep(TIME_OF_THE_COUNTED_QUESTIONS);

    let times = mac.times_of_the_questions_for_the_state();
    let after_the_first = times[1..]
        .iter()
        .filter(|at| at.duration_since(times[0]) <= TIME_OF_THE_COUNTED_QUESTIONS)
        .count();
    assert!((28..=31).contains(&after_the_first), "{after_the_first}");
    run.send_the("-INT");
    run.assert_it_ends_without_its_command();
}

#[test]
fn a_run_sends_its_requests_to_the_server_of_its_connection_alone() {
    let mac = Mac::new();
    let other = ServerOfTheTests::with_the_clock(SystemTime::now);
    let run = mac.starts(&["first"]);
    mac.press_yes_at(&["first"]);
    assert_eq!(run.output().status.code(), Some(0));
    let requests = mac.server.requests();
    connect_the_commands(&mac.home.connection_file(), &other.address());

    let run = mac.starts(&["second"]);
    other.until_an_approval_of(&["second"]);
    other.answer_from_the(vault_of_a_device(AN_ADDRESS));

    assert_eq!(run.output().status.code(), Some(0));
    for method in ["POST", "GET", "DELETE"] {
        assert_ne!(other.count_of(method), 0, "{method}");
    }
    assert_eq!(mac.server.requests(), requests);
}

#[test]
fn a_run_uses_no_proxy_and_no_certificate_of_its_environment() {
    let mac = Mac::new();
    let server = ServiceWithACertificate::new();
    connect_the_commands(&mac.home.connection_file(), &server.address());
    let certificates = mac.home.folder.join("certificates");
    fs::create_dir(&certificates).unwrap();
    let certificate = certificates.join("of-the-test.pem");
    fs::write(&certificate, &server.pem).unwrap();
    let proxy = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    proxy.set_nonblocking(true).unwrap();
    let address_of_the_proxy = format!("http://{}", proxy.local_addr().unwrap());
    let (mut command, _started) = mac.command_of_a_run(&["first"]);
    for variable in ["HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"] {
        command.env(variable, &address_of_the_proxy);
    }

    let output = command
        .env("SSL_CERT_FILE", certificate)
        .env("SSL_CERT_DIR", certificates)
        .output()
        .unwrap();

    assert!(error_of(&output).starts_with(LINE_OF_THE_SERVER));
    assert!(proxy.accept().is_err());
    assert_eq!(server.authorizations_that_came(), Vec::<String>::new());
}

pub fn parts_of_the_secrets(given: String, answers: &[Vec<u8>]) -> Vec<String> {
    let key = URL_SAFE_NO_PAD
        .decode(asking_device().key_of_the_questions)
        .unwrap();
    [
        STANDARD.encode(&key),
        URL_SAFE_NO_PAD.encode(&key),
        hex_of(&key),
        given,
    ]
    .into_iter()
    .chain(answers.iter().map(|answer| URL_SAFE_NO_PAD.encode(answer)))
    .flat_map(|secret| parts_of_8_characters(&secret))
    .collect()
}

fn answers_of_the_process(mac: &Mac) -> String {
    let lines = [
        r#"{"ask":"run-without-a-person","names":{"name":"first","then":[],"environment":null},"program":null}"#,
        r#"{"ask":"state-of-each-key"}"#,
        r#"{"ask":"state-of-keys"}"#,
        r#"{"ask":"state"}"#,
        r#"{"ask":"give","name":"first"}"#,
        r#"{"ask":"take-keys","keys":[]}"#,
        r#"{"ask":"close"}"#,
    ];
    lines
        .map(|line| {
            let mut connection = mac.home.connect();
            format!("{:?}", answer_to_a_line(&mut connection, line))
        })
        .join("\n")
}

pub fn text_of_the_files_in(folder: PathBuf) -> String {
    let mut folders = vec![folder];
    let mut texts = Vec::new();
    while let Some(folder) = folders.pop() {
        for entry in fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                folders.push(path);
            } else if path.is_file() {
                texts.push(text_of(&fs::read(path).unwrap()));
            }
        }
    }
    texts.join("\n")
}

#[test]
fn neither_the_output_nor_a_file_nor_an_answer_of_the_process_holds_a_secret_of_an_answer() {
    let mac = Mac::new();
    let mut written = Vec::new();
    let of_the_answers: [fn(&mut Kept); 2] =
        [|kept| kept.answer_with("no answer to it"), Kept::refuse];
    let given = mac.starts(&["first"]);
    mac.press_yes_at(&["first"]);
    written.push(given.output());
    for act in ["state", "record"] {
        written.push(vault_key(&mac.home, &[act]));
    }
    let answers = answers_of_the_process(&mac);
    for answer in of_the_answers {
        let run = mac.starts(&["first"]);
        mac.server.until_an_approval_of(&["first"]);
        mac.server.with(answer);
        written.push(run.output());
    }

    let statuses: Vec<_> = written.iter().map(|output| output.status.code()).collect();
    assert_eq!(statuses, [Some(0), Some(0), Some(0), Some(1), Some(1)]);
    let given = mac.server.with(|kept| {
        kept.approvals
            .iter()
            .filter_map(|approval| approval.answered_with.clone())
            .collect::<Vec<_>>()
    });
    assert_eq!(given.len(), 2);
    let texts = written
        .iter()
        .map(|output| format!("{}{}", text_of(&output.stdout), error_of(output)))
        .chain([
            answers,
            text_of_the_files_in(mac.home.folder.join("Library")),
        ])
        .collect::<Vec<_>>()
        .join("\n");
    assert!(texts.contains("first"));
    let found: Vec<String> = parts_of_the_secrets(value_from_a_device("first"), &given)
        .into_iter()
        .filter(|part| texts.contains(part))
        .collect();
    assert_eq!(found, Vec::<String>::new());
}
