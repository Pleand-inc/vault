#![cfg(test)]

use crate::asking_device::connect_the_commands;
use crate::commands::{
    command_of_the_program_at, command_of_vault_key, error_of, text_of, vault_key, Started,
};
use crate::home::Home;
use crate::older_process::{
    OlderProcess, OlderProcessThatHolds, REQUESTS_BEFORE_THE_ENVIRONMENTS,
    REQUESTS_BEFORE_THE_KEYS_OF_DEVICES, REQUESTS_WITH_A_KEY_OF_A_DEVICE,
};
use crate::process_of_the_keys::{answer_to_a_line, when};
use crate::standing::{
    has_no_listener, home_with_a_standing, request_sent_to, rest_of_what_it_wrote,
};
use crate::world::{entries_of, key_entry, key_entry_in};
use std::fs;
use std::io::BufReader;
use std::net::{TcpListener, TcpStream};
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant};
use vault_key::protocol::Answer;

const LINE_OF_THE_UPDATE: &str = "vault 가 업데이트되어 열려 있던 키를 닫았습니다.\n";
const AN_ADDRESS: &str = "https://localhost:1/";
const TIME_TO_GIVE_UP: Duration = Duration::from_secs(15);
const REQUESTS_OF_ONE_NAME: &[&str] = &["open", "run", "close"];

struct Updated {
    older: OlderProcessThatHolds,
    home: Home,
    port: u16,
}

impl Updated {
    fn while_it_holds(older: OlderProcess) -> Self {
        let (home, port) = home_with_a_standing();
        home.world.write_vault(&entries_of(&[
            key_entry("first", AN_ADDRESS, "bearer"),
            key_entry("second", AN_ADDRESS, "bearer"),
            key_entry_in("production", "first", AN_ADDRESS),
        ]));
        home.is_given_each_presence();
        Self {
            older: older.holds_the_keys_at(&home.socket()),
            home,
            port,
        }
    }

    fn file_of(&self, run: &str) -> PathBuf {
        self.home.folder.join(run)
    }

    fn output_of_a_run(&self, words: &[&str], started: &str) -> Output {
        let started = self.file_of(started).display().to_string();
        let command = ["ADDRESS", "TOKEN", "--", "touch", &started];
        vault_key(&self.home, &[&["run"], words, &command].concat())
    }

    fn assert_the_run_went_on(&self, output: &Output, names_of_the_prompt: &[&str]) {
        let prompts = self.home.world.prompts();
        assert_eq!(output.status.code(), Some(0), "{}", error_of(output));
        assert_eq!(error_of(output), LINE_OF_THE_UPDATE);
        assert!(self.older.has_ended());
        assert!(self.file_of("started").exists());
        assert_eq!(prompts.len(), 1);
        for name in names_of_the_prompt {
            assert!(prompts[0].contains(name), "{prompts:?}");
        }
    }
}

#[test]
fn a_run_of_one_name_or_of_more_ends_a_process_that_knows_one_name_and_goes_on() {
    for words in [&["first"][..], &["first", "--then", "second"]] {
        let updated =
            Updated::while_it_holds(OlderProcess::that_ends_at_once(REQUESTS_OF_ONE_NAME));

        let output = updated.output_of_a_run(words, "started");

        updated.assert_the_run_went_on(&output, &["first"]);
    }
}

#[test]
fn a_run_of_an_environment_ends_a_process_that_knows_more_names_and_the_run_that_it_served() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ));
    let mut going = BufReader::new(UnixStream::connect(updated.home.socket()).unwrap());
    let Answer::Run { address, .. } =
        answer_to_a_line(&mut going, r#"{"ask":"run","name":"first"}"#)
    else {
        panic!("the older process served no run");
    };

    let output = updated.output_of_a_run(&["first", "--environment", "production"], "started");

    updated.assert_the_run_went_on(&output, &["first", "production"]);
    let address_of_the_run = address.strip_prefix("http://").unwrap();
    assert!(TcpStream::connect(address_of_the_run).is_err());
}

#[test]
fn a_prompt_that_the_person_cancels_after_the_update_ends_the_run_with_1_after_the_line_of_it() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ));
    updated.home.world.refuse_the_next_prompts();

    let output = updated.output_of_a_run(&["first"], "started");

    let error = error_of(&output);
    let message = error.strip_prefix(LINE_OF_THE_UPDATE).unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(message.contains("키를 열지 못했습니다"), "{message}");
    assert!(updated.older.has_ended());
    assert!(!updated.file_of("started").exists());
}

