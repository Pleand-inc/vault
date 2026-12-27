#![cfg(test)]

use crate::connected_mac::connect_the_commands;
use crate::older_process::{
    OlderProcess, OlderProcessThatHolds, REQUESTS_BEFORE_THE_ENVIRONMENTS,
    REQUESTS_BEFORE_THE_KEYS_OF_DEVICES, REQUESTS_OF_ONE_NAME, REQUESTS_WITH_A_KEY_OF_A_DEVICE,
};
use crate::standing::{standing_of, Told};
use crate::starting_to_stand::{has_no_listener, home_with_a_standing};
use crate::support::{
    answer_to_a_line, command_of_the_program_at, entries_of, error_of, holding_by_the_program_at,
    input_of, key_entry, key_entry_in, line_of_the_key, program_whose_presence_is_given, send,
    service, GivingProgram, Home, Recorded, Reply, World, LINE_OF_OPEN_KEYS,
};
use crate::written_program::write_a_program;
use std::fs;
use std::io::BufReader;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::process::Output;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::protocol::Answer;

const LINE_OF_THE_UPDATE: &str = "vault-key 가 업데이트되어 열려 있던 키를 닫았습니다.\n";
const AN_ADDRESS: &str = "https://localhost:1/";
const TIME_TO_GIVE_UP: Duration = Duration::from_secs(15);

fn home_with_the_keys((home, port): (Home, u16)) -> (Home, u16) {
    home.world.write_vault(&entries_of(&[
        key_entry("first", AN_ADDRESS, "bearer"),
        key_entry("second", AN_ADDRESS, "bearer"),
        key_entry_in("production", "first", AN_ADDRESS),
    ]));
    (home, port)
}

struct Updated {
    older: OlderProcessThatHolds,
    giving: GivingProgram,
    home: Home,
    port: u16,
}

impl Updated {
    fn while_it_holds(older: OlderProcess) -> Self {
        let (home, port) = home_with_the_keys(home_with_a_standing());
        let giving = program_whose_presence_is_given(&home);
        Self {
            older: older.holds_the_keys_at(&home.socket()),
            giving,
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
        self.giving
            .output(&self.home, &[&["run"], words, &command].concat())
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
    assert!(send(address_of_the_run, b"GET / HTTP/1.1\r\n\r\n").is_none());
}

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

#[test]
fn a_standing_address_ends_such_a_process_says_so_and_serves() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry("first", &service.address("/"), "bearer")]);
    let older = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_ENVIRONMENTS)
        .holds_the_keys_at(&world.places().socket);

    let (stood, watch) = standing_of(&world, &["first"], &service);
    let told_first = watch.told.recv().unwrap();
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert!(matches!(told_first, Told::KeysClosedByTheUpdate));
    assert!(older.has_ended());
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(got.status, 200);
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
fn a_process_that_goes_on_ends_a_run_a_stand_and_a_hold_with_1_without_a_presence() {
    let updated = Updated::while_it_holds(OlderProcess {
        knows: REQUESTS_BEFORE_THE_ENVIRONMENTS,
        ends_after: None,
    });
    let program = &updated.giving.program;
    let key = input_of(&updated.home, &line_of_the_key(&updated.home));
    let started_at = Instant::now();

    let outputs = thread::scope(|scope| {
        let run = scope.spawn(|| updated.output_of_a_run(&["first"], "started"));
        let stand = scope.spawn(|| updated.giving.output(&updated.home, &["stand", "first"]));
        let hold = scope.spawn(|| {
            command_of_the_program_at(program, &updated.home, &["hold"])
                .stdin(key)
                .output()
                .unwrap()
        });
        [run, stand, hold].map(|command| command.join().unwrap())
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
            updated.giving.output(&updated.home, &["stand", "first"])
        };

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(1), "{error}");
        assert!(error.starts_with(LINE_OF_THE_UPDATE), "{error}");
        assert!(error.contains("새 코드"), "{error}");
        assert!(error.contains("vault-key enroll"), "{error}");
        assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
        assert!(updated.older.has_ended());
        assert!(!updated.file_of("started").exists());
        assert!(has_no_listener(updated.port));
    }
}

