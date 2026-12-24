#![cfg(test)]

use crate::support::{code_of, dana, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100};
use std::fs::OpenOptions;
use std::process::{Child, Output};
use std::thread;
use std::time::Duration;

#[test]
fn of_two_opens_with_the_same_right_code_at_one_time_one_takes_it() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    let started: Vec<Child> = (0..2)
        .map(|_| {
            world
                .command(SECONDS_IN_THE_STEP_100, &["open", &code])
                .stdout(std::process::Stdio::piped())
                .stderr(std::process::Stdio::piped())
                .spawn()
                .unwrap()
        })
        .collect();

    let mut outputs: Vec<Output> = started
        .into_iter()
        .map(|open| open.wait_with_output().unwrap())
        .collect();
    outputs.sort_by_key(|output| output.status.code());

    assert_eq!(
        outputs[0].status.code(),
        Some(0),
        "{}",
        text_of(&outputs[0].stderr)
    );
    assert_eq!(outputs[1].status.code(), Some(1));
    assert!(text_of(&outputs[1].stderr).contains("이미 쓴 코드입니다"));
    assert_eq!(world.enrollment().wrong_codes, 1);
}

fn waits_while_the_lock_is_held(world: &World, mut command: std::process::Command) -> Output {
    let held = OpenOptions::new()
        .read(true)
        .write(true)
        .open(world.places().lock)
        .unwrap();
    held.lock().unwrap();
    let mut child = command
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .unwrap();
    thread::sleep(Duration::from_millis(1500));
    let still_waiting = child.try_wait().unwrap().is_none();
    let enrollment_while_waiting = world.enrollment();
    drop(held);
    let output = child.wait_with_output().unwrap();
    assert!(still_waiting);
    assert_eq!(enrollment_while_waiting.wrong_codes, 7);
    output
}

#[test]
fn forget_waits_for_the_lock_and_then_deletes_the_enrollment() {
    let world = World::new();
    world.write_an_enrollment(0, 7);

    let output =
        waits_while_the_lock_is_held(&world, world.command(SECONDS_IN_THE_STEP_100, &["forget"]));

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert!(!world.enrollment_file_exists());
}

#[test]
fn an_enrollment_waits_for_the_lock_and_then_writes_the_new_enrollment_alone() {
    let world = World::new();
    world.write_an_enrollment(0, 7);

    let output = waits_while_the_lock_is_held(
        &world,
        world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100),
    );

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.enrollment().wrong_codes, 0);
    assert_eq!(world.enrollment().last_step, STEP_100);
}

#[test]
fn an_open_waits_for_the_lock_before_it_reads_the_enrollment() {
    let world = World::new();
    world.write_an_enrollment(0, 7);

    let output = waits_while_the_lock_is_held(
        &world,
        world.command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        ),
    );

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.enrollment().last_step, STEP_100);
}