#[test]
fn two_runs_that_start_at_one_time_after_the_update_ask_once_and_start_both_commands() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ));

    let run = |started| updated.output_of_a_run(&["first"], started);
    let outputs = thread::scope(|scope| {
        [scope.spawn(|| run("one")), scope.spawn(|| run("another"))].map(|run| run.join().unwrap())
    });

    for output in outputs {
        assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    }
    assert!(updated.file_of("one").exists());
    assert!(updated.file_of("another").exists());
    assert_eq!(updated.home.world.prompts().len(), 1);
}

#[test]
fn a_process_that_ends_after_8_seconds_is_waited_for_before_the_presence() {
    let updated = Updated::while_it_holds(OlderProcess {
        knows: REQUESTS_BEFORE_THE_ENVIRONMENTS,
        ends_after: Some(Duration::from_secs(8)),
    });

    let output = thread::scope(|scope| {
        let run = scope.spawn(|| updated.output_of_a_run(&["first"], "started"));
        thread::sleep(Duration::from_secs(6));
        assert!(!updated.older.has_ended());
        assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
        assert!(!updated.file_of("started").exists());
        run.join().unwrap()
    });

    updated.assert_the_run_went_on(&output, &["first"]);
}

#[test]
fn a_standing_address_waits_for_such_a_process_before_the_presence_and_then_sends_requests_on() {
    let updated = Updated::while_it_holds(OlderProcess {
        knows: REQUESTS_BEFORE_THE_ENVIRONMENTS,
        ends_after: Some(Duration::from_secs(8)),
    });
    let service = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    service.set_nonblocking(true).unwrap();
    let address = format!(
        "https://localhost:{}/",
        service.local_addr().unwrap().port()
    );
    updated
        .home
        .world
        .write_vault(&entries_of(&[key_entry("first", &address, "x-api-key")]));

    let _standing = Started {
        child: command_of_vault_key(&updated.home, &["stand", "first"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .unwrap(),
    };
    thread::sleep(Duration::from_secs(6));
    assert!(!updated.older.has_ended());
    assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
    when(|| !updated.home.world.prompts().is_empty());
    assert!(updated.older.has_ended());
    when(|| TcpStream::connect(("127.0.0.1", updated.port)).is_ok());
    let _waits_for_its_answer = request_sent_to(updated.port).unwrap();

    when(|| service.accept().is_ok());
    let prompts = updated.home.world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first"), "{prompts:?}");
}

#[test]
fn keys_that_a_deleted_file_of_an_earlier_install_holds_open_serve_each_command() {
    let (home, port) = home_with_a_standing();
    let service = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    service.set_nonblocking(true).unwrap();
    let address = format!(
        "https://localhost:{}/",
        service.local_addr().unwrap().port()
    );
    home.world.write_vault(&entries_of(&[
        key_entry("first", AN_ADDRESS, "bearer"),
        key_entry("second", &address, "x-api-key"),
    ]));
    home.is_given_each_presence();
    let of_the_earlier_install = home.folder.join("vault-key");
    let copied = Command::new("cp")
        .args([&home.vault(), &of_the_earlier_install])
        .status()
        .unwrap();
    assert!(copied.success());
    let mut holding = Started {
        child: command_of_the_program_at(&of_the_earlier_install, &home, &["part", "agent"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .unwrap(),
    };
    when(|| home.has_a_process_that_holds_the_keys());
    let run_that_touches = |name: &str| {
        let file = home.folder.join(name);
        let words = ["run", "first", "ADDRESS", "TOKEN", "--", "touch"];
        let output = command_of_vault_key(&home, &words)
            .arg(&file)
            .output()
            .unwrap();
        (output, file.exists())
    };
    let (opening, _) = run_that_touches("opened");
    assert_eq!(opening.status.code(), Some(0), "{}", error_of(&opening));
    assert_eq!(home.world.prompts().len(), 1);
    fs::remove_file(of_the_earlier_install).unwrap();

    let state = vault_key(&home, &["state"]);
    let (run, has_started_its_command) = run_that_touches("started");
    let mut standing = Started {
        child: command_of_vault_key(&home, &["stand", "second"])
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap(),
    };
    when(|| TcpStream::connect(("127.0.0.1", port)).is_ok());
    let _waits_for_its_answer = request_sent_to(port).unwrap();
    when(|| service.accept().is_ok());

    assert_eq!(state.status.code(), Some(0), "{}", error_of(&state));
    assert!(text_of(&state.stdout).contains(" 까지 열려 있습니다."));
    assert_eq!(run.status.code(), Some(0));
    assert_eq!(error_of(&run), "");
    assert!(has_started_its_command);
    standing.child.kill().unwrap();
    assert!(!rest_of_what_it_wrote(&mut standing).contains("업데이트"));
    assert_eq!(home.world.prompts().len(), 1);
    assert!(holding.child.try_wait().unwrap().is_none());
}

#[test]
fn a_process_that_goes_on_ends_a_run_and_a_stand_with_1_without_a_presence() {
    let updated = Updated::while_it_holds(OlderProcess {
        knows: REQUESTS_BEFORE_THE_ENVIRONMENTS,
        ends_after: None,
    });
    let started_at = Instant::now();

    let outputs = thread::scope(|scope| {
        let run = scope.spawn(|| updated.output_of_a_run(&["first"], "started"));
        let stand = scope.spawn(|| vault_key(&updated.home, &["stand", "first"]));
        [run, stand].map(|command| command.join().unwrap())
    });

    assert!(started_at.elapsed() < TIME_TO_GIVE_UP);
    for output in outputs {
        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(1), "{error}");
        assert_eq!(output.stdout, b"");
        assert!(error.contains("아직 키를 쥐고 있습니다"), "{error}");
        assert!(error.contains("다시 실행하세요"), "{error}");
    }
    assert!(!updated.older.has_ended());
    assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
    assert!(!updated.file_of("started").exists());
    assert!(has_no_listener(updated.port));
}

#[test]
fn a_run_and_a_stand_that_can_ask_for_no_presence_after_the_update_ask_for_a_new_code() {
    for is_a_run in [true, false] {
        let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
            REQUESTS_BEFORE_THE_ENVIRONMENTS,
        ));
        fs::remove_file(updated.home.world.places().presence_file).unwrap();

        let output = if is_a_run {
            updated.output_of_a_run(&["first"], "started")
        } else {
            vault_key(&updated.home, &["stand", "first"])
        };

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(1), "{error}");
        assert!(error.starts_with(LINE_OF_THE_UPDATE), "{error}");
        assert!(error.contains("새 코드"), "{error}");
        assert!(error.contains("vault key enroll"), "{error}");
        assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
        assert!(updated.older.has_ended());
        assert!(!updated.file_of("started").exists());
        assert!(has_no_listener(updated.port));
    }
}

