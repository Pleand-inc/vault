#![cfg(test)]

use crate::commands::{command_of_a_run_that_touches, error_of, vault_key};
use crate::home::Home;
use crate::process_of_the_keys::answer_to_a_line;
use crate::standing::{
    has_ended_within, has_no_listener, holding_the_keys_after, home_with_a_standing,
    rest_of_what_it_wrote, standing_in,
};
use std::fs::{self, Permissions};
use std::io::BufReader;
use std::os::unix::fs::PermissionsExt;
use std::os::unix::net::UnixStream;
use std::os::unix::process::ExitStatusExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use vault_key::protocol::Answer;
use vault_key::record::FirstLine;

const SIGTERM: i32 = 15;
const RUN_OF_A_SCRIPT: [&str; 7] = ["run", "measuring-1", "ADDRESS", "TOKEN", "--", "sh", "-c"];
const ON_A_DISK_THAT_TAKES_A_FEW_LINES: &str = "trap '' XFSZ\nulimit -f 1";
const MOST_RUNS_UNTIL_THE_DISK_IS_FULL: usize = 20;

fn give_the_mode(mode: u32, file: &Path) {
    fs::set_permissions(file, Permissions::from_mode(mode)).unwrap();
}

#[test]
fn an_end_that_cannot_be_written_is_told_in_one_line_and_changes_no_status() {
    let home = Home::with_a_vault();
    home.opens_its_keys_as_a_code_does();
    let record = home.record_file().display().to_string();

    for status in [0, 7] {
        let script = format!("chmod 0444 '{record}'; exit {status}");
        let output = vault_key(&home, &[&RUN_OF_A_SCRIPT[..], &[&script]].concat());
        give_the_mode(0o600, &home.record_file());

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(status), "{error}");
        assert_eq!(error.lines().count(), 1, "{error}");
        assert!(error.contains("끝을 기록하지 못했습니다"), "{error}");
        assert!(error.contains(&record), "{error}");
    }
}

#[test]
fn a_standing_address_whose_end_cannot_be_written_when_a_signal_ends_it_says_so_and_ends() {
    let (home, _port) = home_with_a_standing();
    home.opens_its_keys_as_a_code_does();
    let (mut standing, _address) = standing_in(&home);
    give_the_mode(0o444, &home.record_file());

    Command::new("kill")
        .args(["-TERM", &standing.child.id().to_string()])
        .status()
        .unwrap();

    assert!(has_ended_within(&mut standing, Duration::from_secs(5)));
    let status = standing.child.wait().unwrap();
    let written = rest_of_what_it_wrote(&mut standing);
    assert_eq!(status.signal(), Some(SIGTERM));
    assert_eq!(written.lines().count(), 1, "{written}");
    assert!(written.contains("끝을 기록하지 못했습니다"), "{written}");
    assert!(
        written.contains(&home.record_file().display().to_string()),
        "{written}"
    );
}

fn put_a_folder_in_its_place(record: &Path) {
    if record.exists() {
        fs::remove_file(record).unwrap();
    }
    fs::create_dir(record).unwrap();
}

fn let_no_one_write_it(record: &Path) {
    if !record.exists() {
        fs::write(record, "").unwrap();
    }
    give_the_mode(0o444, record);
}

const WAYS_TO_SPOIL_A_RECORD: [fn(&Path); 2] = [put_a_folder_in_its_place, let_no_one_write_it];

#[test]
fn a_run_and_a_stand_that_cannot_be_recorded_end_with_1_before_a_presence_and_start_nothing() {
    for spoil in WAYS_TO_SPOIL_A_RECORD {
        for is_open in [true, false] {
            let (home, port) = home_with_a_standing();
            home.is_given_each_presence();
            let started = home.folder.join("started");
            if is_open {
                let opening = vault_key(&home, &[&RUN_OF_A_SCRIPT[..], &["true"]].concat());
                assert_eq!(opening.status.code(), Some(0), "{}", error_of(&opening));
            }
            let prompts = home.world.prompts().len();
            spoil(&home.record_file());

            let outputs = [
                command_of_a_run_that_touches(&started, &home)
                    .output()
                    .unwrap(),
                vault_key(&home, &["stand", "measuring-1"]),
            ];

            for output in outputs {
                let error = error_of(&output);
                assert_eq!(output.status.code(), Some(1), "{error}");
                assert!(
                    error.contains(&home.record_file().display().to_string()),
                    "{error}"
                );
            }
            assert_eq!(home.world.prompts().len(), prompts);
            assert!(!started.exists());
            assert!(has_no_listener(port));
        }
    }
}

#[test]
fn a_run_whose_line_a_full_disk_does_not_take_ends_with_1_and_starts_nothing() {
    let home = Home::with_a_vault();
    let _holding = holding_the_keys_after(&home, ON_A_DISK_THAT_TAKES_A_FEW_LINES);
    let files: Vec<PathBuf> = (0..MOST_RUNS_UNTIL_THE_DISK_IS_FULL)
        .map(|run| home.folder.join(format!("started-{run}")))
        .collect();

    let (started, output) = files
        .iter()
        .map(|file| {
            let run = command_of_a_run_that_touches(file, &home).output();
            (file, run.unwrap())
        })
        .find(|(_, output)| !output.status.success())
        .unwrap();

    let error = error_of(&output);
    assert_eq!(output.status.code(), Some(1), "{error}");
    assert!(
        error.contains(&home.record_file().display().to_string()),
        "{error}"
    );
    assert!(error.contains("쓰지 못했습니다"), "{error}");
    assert!(!started.exists());
}

#[test]
fn a_process_that_is_killed_writes_no_line_of_an_end() {
    let home = Home::with_a_vault();
    let mut holding = holding_the_keys_after(&home, "true");
    let mut connection = BufReader::new(UnixStream::connect(home.socket()).unwrap());
    let answer = answer_to_a_line(&mut connection, r#"{"ask":"run","name":"measuring-1"}"#);
    assert!(matches!(answer, Answer::Run { .. }), "{answer:?}");

    holding.child.kill().unwrap();
    holding.child.wait().unwrap();

    let written = fs::read_to_string(home.record_file()).unwrap();
    let lines: Vec<&str> = written.lines().collect();
    assert_eq!(lines.len(), 1, "{written}");
    assert!(serde_json::from_str::<FirstLine>(lines[0]).is_ok());
}
