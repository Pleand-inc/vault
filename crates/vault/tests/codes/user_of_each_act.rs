#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_refused_with, assert_tells_to_type, code_of, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET,
    STEP_100,
};
use std::fs;
use std::process::{Command, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const MOST_TIME_OF_A_REFUSAL: Duration = Duration::from_secs(20);
const NOT_STARTED_BY_HAND: &str = "이 명령은 직접 실행하지 않습니다. 이렇게 실행하세요: ";
const ENROLL: &str = "vault otp enroll";
const OPEN: &str = "vault otp open <6자리 코드>";
const FORGET: &str = "vault otp forget";

fn output_while_nobody_writes_to_its_input(command: &mut Command) -> Output {
    let mut child = command.stdin(Stdio::piped()).spawn().unwrap();
    let input = child.stdin.take().unwrap();
    let deadline = Instant::now() + MOST_TIME_OF_A_REFUSAL;
    while child.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(20));
    }
    let ended = child.try_wait().unwrap().is_some();
    drop(input);
    let output = child.wait_with_output().unwrap();
    assert!(ended, "it waited for its standard input");
    output
}

fn assert_each_act_is_refused(acts: &[(&str, &str)], as_another_user: impl Fn(&mut Command)) {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    fs::write(mac.rule_file(), "a rule").unwrap();
    let enrollment_before = fs::read(mac.enrollment_file()).unwrap();
    let code = code_of(SECRET, STEP_100);
    mac.type_at_the_terminal(&[PASSWORD, &code]);
    let vault_file = mac.vault_file.to_str().unwrap();

    for (act, command_to_type) in acts {
        let words = match *act {
            "enroll" => vec!["enroll", vault_file],
            "open" => vec!["open", &code],
            another => vec![another],
        };
        let mut command = mac.command(SECONDS_IN_THE_STEP_100, &words);
        as_another_user(command.env("SUDO_UID", mac.me.to_string()));

        let output = output_while_nobody_writes_to_its_input(&mut command);

        assert_refused_with(&format!("{NOT_STARTED_BY_HAND}{command_to_type}"), &output);
        assert_tells_to_type(&mac, &output.stderr, command_to_type);
    }
    assert!(!mac.terminal_was_opened());
    assert_eq!(fs::read(mac.enrollment_file()).unwrap(), enrollment_before);
    assert_eq!(fs::read_to_string(mac.rule_file()).unwrap(), "a rule");
    assert!(mac.has_started_no_part());
}

#[test]
fn each_act_of_an_ordinary_user_ends_with_1_names_its_vault_otp_and_reads_nothing() {
    assert_each_act_is_refused(
        &[
            ("enroll", ENROLL),
            ("open", OPEN),
            ("forget", FORGET),
            ("adopt", ENROLL),
        ],
        |command| {
            command.env_remove("VAULT_OTP_USER");
        },
    );
}

#[test]
fn an_open_of_root_ends_with_1_names_vault_otp_open_and_reads_nothing() {
    assert_each_act_is_refused(&[("open", OPEN)], |command| {
        command.env("VAULT_OTP_USER", "root");
    });
}

#[test]
fn an_act_of_root_that_the_account_of_the_codes_starts_ends_with_1_and_reads_nothing() {
    assert_each_act_is_refused(
        &[("enroll", ENROLL), ("forget", FORGET), ("adopt", ENROLL)],
        |command| {
            command.env("VAULT_OTP_USER", "_vaultotp");
        },
    );
}
