#![cfg(test)]

use crate::asking_of_a_run::Mac;
use crate::commands::{command_of_a_run_that_touches, error_of, vault_key};
use crate::device_that_answers::key_from_a_device;
use crate::home::Home;
use crate::older_process::{
    OlderProcess, REQUESTS_BEFORE_THE_ENVIRONMENTS, REQUESTS_BEFORE_THE_KEYS_OF_DEVICES,
    REQUESTS_WITH_A_KEY_OF_A_DEVICE,
};
use crate::process_of_the_keys::answer_to_a_line;
use crate::server_of_approvals::Kept;
use crate::standing::write_the_settings;
use crate::starting_a_hold::{line_of, KEY_OF_ANOTHER_VAULT};
use std::fs;
use std::io::BufReader;
use std::net::TcpStream;
use std::os::unix::net::UnixStream;
use std::process::Output;
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::keys_of_a_device::KeyForTheRun;
use vault_key::news::News;
use vault_key::parts::Parts;
use vault_key::protocol::{Answer, Ask, Names};

const REQUESTS_OF_ONE_NAME: &[&str] = &["open", "run", "close"];
const TIME_TO_GIVE_UP: Duration = Duration::from_secs(15);
const TIME_AFTER_THE_WINDOW: Duration = Duration::from_mins(481);

fn line_of_the_update() -> String {
    format!("{}\n", News::KeysClosedByTheUpdate)
}

fn assert_it_was_refused_for_the_keys_of_another_process(held: &Output) {
    assert_eq!(held.status.code(), Some(1));
    assert_eq!(held.stdout, b"");
    assert!(error_of(held).contains("vault key lock"));
}