#[test]
fn a_lock_and_a_new_code_open_the_keys_for_a_run_that_says_nothing_of_the_update() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ));

    let lock = updated.giving.output(&updated.home, &["lock"]);
    let (_holding, line) = holding_by_the_program_at(&updated.giving.program, &updated.home);
    let run = updated.output_of_a_run(&["first"], "started");

    assert_eq!(lock.status.code(), Some(0), "{}", error_of(&lock));
    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(run.status.code(), Some(0));
    assert_eq!(error_of(&run), "");
    assert!(updated.file_of("started").exists());
    assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_hold_ends_such_a_process_says_so_and_opens_the_keys() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ));
    let error = updated.file_of("errors-of-the-hold");
    let program = updated.file_of("hold-whose-errors-are-kept");
    let script = format!(
        r#"exec '{}' "$@" 2> '{}'"#,
        updated.giving.program.display(),
        error.display()
    );
    write_a_program(&program, &script);

    let (_holding, line) = holding_by_the_program_at(&program, &updated.home);
    let run = updated.output_of_a_run(&["first"], "started");

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(fs::read_to_string(error).unwrap(), LINE_OF_THE_UPDATE);
    assert!(updated.older.has_ended());
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(updated.file_of("started").exists());
    assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
}

#[test]
fn the_state_of_the_keys_of_such_a_process_is_told_with_3_and_the_process_goes_on() {
    for knows in [REQUESTS_BEFORE_THE_ENVIRONMENTS, REQUESTS_OF_ONE_NAME] {
        let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(knows));

        let output = updated.giving.output(&updated.home, &["state"]);

        let said = String::from_utf8_lossy(&output.stdout).into_owned();
        assert_eq!(output.status.code(), Some(3), "{}", error_of(&output));
        assert!(
            said.contains("vault-key 가 업데이트되어 다음 실행이 그 키를 닫습니다"),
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

        let output = updated.giving.output(&updated.home, &["state"]);

        let said = String::from_utf8_lossy(&output.stdout).into_owned();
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

fn held_by(updated: &Updated) -> Output {
    command_of_the_program_at(&updated.giving.program, &updated.home, &["hold"])
        .stdin(input_of(&updated.home, &line_of_the_key(&updated.home)))
        .output()
        .unwrap()
}

#[test]
fn a_hold_ends_a_process_with_a_key_of_a_device_alone_and_says_nothing_of_an_update() {
    let updated = Updated::while_it_holds(OlderProcess::that_ends_at_once(
        REQUESTS_WITH_A_KEY_OF_A_DEVICE,
    ));

    let (_holding, line) = holding_by_the_program_at(&updated.giving.program, &updated.home);
    let run = updated.output_of_a_run(&["first"], "started");

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert!(updated.older.has_ended());
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert_eq!(updated.home.world.prompts(), Vec::<String>::new());
}

#[test]
fn a_hold_gives_up_on_a_process_with_a_key_of_a_device_that_goes_on() {
    let updated = Updated::while_it_holds(OlderProcess {
        knows: REQUESTS_WITH_A_KEY_OF_A_DEVICE,
        ends_after: None,
    });
    let started_at = Instant::now();

    let output = held_by(&updated);

    assert!(started_at.elapsed() < TIME_TO_GIVE_UP);
    assert_eq!(output.status.code(), Some(1));
    assert_eq!(output.stdout, b"");
    assert!(
        error_of(&output).contains("다른 기기가 준 키를 쥔 vault-key 프로세스가 아직 끝나지"),
        "{}",
        error_of(&output)
    );
    assert!(!updated.older.has_ended());
}