#[test]
fn the_state_of_the_keys_of_such_a_process_is_told_with_3_and_the_process_goes_on() {
    for knows in [REQUESTS_BEFORE_THE_ENVIRONMENTS, REQUESTS_OF_ONE_NAME] {
        let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(knows));

        let output = vault_key(&updated.home, &["state"]);

        let said = text_of(&output.stdout);
        assert_eq!(output.status.code(), Some(3), "{}", error_of(&output));
        assert!(
            said.contains("업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다."),
            "{said}"
        );
        assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
        assert!(updated.home.has_a_process_that_holds_the_keys());
        assert!(!updated.older.has_ended());
    }
}

#[test]
fn the_state_of_a_process_that_takes_no_key_of_a_device_is_that_of_an_older_one_on_a_connected_mac_alone(
) {
    for (is_connected, status, words) in [
        (true, 3, "다음 실행이 그 키를 닫습니다"),
        (false, 0, " 까지 열려 있습니다."),
    ] {
        let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
            REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
        ));
        if is_connected {
            connect_the_commands(&updated.home.connection_file(), "http://127.0.0.1:9");
        }

        let output = vault_key(&updated.home, &["state"]);

        let said = text_of(&output.stdout);
        assert_eq!(output.status.code(), Some(status), "{}", error_of(&output));
        assert!(said.contains(words), "{said}");
        assert!(!updated.older.has_ended());
    }
}

#[test]
fn a_run_on_a_mac_that_is_not_connected_goes_on_with_a_process_that_takes_no_key_of_a_device() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
    ));

    let output = updated.output_of_a_run(&["first"], "started");

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert_eq!(error_of(&output), "");
    assert!(updated.file_of("started").exists());
    assert!(!updated.older.has_ended());
}

#[test]
fn a_lock_ends_a_process_with_a_key_of_a_device_alone() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_WITH_A_KEY_OF_A_DEVICE,
    ));

    let output = vault_key(&updated.home, &["lock"]);

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(updated.older.has_ended());
}