#[test]
fn a_hold_that_is_refused_for_its_key_or_its_minutes_ends_no_process_that_it_would_replace() {
    for knows in [
        REQUESTS_WITH_A_KEY_OF_A_DEVICE,
        REQUESTS_BEFORE_THE_ENVIRONMENTS,
    ] {
        let home = Home::with_a_vault();
        let other = OlderProcess::that_ends_at_once(knows).holds_the_keys_at(&home.socket());

        for (key, settings) in [
            (KEY_OF_ANOTHER_VAULT, "{}"),
            (home.world.vault_key, r#"{"keyMinutes":0}"#),
            (home.world.vault_key, r#"{"askedMinutes":481}"#),
        ] {
            write_the_settings(&home, settings);
            let refused = home.output_of_a_hold_with(&line_of(&key));

            assert_eq!(refused.status.code(), Some(1), "{settings}");
            assert!(!error_of(&refused).contains(&line_of_the_update()));
        }
        assert!(!other.has_ended());
        assert!(home.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_hold_beside_open_keys_ends_with_1_names_lock_and_leaves_them_open() {
    let home = Home::with_a_vault();
    let mut holding = home.holds_its_keys();

    let second = home.output_of_a_hold_with(&line_of(&home.world.vault_key));

    assert_it_was_refused_for_the_keys_of_another_process(&second);
    assert!(holding.process.child.try_wait().unwrap().is_none());
    assert!(home.keys_are_open());
}

#[test]
fn a_hold_beside_a_process_whose_window_ended_during_a_run_ends_with_1_and_names_lock() {
    let home = Home::with_a_vault();
    let start = SystemTime::now();
    let mark = home.folder.join("window-ended");
    let ended = mark.clone();
    let serving = home.opens_the_keys_of(&home.world, move |parts| Parts {
        clock: Box::new(move || {
            if ended.exists() {
                start + TIME_AFTER_THE_WINDOW
            } else {
                start
            }
        }),
        ..parts
    });
    let mut going = BufReader::new(UnixStream::connect(home.socket()).unwrap());
    let run = answer_to_a_line(&mut going, r#"{"ask":"run","name":"measuring-1"}"#);
    assert!(matches!(run, Answer::Run { .. }));
    fs::write(mark, "").unwrap();
    assert!(!home.keys_are_open());

    let second = home.output_of_a_hold_with(&line_of(&home.world.vault_key));

    assert_it_was_refused_for_the_keys_of_another_process(&second);
    assert!(!serving.is_finished());
}

#[test]
fn a_hold_beside_a_process_from_before_the_keys_of_devices_ends_with_1_and_names_lock() {
    let home = Home::with_a_vault();
    let other = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_KEYS_OF_DEVICES)
        .holds_the_keys_at(&home.socket());

    let held = home.output_of_a_hold_with(&line_of(&home.world.vault_key));

    assert_it_was_refused_for_the_keys_of_another_process(&held);
    assert!(!other.has_ended());
}

fn assert_a_hold_replaces(other: OlderProcess, errors: &str) {
    let home = Home::with_a_vault();
    home.world.enroll();
    let other = other.holds_the_keys_at(&home.socket());

    let holding = home.holds_its_keys();
    let run = command_of_a_run_that_touches(&home.folder.join("started"), &home)
        .output()
        .unwrap();

    assert_eq!(holding.errors(), errors);
    assert!(other.has_ended());
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(!home.was_asked_for_a_presence());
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

fn run_with_a_key_for_itself(home: &Home) -> (BufReader<UnixStream>, String) {
    let ask = Ask::WithKeysOfTheRun {
        keys: vec![KeyForTheRun {
            key: key_from_a_device("third", "https://localhost:1/"),
            account: None,
        }],
        wrapped: Box::new(Ask::RunWithoutAPerson {
            names: Names {
                name: String::from("third"),
                then: Vec::new(),
                environment: None,
            },
            program: None,
        }),
    };
    let mut going = BufReader::new(UnixStream::connect(home.socket()).unwrap());
    let answer = answer_to_a_line(&mut going, &serde_json::to_string(&ask).unwrap());
    let Answer::Run { address, .. } = answer else {
        panic!("the process gave no address: {answer:?}");
    };
    (going, address.replace("http://", ""))
}

#[test]
fn beside_a_run_with_a_key_for_each_use_alone_the_state_is_closed_and_a_hold_ends_the_run() {
    let home = Home::with_a_vault();
    let of_no_process = vault_key(&home, &["state"]);
    let serving = home.starts_a_process_without_an_open_key();
    let (_going, address) = run_with_a_key_for_itself(&home);

    let state = vault_key(&home, &["state"]);
    assert_eq!(state.status.code(), Some(3));
    assert_eq!(state, of_no_process);
    assert!(TcpStream::connect(&address).is_ok());

    let holding = home.holds_its_keys();

    assert_eq!(holding.errors(), "");
    assert!(home.keys_are_open());
    assert!(serving.is_finished());
    assert!(TcpStream::connect(&address).is_err());
}

#[test]
fn after_a_hold_on_a_connected_mac_a_run_of_the_key_that_the_ended_process_had_adds_an_approval() {
    let mac = Mac::new();
    let other = OlderProcess::that_ends_at_once(REQUESTS_WITH_A_KEY_OF_A_DEVICE)
        .holds_the_keys_at(&mac.home.socket());

    let _holding = mac.home.holds_its_keys();
    let of_a_key_of_the_vault = mac.starts(&["first"]).output();
    let approvals_before = mac.server.count_of("POST");
    let of_the_key_of_the_device = mac.starts(&["third"]);
    mac.server.until_an_approval_of(&["third"]);
    mac.server.with(Kept::refuse);

    assert!(other.has_ended());
    assert_eq!(
        of_a_key_of_the_vault.status.code(),
        Some(0),
        "{}",
        error_of(&of_a_key_of_the_vault)
    );
    assert_eq!(approvals_before, 0);
    assert_eq!(of_the_key_of_the_device.output().status.code(), Some(1));
}

#[test]
fn after_a_lock_that_ended_such_a_process_neither_the_hold_nor_a_run_says_a_word_of_an_update() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let other = OlderProcess::that_ends_at_once(REQUESTS_BEFORE_THE_ENVIRONMENTS)
        .holds_the_keys_at(&home.socket());

    let locked = vault_key(&home, &["lock"]);
    let holding = home.holds_its_keys();
    let run = command_of_a_run_that_touches(&home.folder.join("started"), &home)
        .output()
        .unwrap();

    assert_eq!(locked.status.code(), Some(0), "{}", error_of(&locked));
    assert!(other.has_ended());
    assert_eq!(holding.errors(), "");
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert_eq!(error_of(&run), "");
    assert!(!home.was_asked_for_a_presence());
}

#[test]
fn a_hold_gives_up_within_15_seconds_on_a_process_that_goes_on_after_it_was_told_to_close() {
    let gives_up_on = |knows, message: &str| {
        let home = Home::with_a_vault();
        let other = OlderProcess {
            knows,
            ends_after: None,
        }
        .holds_the_keys_at(&home.socket());
        let started_at = Instant::now();

        let held = home.output_of_a_hold_with(&line_of(&home.world.vault_key));

        assert!(started_at.elapsed() < TIME_TO_GIVE_UP);
        assert_eq!(held.status.code(), Some(1));
        assert_eq!(held.stdout, b"");
        assert_eq!(error_of(&held), format!("{message}\n"));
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
