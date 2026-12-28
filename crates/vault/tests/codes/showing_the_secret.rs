#![cfg(test)]

use crate::code::base32_of;
use crate::mac::Mac;
use crate::qr::START_OF_A_LINE;
use crate::support::{
    address_for, assert_ended_with, code_of, modules_of_a_code_for,
    modules_of_the_first_drawing_in, text_of, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET,
    SECRET_IN_GROUPS, STEP_100,
};
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const ENTER_THE_ALTERNATE_SCREEN: &str = "\x1b[?1049h";
const CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN: &str = "\x1b[H\x1b[2J\x1b[?1049l";
const QUESTION_FOR_THE_FIRST_CODE: &str = "인증 앱에 나온 6자리 코드: ";
const TIME_TO_ACT: Duration = Duration::from_secs(60);

#[test]
fn the_qr_code_holds_the_address_and_the_line_under_it_the_secret_in_groups() {
    let mac = Mac::new();

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    assert_eq!(
        address_for("dana", SECRET),
        "otpauth://totp/vault:dana?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=vault&algorithm=SHA1&digits=6&period=30"
    );
    let terminal = mac.terminal();
    assert_eq!(
        modules_of_the_first_drawing_in(&terminal),
        modules_of_a_code_for(&address_for("dana", SECRET))
    );
    let line_under_the_code = terminal
        .lines()
        .skip_while(|line| !line.contains(START_OF_A_LINE))
        .find(|line| !line.contains(START_OF_A_LINE))
        .unwrap();
    assert!(line_under_the_code.contains(SECRET_IN_GROUPS));
}

#[test]
fn with_its_output_sent_to_a_file_the_qr_code_and_the_secret_appear_on_the_terminal_alone() {
    let mac = Mac::new();
    let file_at = |name: &str| Stdio::from(File::create(mac.path_of(name)).unwrap());

    let status = mac
        .enroll_command(SECONDS_IN_THE_STEP_100)
        .stdout(file_at("output"))
        .stderr(file_at("errors"))
        .status()
        .unwrap();

    assert_eq!(status.code(), Some(0));
    for shown in [START_OF_A_LINE, SECRET_IN_GROUPS] {
        assert!(mac.terminal().contains(shown));
        for name in ["output", "errors"] {
            assert!(!mac.log_of(name).contains(shown), "{name}");
        }
    }
    assert!(!mac.log_of("output").contains(&base32_of(SECRET)));
}

fn assert_shown_on_the_alternate_screen_alone(terminal: &str) {
    let (before, rest) = terminal.split_once(ENTER_THE_ALTERNATE_SCREEN).unwrap();
    let (shown, after) = rest
        .split_once(CLEAR_AND_LEAVE_THE_ALTERNATE_SCREEN)
        .unwrap();
    for secret in [START_OF_A_LINE, SECRET_IN_GROUPS] {
        assert!(shown.contains(secret));
        for outside in [before, after] {
            assert!(!outside.contains(secret), "{outside:?}");
            assert!(!outside.contains(&base32_of(SECRET)), "{outside:?}");
        }
    }
}

#[test]
fn the_alternate_screen_is_cleared_after_a_right_a_wrong_and_no_code() {
    let right = code_of(SECRET, STEP_100);
    let wrong = code_of(SECRET, STEP_100 + 2);
    let endings: [(&[&str], i32); 3] = [
        (&[PASSWORD, &right], 0),
        (&[PASSWORD, &wrong], 1),
        (&[PASSWORD], 1),
    ];
    for (lines, status) in endings {
        let mac = Mac::new();

        let output = mac.enroll_typing(SECONDS_IN_THE_STEP_100, lines);

        assert_ended_with(status, &output);
        assert_shown_on_the_alternate_screen_alone(&mac.terminal());
    }
}

#[test]
fn a_signal_while_it_waits_for_the_first_code_clears_the_screen_and_writes_nothing() {
    for signal in ["-2", "-15", "-1"] {
        let mac = Mac::new();
        let mut enroll = mac.enroll_command(SECONDS_IN_THE_STEP_100);
        let keyboard = mac.path_of("terminal-input");
        fs::remove_file(&keyboard).unwrap();
        let made = Command::new("/usr/bin/mkfifo")
            .arg(&keyboard)
            .status()
            .unwrap();
        assert!(made.success());
        let mut typing = OpenOptions::new()
            .read(true)
            .write(true)
            .open(&keyboard)
            .unwrap();
        writeln!(typing, "{PASSWORD}").unwrap();
        let child = enroll.spawn().unwrap();
        let deadline = Instant::now() + TIME_TO_ACT;
        while !mac.terminal().contains(QUESTION_FOR_THE_FIRST_CODE) && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(20));
        }

        let signalled = Command::new("/bin/kill")
            .args([signal, &child.id().to_string()])
            .status()
            .unwrap();
        let output = child.wait_with_output().unwrap();

        assert!(signalled.success());
        assert_ended_with(130, &output);
        assert_eq!(text_of(&output.stderr), "", "{signal}");
        assert_shown_on_the_alternate_screen_alone(&mac.terminal());
        assert!(mac.has_neither_an_enrollment_nor_a_rule());
        assert_eq!(mac.account(), None);
    }
}
