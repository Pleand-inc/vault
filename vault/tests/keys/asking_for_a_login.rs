#![cfg(test)]

use crate::asking_device::{asking_device, connect_the_commands, presence_of_the_tests};
use crate::asking_of_a_run::{parts_of_the_secrets, text_of_the_files_in, Mac};
use crate::commands::{
    command_of_the_part, command_of_the_program_at, error_of, text_of, vault_key, Started,
};
use crate::device_that_answers::{
    answer_with_the_login_at, line_with_the_error, EVENT_OF_THE_APPROVAL, EVENT_OF_THE_TURN,
    LINE_WITH_THE_LOGIN, PAGE, PASSWORD_OF_THE_LOGIN, USER_NAME,
};
use crate::host_that_is_asked::HostThatIsAsked;
use crate::ports::free_port;
use crate::process_of_the_keys::{text_of_the_answer_to, when};
use crate::server_of_approvals::{Done, Kept, Reply, ServerOfTheTests, StateOfAnApproval};
use crate::service_with_a_certificate::ServiceWithACertificate;
use crate::written_program::write_a_program;
use serde::Deserialize;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{ChildStdin, ChildStdout, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

const MOST_TIME_OF_A_WITHDRAWAL: Duration = Duration::from_secs(5);
const TIME_OF_THE_REDIRECTS: Duration = Duration::from_secs(10);
const STATUS_OF_NO_ORIGIN: i32 = 2;

struct AskingOfTheProgram {
    asking: Started,
    input: Option<ChildStdin>,
    output: BufReader<ChildStdout>,
    lines: Vec<String>,
}

struct EndedAsking {
    status: Option<i32>,
    lines: Vec<String>,
    errors: String,
}

impl AskingOfTheProgram {
    fn until_it_told(&mut self, event: &str) {
        while self.lines.last().is_none_or(|line| line != event) {
            let mut line = String::new();
            assert_ne!(self.output.read_line(&mut line).unwrap(), 0, "{event}");
            self.lines.push(line.trim_end().to_owned());
        }
    }

    fn process(&self) -> String {
        self.asking.child.id().to_string()
    }

    fn send_the(&self, signal: &str) {
        let status = Command::new("kill")
            .args([signal, &self.process()])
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
        let mut stderr = self.asking.child.stderr.take().unwrap();
        stderr.read_to_string(&mut errors).unwrap();
        self.lines.extend(rest.lines().map(str::to_owned));
        EndedAsking {
            status: self.asking.child.wait().unwrap().code(),
            lines: self.lines,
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
            text_of(&words).replace('\0', " ")
        })
        .concat()
}

fn arguments_and_variables_that_ps_gives_of(process: &str) -> String {
    let output = Command::new("ps")
        .args(["-E", "-ww", "-o", "command=", "-p", process])
        .output()
        .unwrap();
    text_of(&output.stdout)
}

impl Mac {
    fn arguments_and_variables_of(&self, process: &str) -> String {
        let text = if cfg!(target_os = "linux") {
            arguments_and_variables_in_proc_of(process)
        } else {
            arguments_and_variables_that_ps_gives_of(process)
        };
        let vault = self.home.vault().display().to_string();
        let home = format!("HOME={}", self.home.folder.display());
        let program = text.split(' ').next().unwrap();
        let is_of_vault = [
            vault.clone(),
            self.file_that_vault_was().display().to_string(),
        ]
        .iter()
        .any(|file| program.ends_with(file));
        assert!(is_of_vault, "no arguments of {vault}");
        assert!(text.contains(&home), "no variables of {vault}");
        text
    }

    fn arguments_and_variables_of_the_process_that_holds_the_keys(&self) -> String {
        let output = Command::new("pgrep")
            .args([
                "-f",
                &format!("{}/[a-z-]*vault part agent", self.home.folder.display()),
            ])
            .output()
            .unwrap();
        let found = text_of(&output.stdout);
        assert_eq!(found.lines().count(), 1);
        self.arguments_and_variables_of(found.trim())
    }

    fn folder_of_the_temporary_files(&self) -> PathBuf {
        self.home.folder.join("temporary")
    }

    fn starts_of_the_helper(&self) -> PathBuf {
        self.home.folder.join("starts-of-the-helper")
    }

    fn asks_with_the_words_and_the_input(&self, words: &[&str], input: &str) -> AskingOfTheProgram {
        self.asks_by(command_of_the_part(&self.home, words), input)
    }

    fn asks_by(&self, mut command: Command, input: &str) -> AskingOfTheProgram {
        let temporary = self.folder_of_the_temporary_files();
        fs::create_dir_all(&temporary).unwrap();
        let mut child = command
            .env("TMPDIR", temporary)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let mut stdin = child.stdin.take().unwrap();
        stdin.write_all(input.as_bytes()).unwrap();
        AskingOfTheProgram {
            input: Some(stdin),
            output: BufReader::new(child.stdout.take().unwrap()),
            asking: Started { child },
            lines: Vec::new(),
        }
    }

    fn asks_with_the_input(&self, input: &str) -> AskingOfTheProgram {
        self.asks_with_the_words_and_the_input(&["login", "ask"], input)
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

    fn lines_of_the_record(&self) -> usize {
        fs::read_to_string(self.home.record_file())
            .unwrap_or_default()
            .lines()
            .count()
    }

    fn count_of_withdrawals(&self) -> usize {
        self.server.count_of("DELETE")
    }

    fn writes_down_what_its_helper_is_started_with(&self) {
        self.home.starts_as_its_helper(&format!(
            "{{ echo \"$@\"; env; }} >> '{starts}'\n'{presence}' \"$@\" 2>> '{starts}'",
            starts = self.starts_of_the_helper().display(),
            presence = presence_of_the_tests().display()
        ));
    }

    fn file_that_vault_was(&self) -> PathBuf {
        self.home.folder.join("moved-vault")
    }

    fn starts_of_vault(&self) -> PathBuf {
        self.home.folder.join("starts-of-vault")
    }

    fn host_whose_programs_write_down_what_they_are_started_with(&self) -> HostThatIsAsked {
        let temporary = self.folder_of_the_temporary_files();
        fs::create_dir_all(&temporary).unwrap();
        let mut command = command_of_the_program_at(&self.home.vault(), &self.home, &[]);
        let mut host = HostThatIsAsked::started_by(command.env("TMPDIR", temporary));
        assert!(host
            .answer_to(r#"{"type":"ping"}"#)
            .contains(r#""ok":true"#));
        fs::rename(self.home.vault(), self.file_that_vault_was()).unwrap();
        write_a_program(
            &self.home.vault(),
            &format!(
                "{{ echo started \"$@\"; env; }} >> '{starts}'\nexec '{vault}' \"$@\" 2>> '{starts}'",
                starts = self.starts_of_vault().display(),
                vault = self.file_that_vault_was().display()
            ),
        );
        host
    }

    fn parts_that_the_host_started(&self) -> Vec<String> {
        fs::read_to_string(self.starts_of_vault())
            .unwrap()
            .lines()
            .filter_map(|line| line.strip_prefix("started "))
            .map(str::to_owned)
            .collect()
    }

    fn starts_the_process_that_holds_the_keys_with_a_login_of_another_site(&self) -> Started {
        let holding = Started {
            child: command_of_the_part(&self.home, &["agent"])
                .stdout(Stdio::null())
                .stderr(Stdio::piped())
                .spawn()
                .unwrap(),
        };
        when(|| self.home.has_a_process_that_holds_the_keys());
        let mut connection = BufReader::new(UnixStream::connect(self.home.socket()).unwrap());
        let taken = text_of_the_answer_to(
            &mut connection,
            &format!(
                r#"{{"ask":"take-login","page":"{site}","login":{{"url":"{site}","username":null,"password":"of another site"}},"minutes":15,"device":"{device}"}}"#,
                site = "https://wiki.example.org",
                device = asking_device().device
            ),
        );
        assert_eq!(taken, "{\"answer\":\"login-held\"}\n");
        holding
    }
}

const ASKED_BY_THE_EXTENSION: &str =
    r#"{"id":7,"type":"login-ask","page":"https://shop.example.com"}"#;
const ANSWER_WITH_THE_LOGIN: &str =
    r#"{"id":7,"ok":true,"username":"main@shop.example.com","password":"password of 본점 5ecret"}"#;
const STATUS_OF_THE_CONNECTION: &str = r#"{"type":"asking-device-status"}"#;

fn messages_until_the_answer(host: &mut HostThatIsAsked) -> Vec<String> {
    let mut messages = vec![host.next_message()];
    while !messages.last().unwrap().contains(r#""id":7"#) {
        messages.push(host.next_message());
    }
    messages
}

fn assert_no_text_holds_a_part_of_a_login((mac, texts): (&Mac, &[String])) {
    let answers = mac.server.with(|kept| {
        kept.approvals
            .iter()
            .filter_map(|approval| approval.answered_with.clone())
            .collect::<Vec<_>>()
    });
    assert_eq!(answers.len(), 2);
    let texts = texts.join("\n");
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
        assert_eq!(ended.errors.lines().count(), 1, "{input}");
        assert!(!ended.errors.contains("part"), "{input}: {}", ended.errors);
    }
    assert_eq!(mac.lines_of_the_record(), 0);
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn a_page_as_an_argument_ends_the_command_with_2_before_it_reads_its_input() {
    let mac = Mac::new();

    let ended = mac
        .asks_with_the_words_and_the_input(&["login", "ask", PAGE], "")
        .ended();

    assert_eq!(ended.status, Some(STATUS_OF_NO_ORIGIN));
    assert_eq!(ended.lines, Vec::<String>::new());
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

fn redirects_its_questions_for_a_while_to(server: &ServerOfTheTests, other: &ServerOfTheTests) {
    let location = format!("{}/api/approvals", other.address());
    let until = Instant::now() + TIME_OF_THE_REDIRECTS;
    server.with(move |kept| {
        kept.does = Box::new(move |kept, request, address| {
            let is_redirected = request.method == "GET" && Instant::now() < until;
            let reply = if is_redirected {
                Reply {
                    headers: vec![(String::from("location"), location.clone())],
                    ..Reply::of(307, "")
                }
            } else {
                kept.reply_to(request, address)
            };
            Some(Done {
                reply: Some(reply),
                after: Duration::ZERO,
                keeps_the_connection: true,
            })
        });
    });
}

#[test]
fn an_asking_speaks_to_the_server_of_its_connection_and_to_no_proxy_and_no_other_server() {
    let mac = Mac::new();
    let other = ServerOfTheTests::with_the_clock(SystemTime::now);
    let proxy = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    proxy.set_nonblocking(true).unwrap();
    let address_of_the_proxy = format!("http://{}", proxy.local_addr().unwrap());
    let mut command = command_of_the_part(&mac.home, &["login", "ask"]);
    for variable in ["HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"] {
        command.env(variable, &address_of_the_proxy);
    }
    redirects_its_questions_for_a_while_to(&mac.server, &other);

    let asking = mac.asks_by(command, &format!("{{\"page\":\"{PAGE}\"}}\n"));
    mac.server.until_an_approval_of(&[PAGE]);
    thread::sleep(TIME_OF_THE_REDIRECTS);
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));
    let ended = asking.ended();

    assert_eq!(ended.lines, [EVENT_OF_THE_APPROVAL, LINE_WITH_THE_LOGIN]);
    let redirected = mac.server.with(|kept| {
        let statuses = kept.received.iter().filter_map(|received| received.status);
        statuses.filter(|status| *status == 307).count()
    });
    assert!(redirected > 1, "{redirected}");
    assert_eq!(other.requests(), Vec::<String>::new());
    assert!(proxy.accept().is_err());
}

#[test]
fn an_asking_trusts_no_certificate_that_its_variables_alone_name() {
    let mac = Mac::new();
    let server = ServiceWithACertificate::new();
    connect_the_commands(&mac.home.connection_file(), &server.address());
    let certificates = mac.home.folder.join("certificates");
    fs::create_dir(&certificates).unwrap();
    let certificate = certificates.join("of-the-test.pem");
    fs::write(&certificate, &server.pem).unwrap();
    let mut command = command_of_the_part(&mac.home, &["login", "ask"]);
    command
        .env("SSL_CERT_FILE", certificate)
        .env("SSL_CERT_DIR", certificates);

    let ended = mac
        .asks_by(command, &format!("{{\"page\":\"{PAGE}\"}}\n"))
        .ended();

    assert_eq!(ended.status, Some(1));
    let last_line = ended.lines.last().unwrap();
    assert!(last_line.contains("server-not-reached"), "{last_line}");
    assert_eq!(server.authorizations_that_came(), Vec::<String>::new());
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
    assert_eq!(ended.errors.lines().count(), 1, "{}", ended.errors);
    let without_the_file = ended.errors.replace("vault-key.json", "");
    assert!(!without_the_file.contains("vault-key"), "{}", ended.errors);
    assert_eq!(mac.server.requests(), Vec::<String>::new());
}

#[test]
fn the_state_says_that_the_keys_are_closed_and_nothing_of_a_held_login() {
    let mac = Mac::new();
    let of_no_process = vault_key(&mac.home, &["state"]);
    mac.is_given_the_login();

    let of_a_held_login = vault_key(&mac.home, &["state"]);

    assert_eq!(of_a_held_login.status.code(), Some(3));
    assert_eq!(of_a_held_login, of_no_process);
}

#[test]
fn a_hold_beside_a_held_login_opens_the_keys_and_the_next_asking_adds_an_approval() {
    let mac = Mac::new();
    mac.is_given_the_login();
    let of_the_held_login = mac.asks_for_the_login_of(PAGE).ended();
    let approvals_before = mac.server.count_of("POST");

    let holding = mac.home.holds_its_keys();
    let keys_are_open = mac.home.keys_are_open();
    let after = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    mac.server.with(Kept::refuse);

    assert_eq!(of_the_held_login.lines, [LINE_WITH_THE_LOGIN]);
    assert_eq!(approvals_before, 1);
    assert_eq!(holding.errors(), "");
    assert!(keys_are_open);
    assert_eq!(after.ended().status, Some(1));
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

#[test]
fn neither_a_file_nor_an_argument_nor_another_output_holds_a_part_of_a_login() {
    let mac = Mac::new();
    mac.writes_down_what_its_helper_is_started_with();
    let mut texts = Vec::new();
    let of_another_site = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    texts.push(mac.arguments_and_variables_of(&of_another_site.process()));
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
        let output = vault_key(&mac.home, &[act]);
        texts.push(text_of(&output.stdout));
        texts.push(error_of(&output));
    }
    texts.push(answers_of_the_process_beside_a_held_login(&mac));
    texts.push(text_of_the_files_in(mac.home.folder.join("Library")));
    texts.push(fs::read_to_string(mac.starts_of_the_helper()).unwrap());

    assert_no_text_holds_a_part_of_a_login((&mac, &texts));
}

#[test]
fn neither_the_host_nor_a_program_that_it_starts_holds_a_part_of_a_login_but_in_the_answer() {
    let mac = Mac::new();
    mac.writes_down_what_its_helper_is_started_with();
    let mut holding = mac.starts_the_process_that_holds_the_keys_with_a_login_of_another_site();
    let of_the_holding = mac.arguments_and_variables_of(&holding.child.id().to_string());
    let mut host = mac.host_whose_programs_write_down_what_they_are_started_with();
    let mut texts = vec![of_the_holding];

    host.is_asked(ASKED_BY_THE_EXTENSION);
    mac.answer_at(PAGE, answer_with_the_login_at("https://bank.example.com"));
    texts.extend(messages_until_the_answer(&mut host));
    host.is_asked(ASKED_BY_THE_EXTENSION);
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));
    let given = messages_until_the_answer(&mut host);
    host.is_asked(ASKED_BY_THE_EXTENSION);
    let held = messages_until_the_answer(&mut host);
    for messages in [given, held] {
        let (answer, before_it) = messages.split_last().unwrap();
        assert_eq!(answer, ANSWER_WITH_THE_LOGIN);
        texts.extend(before_it.iter().cloned());
    }
    texts.push(host.answer_to(STATUS_OF_THE_CONNECTION));
    texts.push(host.errors_until_its_end());
    texts.push(answers_of_the_process_beside_a_held_login(&mac));
    let mut errors_of_the_holding = String::new();
    let mut stderr = holding.child.stderr.take().unwrap();
    stderr.read_to_string(&mut errors_of_the_holding).unwrap();

    assert!(holding.child.wait().unwrap().success());
    assert_eq!(
        mac.parts_that_the_host_started(),
        [
            "part login ask",
            "part login ask",
            "part login ask",
            "part asking-device status"
        ]
    );
    texts.push(errors_of_the_holding);
    for file in [mac.starts_of_the_helper(), mac.starts_of_vault()] {
        texts.push(fs::read_to_string(file).unwrap());
    }
    for folder in [
        mac.home.folder.join("Library"),
        mac.folder_of_the_temporary_files(),
    ] {
        texts.push(text_of_the_files_in(folder));
    }
    assert_no_text_holds_a_part_of_a_login((&mac, &texts));
}

#[derive(Deserialize)]
struct KeyInTheFile {
    key: String,
}

#[derive(Deserialize)]
struct KeysInTheFile {
    encryption: KeyInTheFile,
    signature: KeyInTheFile,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ConnectionInTheFile {
    server: String,
    person: String,
    device: String,
    question_key: String,
    keys: KeysInTheFile,
}

fn values_of_a_connection_with(server: &str) -> [String; 6] {
    let mac = Mac::new();
    connect_the_commands(&mac.home.connection_file(), server);
    let connection = fs::read(mac.home.connection_file()).unwrap();
    let connection: ConnectionInTheFile = serde_json::from_slice(&connection).unwrap();
    assert_eq!(connection.question_key, asking_device().question_key);
    [
        connection.server,
        connection.person,
        connection.device,
        connection.question_key,
        connection.keys.encryption.key,
        connection.keys.signature.key,
    ]
}

fn assert_nothing_that_was_started_holds_a_value_of_the_connection_with(
    server: &str,
    (mac, given_to_the_programs): (&Mac, &[String]),
) {
    let of_the_helper = fs::read_to_string(mac.starts_of_the_helper()).unwrap_or_default();
    let temporary = text_of_the_files_in(mac.folder_of_the_temporary_files());
    let texts = [given_to_the_programs, &[of_the_helper, temporary]].concat();
    for (place, value) in values_of_a_connection_with(server).iter().enumerate() {
        assert!(
            !texts.iter().any(|text| text.contains(value)),
            "value {place} of the connection"
        );
    }
}

#[test]
fn neither_vault_nor_its_helper_is_given_a_value_of_the_connection_for_a_login_that_is_given() {
    let mac = Mac::new();
    mac.writes_down_what_its_helper_is_started_with();

    let asking = mac.asks_for_the_login_of(PAGE);
    mac.server.until_an_approval_of(&[PAGE]);
    let of_the_asking = mac.arguments_and_variables_of(&asking.process());
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));
    let ended = asking.ended();
    let of_the_process = mac.arguments_and_variables_of_the_process_that_holds_the_keys();

    assert_eq!(ended.status, Some(0));
    assert!(mac.starts_of_the_helper().exists());
    assert_nothing_that_was_started_holds_a_value_of_the_connection_with(
        &mac.server.address(),
        (&mac, &[of_the_asking, of_the_process, ended.errors]),
    );
}

#[test]
fn no_program_that_the_host_starts_is_given_a_value_of_the_connection_of_a_login() {
    let mac = Mac::new();
    mac.writes_down_what_its_helper_is_started_with();
    let mut host = mac.host_whose_programs_write_down_what_they_are_started_with();

    let status = host.answer_to(STATUS_OF_THE_CONNECTION);
    host.is_asked(ASKED_BY_THE_EXTENSION);
    mac.answer_at(PAGE, answer_with_the_login_at(PAGE));
    let given = messages_until_the_answer(&mut host);
    let of_the_process = mac.arguments_and_variables_of_the_process_that_holds_the_keys();
    let forgotten = host.answer_to(&format!(
        r#"{{"type":"asking-device-forget","device":"{}"}}"#,
        asking_device().device
    ));

    assert!(status.contains(&mac.server.address()));
    assert_eq!(given.last().unwrap(), ANSWER_WITH_THE_LOGIN);
    assert_eq!(forgotten, r#"{"ok":true}"#);
    assert!(!mac.home.connection_file().exists());
    assert_eq!(
        mac.parts_that_the_host_started(),
        [
            "part asking-device status",
            "part login ask",
            "part asking-device forget"
        ]
    );
    assert!(mac.starts_of_the_helper().exists());
    let of_vault = fs::read_to_string(mac.starts_of_vault()).unwrap();
    assert_nothing_that_was_started_holds_a_value_of_the_connection_with(
        &mac.server.address(),
        (
            &mac,
            &[of_the_process, of_vault, host.errors_until_its_end()],
        ),
    );
}

#[test]
fn no_program_that_the_host_starts_is_given_a_value_of_the_connection_of_a_login_that_fails() {
    let no_server = format!("http://127.0.0.1:{}", free_port());
    for (settings, error) in [("{}", "server-not-reached"), ("no JSON", "failed")] {
        let mac = Mac::new();
        mac.writes_down_what_its_helper_is_started_with();
        connect_the_commands(&mac.home.connection_file(), &no_server);
        fs::write(mac.home.settings_file(), settings).unwrap();
        let mut host = mac.host_whose_programs_write_down_what_they_are_started_with();

        host.is_asked(ASKED_BY_THE_EXTENSION);
        let messages = messages_until_the_answer(&mut host);

        let answer = messages.last().unwrap();
        assert!(
            answer.contains(&format!(r#""error":"{error}""#)),
            "{answer}"
        );
        assert_eq!(mac.parts_that_the_host_started(), ["part login ask"]);
        let of_vault = fs::read_to_string(mac.starts_of_vault()).unwrap();
        assert_nothing_that_was_started_holds_a_value_of_the_connection_with(
            &no_server,
            (&mac, &[of_vault, host.errors_until_its_end()]),
        );
    }
}

#[test]
fn neither_the_errors_nor_the_helper_hold_a_value_of_the_connection_for_a_login_that_fails() {
    let no_server = format!("http://127.0.0.1:{}", free_port());
    for (settings, error) in [("{}", "server-not-reached"), ("no JSON", "failed")] {
        let mac = Mac::new();
        mac.writes_down_what_its_helper_is_started_with();
        connect_the_commands(&mac.home.connection_file(), &no_server);
        fs::write(mac.home.settings_file(), settings).unwrap();

        let ended = mac.asks_for_the_login_of(PAGE).ended();

        assert_eq!(ended.status, Some(1), "{error}");
        assert!(
            ended.lines.last().is_some_and(|line| line.contains(error)),
            "{:?}",
            ended.lines
        );
        assert_nothing_that_was_started_holds_a_value_of_the_connection_with(
            &no_server,
            (&mac, &[ended.errors]),
        );
    }
}
