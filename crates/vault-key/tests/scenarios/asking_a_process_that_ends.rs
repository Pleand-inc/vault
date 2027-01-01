#![cfg(test)]

use crate::support::{
    key_entry, names_of, no_service, order_of, start_agent_in, when, SurroundingsOfARun,
    ToldOfARun, World,
};
use std::fs;
use std::io;
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::Duration;
use vault_key::client::{self, Look, State};

const PAGE: &str = "https://shop.example";
const MOST_TIME_OF_AN_ASK: Duration = Duration::from_secs(20);
const SECONDS_OF_A_PROMPT_THAT_IS_LONGER_THAN_A_LOOK: u64 = 3;

fn world_with_a_key() -> World {
    World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )])
}

fn listener_of_a_process(socket: &Path) -> UnixListener {
    fs::create_dir_all(socket.parent().unwrap()).unwrap();
    UnixListener::bind(socket).unwrap()
}

fn process_that_ends_and_leaves_its_program_waiting(socket: &Path) -> Receiver<UnixStream> {
    let listener = listener_of_a_process(socket);
    let (left, waiting) = mpsc::channel();
    thread::spawn(move || {
        let (program, _) = listener.accept().unwrap();
        drop(listener);
        left.send(program)
    });
    waiting
}

fn process_that_ends_and_cuts_its_program(socket: &Path) {
    let listener = listener_of_a_process(socket);
    thread::spawn(move || listener.accept().map(drop));
}

fn surroundings_that_start<Start: Fn() -> io::Result<()>>(
    start: Start,
) -> (SurroundingsOfARun<Start>, Receiver<ToldOfARun>) {
    let (told, told_of_the_run) = mpsc::channel();
    (SurroundingsOfARun { start, told }, told_of_the_run)
}

fn no_process() -> io::Result<()> {
    Err(io::Error::other("no process is to be started"))
}

#[track_caller]
fn in_time<Told: Send + 'static>(ask: impl FnOnce() -> Told + Send + 'static) -> Told {
    let (told, answer) = mpsc::channel();
    thread::spawn(move || told.send(ask()));
    answer.recv_timeout(MOST_TIME_OF_AN_ASK).unwrap()
}

fn is_closed_by_a_lock(socket: PathBuf) -> bool {
    in_time(move || client::lock(&socket)).is_ok()
}

fn is_told_as_closed(socket: PathBuf) -> bool {
    matches!(in_time(move || client::state(&socket)), Ok(State::Closed))
}

#[test]
fn a_lock_ends_when_the_process_ended_and_left_it_waiting() {
    let world = World::new();
    let socket = world.places().socket;
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&socket);

    assert!(is_closed_by_a_lock(socket));
}

#[test]
fn a_lock_ends_when_the_process_ended_and_cut_it() {
    let world = World::new();
    let socket = world.places().socket;
    process_that_ends_and_cuts_its_program(&socket);

    assert!(is_closed_by_a_lock(socket));
}

#[test]
fn a_lock_that_a_process_left_waiting_ends_the_process_that_came_after_it() {
    let world = world_with_a_key();
    let socket = world.places().socket;
    let waiting = process_that_ends_and_leaves_its_program_waiting(&socket);
    let folder = world.folder.clone();

    let is_locked = in_time(move || {
        let socket_of_the_lock = socket.clone();
        let lock = thread::spawn(move || client::lock(&socket_of_the_lock));
        let _waiting = waiting.recv().unwrap();
        fs::remove_file(socket).unwrap();
        let agent = start_agent_in(folder, no_service());
        let is_locked = lock.join().unwrap().is_ok();
        agent.join().unwrap();
        is_locked
    });

    assert!(is_locked);
}

#[test]
fn the_keys_are_closed_when_the_process_ended_and_left_the_question_for_them_waiting() {
    let world = World::new();
    let socket = world.places().socket;
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&socket);

    assert!(is_told_as_closed(socket));
}

#[test]
fn the_keys_are_closed_when_the_process_ended_and_cut_the_question_for_them() {
    let world = World::new();
    let socket = world.places().socket;
    process_that_ends_and_cuts_its_program(&socket);

    assert!(is_told_as_closed(socket));
}

#[test]
fn a_run_needs_a_person_when_the_process_ended_and_left_it_waiting() {
    let world = World::new();
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&world.places().socket);

    let look = in_time(move || world.look_of_a_run(&names_of(&["measuring-1"])));

    assert!(matches!(look, Ok(Look::NeedsAPerson { .. })));
}

#[test]
fn a_run_opens_the_keys_with_a_new_process_when_the_one_it_asked_ended_and_left_it_waiting() {
    let world = world_with_a_key();
    let socket = world.places().socket;
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&socket);
    let folder = world.folder.clone();

    let is_granted = in_time(move || {
        let (surroundings, _told) = surroundings_that_start(|| {
            start_agent_in(folder.clone(), no_service());
            Ok(())
        });
        let order = order_of(names_of(&["measuring-1"]), "true");
        client::run_at_the_mac(&socket, (&order, &[], None), (&surroundings, &|| true)).is_ok()
    });

    assert!(is_granted);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn an_older_process_that_ended_and_left_its_program_waiting_is_ended() {
    let world = World::new();
    let socket = world.places().socket;
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&socket);

    let has_ended = in_time(move || {
        let (surroundings, _told) = surroundings_that_start(no_process);
        client::end_an_older_process_at(&socket, &surroundings)
    });

    assert!(has_ended.unwrap());
}

#[test]
fn no_login_is_held_when_the_process_ended_and_left_the_question_for_it_waiting() {
    let world = World::new();
    let socket = world.places().socket;
    let _waiting = process_that_ends_and_leaves_its_program_waiting(&socket);

    let held = in_time(move || client::held_login(&socket, PAGE, &|| true));

    assert!(held.unwrap().is_none());
}

#[test]
fn a_run_that_waited_for_its_presence_asks_once_and_leaves_no_trouble_in_the_record_of_the_process()
{
    let world = world_with_a_key();
    let agent = world.start_agent(no_service());
    world.answer_the_next_prompts_after(SECONDS_OF_A_PROMPT_THAT_IS_LONGER_THAN_A_LOOK);

    let status = world.run(&order_of(names_of(&["measuring-1"]), "exit 0"));
    client::lock(&world.places().socket).unwrap();
    when(|| agent.is_finished());

    let log = fs::read_to_string(world.folder.join("log")).unwrap();
    assert_eq!(status.unwrap(), 0);
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(log, "닫았습니다. 멈춘 실행: 0\n");
}
