#![cfg(test)]

use crate::mac::{Enrollment, Mac};
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, ANOTHER_SECRET, SECONDS_IN_THE_STEP_100,
    SECRET, STEP_100,
};
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::process::{Child, Command, Output};
use std::thread;
use std::time::{Duration, Instant};

const TIME_TO_REACH_THE_LOCK: Duration = Duration::from_millis(1500);
const TIME_TO_START_VISUDO: Duration = Duration::from_secs(60);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);

#[test]
fn of_two_opens_with_the_same_right_code_at_one_time_one_takes_it() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    let started: Vec<Child> = (0..2)
        .map(|_| {
            mac.command(SECONDS_IN_THE_STEP_100, &["open", &code])
                .spawn()
                .unwrap()
        })
        .collect();

    let mut outputs: Vec<Output> = started
        .into_iter()
        .map(|open| open.wait_with_output().unwrap())
        .collect();
    outputs.sort_by_key(|output| output.status.code());

    assert_ended_with(0, &outputs[0]);
    assert_refused_with("이미 쓴 코드입니다", &outputs[1]);
    assert_eq!(mac.enrollment().wrong_codes, 1);
}

fn held_lock_of(mac: &Mac) -> File {
    let held = OpenOptions::new()
        .read(true)
        .write(true)
        .open(mac.lock())
        .unwrap();
    held.lock().unwrap();
    held
}

fn assert_still_waits(child: &mut Child) {
    thread::sleep(TIME_TO_REACH_THE_LOCK);
    assert!(child.try_wait().unwrap().is_none(), "it did not wait");
}

fn output_after_the_lock(
    mac: &Mac,
    mut command: Command,
    while_it_is_held: impl FnOnce(),
) -> Output {
    let held = held_lock_of(mac);
    let mut child = command.spawn().unwrap();
    assert_still_waits(&mut child);
    assert_eq!(mac.enrollment().wrong_codes, 7);
    while_it_is_held();
    drop(held);
    child.wait_with_output().unwrap()
}

fn mac_with_7_wrong_codes() -> Mac {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 7);
    mac
}

fn open_with_a_right_code(mac: &Mac) -> Command {
    mac.command(
        SECONDS_IN_THE_STEP_100,
        &["open", &code_of(SECRET, STEP_100)],
    )
}

fn write_a_new_enrollment(mac: &Mac) {
    mac.write_the_enrollment(&Enrollment {
        secret: ANOTHER_SECRET.to_vec(),
        wrong_codes: 0,
        ..mac.enrollment()
    });
}

#[test]
fn forget_waits_for_the_lock_and_then_deletes_the_enrollment() {
    let mac = mac_with_7_wrong_codes();

    let output = output_after_the_lock(
        &mac,
        mac.command(SECONDS_IN_THE_STEP_100, &["forget"]),
        || {},
    );

    assert_ended_with(0, &output);
    assert!(!mac.enrollment_file().exists());
}

#[test]
fn adopt_waits_for_the_lock_and_then_gives_the_enrollment_to_the_account() {
    let mac = mac_with_7_wrong_codes();

    let output = output_after_the_lock(
        &mac,
        mac.command(SECONDS_IN_THE_STEP_100, &["adopt"]),
        || assert_eq!(mac.number_that_was_given(&mac.enrollment_file()), None),
    );

    assert_ended_with(0, &output);
    assert_eq!(mac.number_that_was_given(&mac.enrollment_file()), Some(499));
}

#[test]
fn an_enrollment_waits_for_the_lock_and_then_writes_the_new_enrollment_alone() {
    let mac = mac_with_7_wrong_codes();

    let output = output_after_the_lock(&mac, mac.enroll_command(SECONDS_IN_THE_STEP_100), || {});

    assert_ended_with(0, &output);
    assert_eq!(mac.enrollment().wrong_codes, 0);
    assert_eq!(mac.enrollment().last_step, STEP_100);
}

#[test]
fn an_open_waits_for_the_lock_of_an_enrollment_and_then_checks_the_code_against_the_new_one() {
    let mac = mac_with_7_wrong_codes();

    let output = output_after_the_lock(&mac, open_with_a_right_code(&mac), || {
        write_a_new_enrollment(&mac);
    });

    assert_refused_with("틀린 코드는 19번 더 받습니다", &output);
    assert_eq!(mac.enrollment().wrong_codes, 1);
    assert!(mac.has_started_no_part());
}

fn make_a_pipe_at(path: &Path) {
    let made = Command::new("/usr/bin/mkfifo").arg(path).status().unwrap();
    assert!(made.success());
}

fn wait_until_it_is_there(path: &Path) {
    let deadline = Instant::now() + TIME_TO_START_VISUDO;
    while !path.exists() {
        assert!(Instant::now() < deadline, "{} is missing", path.display());
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
}

#[test]
fn an_open_waits_for_an_adopt_that_holds_the_lock_and_then_opens_the_keys() {
    let mac = mac_with_7_wrong_codes();
    let status_of_visudo = mac.path_of("status-of-visudo");
    make_a_pipe_at(&status_of_visudo);
    let adopt = mac
        .command(SECONDS_IN_THE_STEP_100, &["adopt"])
        .spawn()
        .unwrap();
    wait_until_it_is_there(&mac.path_of("visudo.args"));
    let mut visudo_goes_on = OpenOptions::new()
        .write(true)
        .open(status_of_visudo)
        .unwrap();

    let mut open = open_with_a_right_code(&mac).spawn().unwrap();
    assert_still_waits(&mut open);
    assert_eq!(mac.enrollment().last_step, 0);
    visudo_goes_on.write_all(b"0").unwrap();
    drop(visudo_goes_on);

    assert_ended_with(0, &adopt.wait_with_output().unwrap());
    assert_ended_with(0, &open.wait_with_output().unwrap());
    assert_eq!(mac.number_that_was_given(&mac.lock()), Some(499));
    assert_eq!(mac.enrollment().last_step, STEP_100);
    assert_eq!(mac.started(), mac.lock_and_hold());
}

#[test]
fn an_open_waits_for_the_lock_of_a_forget_and_then_finds_no_enrollment() {
    let mac = mac_with_7_wrong_codes();

    let output = output_after_the_lock(&mac, open_with_a_right_code(&mac), || {
        fs::remove_dir_all(mac.enrollment_folder()).unwrap();
    });

    assert_refused_with("vault otp enroll", &output);
    assert!(mac.has_started_no_part());
}

#[test]
fn an_open_that_waited_for_a_deleted_lock_waits_for_the_lock_of_the_new_enrollment() {
    let mac = mac_with_7_wrong_codes();
    let of_the_old = held_lock_of(&mac);
    let mut open = open_with_a_right_code(&mac).spawn().unwrap();
    assert_still_waits(&mut open);
    fs::remove_dir_all(mac.enrollment_folder()).unwrap();
    mac.write_an_enrollment(0, 0);
    let of_the_new = held_lock_of(&mac);

    drop(of_the_old);
    assert_still_waits(&mut open);
    drop(of_the_new);

    assert_ended_with(0, &open.wait_with_output().unwrap());
    assert_eq!(mac.enrollment().last_step, STEP_100);
}
