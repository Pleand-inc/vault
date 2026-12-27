#![cfg(test)]

use crate::standing::{
    failure_of_a_stand_of, standing_of, standing_whose_pauses_the_test_ends, Stood, Watch,
};
use crate::support::{
    answer_on, ask_on, asked, entries_of, error_of, key_entry, key_entry_in, names_in, names_of,
    no_service, order_of, program_whose_presence_is_given, service, value_of, when, GivingProgram,
    Granted, Home, Recorded, Reply, Service, World,
};
use crate::written_program::write_a_program;
use std::fs;
use std::io::Write;
use std::net::TcpStream;
use std::process::Output;
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::client::{self, Failure, State};
use vault_key::protocol::{Answer, Ask, Names, Why};

const AN_ADDRESS: &str = "https://localhost:1/";
const NOT_ASKED: &str = "measuring-1";
const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(300);
const LONGER_THAN_A_PROGRAM_HAS_FOR_ITS_ASK: Duration = Duration::from_secs(6);

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn bearer(name: &str) -> String {
    key_entry(name, AN_ADDRESS, "bearer")
}

fn world_of(entries: &[String]) -> (World, JoinHandle<()>) {
    let world = World::with_keys(entries);
    let agent = world.start_agent(no_service());
    (world, agent)
}

fn world_with_the_asked_keys(names: &[&str]) -> (World, JoinHandle<()>) {
    let entries: Vec<String> = names
        .iter()
        .map(|name| asked(&bearer(name)))
        .chain([bearer(NOT_ASKED)])
        .collect();
    world_of(&entries)
}

fn opened_by_the_presence_for_another_key(world: &World) {
    drop(world.grant_of(&names_of(&[NOT_ASKED])).unwrap());
    assert_eq!(world.prompts().len(), 1);
}

fn is_let_through(world: &World, names: &[&str]) -> bool {
    world.grant_of(&names_of(names)).is_ok()
}

fn why_of(world: &World, names: &[&str]) -> Why {
    match world.grant_of(&names_of(names)) {
        Ok(_) => panic!("{names:?} was let through"),
        Err(why) => why,
    }
}

fn prompts_after_the_first(world: &World) -> Vec<String> {
    world.prompts().split_off(1)
}

fn locked_and_started_again(world: &World, agent: JoinHandle<()>) {
    client::lock(&world.places().socket).unwrap();
    world.start_agent_after(agent, no_service());
}

#[test]
fn a_key_that_becomes_an_asked_key_while_the_keys_are_open_is_asked_for_after_the_next_opening() {
    let (world, agent) = world_of(&[bearer("first"), bearer("second")]);
    assert!(is_let_through(&world, &["second"]));

    world.write_vault(&entries_of(&[asked(&bearer("first")), bearer("second")]));
    let before_the_lock = is_let_through(&world, &["first"]);
    let prompts_before_the_lock = world.prompts().len();
    locked_and_started_again(&world, agent);
    assert!(is_let_through(&world, &["second"]));
    let prompts_of_the_opening = world.prompts().len();
    assert!(is_let_through(&world, &["first"]));

    let prompts = world.prompts();
    assert!(before_the_lock);
    assert_eq!(prompts_before_the_lock, 1);
    assert_eq!(prompts_of_the_opening, 2);
    assert_eq!(prompts.len(), 3);
    assert!(prompts[2].contains("first"), "{prompts:?}");
}

#[test]
fn a_key_that_is_no_longer_an_asked_key_is_asked_for_until_the_next_opening() {
    let (world, agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);

    world.write_vault(&entries_of(&[bearer("first"), bearer(NOT_ASKED)]));
    world.refuse_the_next_prompts();
    let before_the_lock = why_of(&world, &["first"]);
    world.let_the_person_answer_the_next_prompts();
    locked_and_started_again(&world, agent);
    assert!(is_let_through(&world, &[NOT_ASKED]));
    let prompts_of_the_openings = world.prompts().len();
    let after_the_lock = is_let_through(&world, &["first"]);

    assert_eq!(before_the_lock, Why::PresenceRefused);
    assert!(after_the_lock);
    assert_eq!(world.prompts().len(), prompts_of_the_openings);
}

#[test]
fn a_standing_address_serves_a_key_that_became_an_asked_key_after_the_opening() {
    let service = service(ok);
    let first = key_entry("first", &service.address("/"), "bearer");
    let world = World::with_keys(std::slice::from_ref(&first));
    world.start_agent_for(&service);
    assert!(is_let_through(&world, &["first"]));
    world.write_vault(&entries_of(&[asked(&first)]));

    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("first"))
    );
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn an_asked_key_is_asked_for_by_its_name_and_its_environment_before_the_command_starts() {
    let (world, _agent) = world_of(&[
        asked(&key_entry_in("production", "records", AN_ADDRESS)),
        bearer(NOT_ASKED),
    ]);
    opened_by_the_presence_for_another_key(&world);
    world.set_minutes_after_the_start(10);
    let started = world.folder.join("started");
    let order = order_of(
        names_in("production", &["records"]),
        &format!("touch '{}'", started.display()),
    );
    world.hold_the_next_prompts();

    let status = thread::scope(|scope| {
        let run = scope.spawn(|| world.run(&order));
        when(|| world.prompts().len() == 2);
        thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
        assert!(!started.exists());
        world.let_the_held_prompts_end();
        run.join().unwrap().unwrap()
    });

    let prompts = prompts_after_the_first(&world);
    assert_eq!(status, 0);
    assert!(started.exists());
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("records"), "{prompts:?}");
    assert!(prompts[0].contains("production"), "{prompts:?}");
}

#[test]
fn an_approval_is_of_the_key_of_one_environment_alone() {
    let (world, _agent) = world_of(&[
        asked(&key_entry_in("production", "records", AN_ADDRESS)),
        asked(&key_entry_in("staging", "records", AN_ADDRESS)),
        bearer(NOT_ASKED),
    ]);
    opened_by_the_presence_for_another_key(&world);
    assert!(world
        .grant_of(&names_in("production", &["records"]))
        .is_ok());

    world.set_minutes_after_the_start(1);
    assert!(world.grant_of(&names_in("staging", &["records"])).is_ok());

    let prompts = prompts_after_the_first(&world);
    assert_eq!(prompts.len(), 2);
    assert!(prompts[1].contains("records"), "{prompts:?}");
    assert!(prompts[1].contains("staging"), "{prompts:?}");
}

#[test]
fn each_asked_key_of_a_run_is_asked_for_by_itself_in_the_order_of_the_run() {
    let (world, _agent) = world_of(&[
        asked(&bearer("first")),
        bearer("second"),
        asked(&bearer("third")),
        bearer(NOT_ASKED),
    ]);
    opened_by_the_presence_for_another_key(&world);

    assert!(is_let_through(&world, &["first", "second", "third"]));

    let prompts = prompts_after_the_first(&world);
    assert_eq!(prompts.len(), 2);
    assert!(prompts[0].contains("first"), "{prompts:?}");
    assert!(prompts[1].contains("third"), "{prompts:?}");
}

#[test]
fn names_that_are_refused_ask_for_no_approval() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);

    let why = why_of(&world, &["first", "absent"]);

    assert_eq!(
        why,
        Why::NoKey {
            name: String::from("absent")
        }
    );
    assert_eq!(world.prompts().len(), 1);
}

fn run_without_a_program(names: Names) -> Ask {
    Ask::RunOfNames {
        names,
        program: None,
    }
}

#[test]
fn a_program_that_speaks_to_the_process_itself_is_answered_after_the_approval() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);
    world.hold_the_next_prompts();

    let answer = thread::scope(|scope| {
        let asking = scope.spawn(|| world.ask(&run_without_a_program(names_of(&["first"]))));
        when(|| world.prompts().len() == 2);
        thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
        assert!(!asking.is_finished());
        world.let_the_held_prompts_end();
        asking.join().unwrap()
    });

    assert!(matches!(answer, Answer::Run { .. }), "{answer:?}");
    assert!(world.prompts()[1].contains("first"));
}

#[test]
fn a_run_and_a_state_that_start_during_the_prompt_for_an_asked_key_go_on_after_it() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);
    world.hold_the_next_prompts();

    thread::scope(|scope| {
        let approved = scope.spawn(|| is_let_through(&world, &["first"]));
        when(|| world.prompts().len() == 2);
        let run = scope.spawn(|| world.run(&order_of(names_of(&[NOT_ASKED]), "exit 0")));
        let state = scope.spawn(|| client::state(&world.places().socket));
        thread::sleep(LONGER_THAN_A_PROGRAM_HAS_FOR_ITS_ASK);
        assert!(!run.is_finished());
        assert!(!state.is_finished());
        world.let_the_held_prompts_end();

        assert!(approved.join().unwrap());
        assert_eq!(run.join().unwrap().unwrap(), 0);
        assert!(matches!(state.join().unwrap().unwrap(), State::Open { .. }));
    });
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn a_lock_during_the_prompt_for_an_asked_key_closes_the_keys_after_it() {
    let (world, agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);
    world.hold_the_next_prompts();

    thread::scope(|scope| {
        let approved = scope.spawn(|| is_let_through(&world, &["first"]));
        when(|| world.prompts().len() == 2);
        let lock = scope.spawn(|| client::lock(&world.places().socket));
        thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
        assert!(!lock.is_finished());
        world.let_the_held_prompts_end();

        assert!(approved.join().unwrap());
        lock.join().unwrap().unwrap();
    });
    agent.join().unwrap();
}

fn asked_and_not_asked_at(service: &Service, names: &[&str]) -> World {
    let address = service.address("/");
    let entries: Vec<String> = names
        .iter()
        .map(|name| asked(&key_entry(name, &address, "bearer")))
        .chain([key_entry(NOT_ASKED, &address, "bearer")])
        .collect();
    let world = World::with_keys(&entries);
    world.start_agent_for(service);
    world
}

#[test]
fn a_request_of_a_run_that_goes_on_is_answered_while_the_prompt_is_shown() {
    let service = service(ok);
    let world = asked_and_not_asked_at(&service, &["first"]);
    let going = world.grant_of(&names_of(&[NOT_ASKED])).unwrap();
    world.hold_the_next_prompts();

    thread::scope(|scope| {
        let approved = scope.spawn(|| is_let_through(&world, &["first"]));
        when(|| world.prompts().len() == 2);
        let got = going.sends_after_bearer("/v1/models").unwrap();
        assert!(!approved.is_finished());
        world.let_the_held_prompts_end();

        assert_eq!(got.status, 200);
        assert!(approved.join().unwrap());
    });
}

#[test]
fn a_prompt_that_the_person_cancels_ends_the_run_and_leaves_the_keys_and_the_approvals() {
    let (world, _agent) = world_with_the_asked_keys(&["first", "second"]);
    opened_by_the_presence_for_another_key(&world);
    world.refuse_the_prompts_that_name("second");
    let started = world.folder.join("started");
    let order = order_of(
        names_of(&["first", "second"]),
        &format!("touch '{}'", started.display()),
    );

    let failure = world.run(&order).unwrap_err();
    let prompts_of_the_run = prompts_after_the_first(&world);
    let another_run = is_let_through(&world, &[NOT_ASKED]);
    let run_of_the_first = is_let_through(&world, &["first"]);

    assert!(matches!(failure, Failure::Refused(Why::PresenceRefused)));
    assert!(!started.exists());
    assert_eq!(prompts_of_the_run.len(), 2);
    assert!(another_run);
    assert!(run_of_the_first);
    assert_eq!(world.prompts().len(), 3);
}

fn home_opened_for_a_key_that_is_not_asked() -> (Home, GivingProgram) {
    let home = Home::with_a_vault();
    home.world
        .write_vault(&entries_of(&[asked(&bearer("records")), bearer(NOT_ASKED)]));
    let giving = program_whose_presence_is_given(&home);
    let opened = output_of_a_run(&giving, &home, (NOT_ASKED, "exit 0"));
    assert_eq!(opened.status.code(), Some(0), "{}", error_of(&opened));
    assert_eq!(home.world.prompts().len(), 1);
    (home, giving)
}

fn output_of_a_run(giving: &GivingProgram, home: &Home, (name, script): (&str, &str)) -> Output {
    giving.output(
        home,
        &["run", name, "ADDRESS", "TOKEN", "--", "sh", "-c", script],
    )
}

fn output_of_a_run_of_the_asked_key(home: &Home, giving: &GivingProgram) -> Output {
    let started = home.folder.join("started");
    let script = format!("touch '{}'", started.display());
    let output = output_of_a_run(giving, home, ("records", &script));
    assert_eq!(output.status.code(), Some(1), "{}", error_of(&output));
    assert!(!started.exists());
    output
}

fn assert_the_other_key_is_open_without_a_presence(home: &Home, giving: &GivingProgram) {
    let prompts = home.world.prompts().len();
    let output = output_of_a_run(giving, home, (NOT_ASKED, "exit 0"));
    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert_eq!(home.world.prompts().len(), prompts);
}

#[test]
fn an_asked_key_on_a_mac_without_a_presence_file_is_refused_with_enroll_and_the_path_of_vault() {
    let (home, giving) = home_opened_for_a_key_that_is_not_asked();
    fs::remove_file(home.world.places().presence_file).unwrap();

    let output = output_of_a_run_of_the_asked_key(&home, &giving);

    let error = error_of(&output);
    let vault = fs::canonicalize(&giving.program)
        .unwrap()
        .with_file_name("vault");
    assert!(error.contains("vault key enroll"), "{error}");
    assert!(
        error.contains(&format!("{} 입니다", vault.display())),
        "{error}"
    );
    assert_eq!(home.world.prompts().len(), 1);
    assert_the_other_key_is_open_without_a_presence(&home, &giving);
}

#[test]
fn an_asked_key_whose_presence_file_does_not_open_the_vault_is_refused_with_enroll() {
    let (home, giving) = home_opened_for_a_key_that_is_not_asked();
    home.world
        .write_vault_with(&[7; 32], &entries_of(&[asked(&bearer("records"))]));

    let output = output_of_a_run_of_the_asked_key(&home, &giving);

    assert!(error_of(&output).contains("vault key enroll"));
    assert_the_other_key_is_open_without_a_presence(&home, &giving);
}

#[test]
fn a_program_of_the_presence_that_fails_ends_the_run_with_what_failed_and_leaves_the_keys_open() {
    let (home, giving) = home_opened_for_a_key_that_is_not_asked();

    write_a_program(
        &giving.helper(),
        "cat > /dev/null; echo 'what failed in the program' >&2; exit 4",
    );
    let of_a_failure = output_of_a_run_of_the_asked_key(&home, &giving);
    fs::remove_file(giving.helper()).unwrap();
    let of_a_missing_program = output_of_a_run_of_the_asked_key(&home, &giving);

    assert!(error_of(&of_a_failure).contains("what failed in the program"));
    assert!(error_of(&of_a_missing_program).contains("인증 도우미를 시작하지 못했습니다"));
    assert_the_other_key_is_open_without_a_presence(&home, &giving);
}

struct Lasting {
    settings: &'static str,
    settings_after_the_approval: &'static str,
    seconds_within: u64,
    seconds_after: u64,
}

fn assert_the_approval_lasts(lasting: &Lasting) {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    world.write_the_settings(lasting.settings);
    opened_by_the_presence_for_another_key(&world);
    assert!(is_let_through(&world, &["first"]));
    world.write_the_settings(lasting.settings_after_the_approval);

    world.set_seconds_after_the_start(lasting.seconds_within);
    assert!(is_let_through(&world, &["first"]));
    let prompts_within = world.prompts().len();
    world.set_seconds_after_the_start(lasting.seconds_after);
    assert!(is_let_through(&world, &["first"]));

    assert_eq!(prompts_within, 2, "{}", lasting.settings);
    assert_eq!(world.prompts().len(), 3, "{}", lasting.settings);
}

#[test]
fn an_approval_holds_for_15_minutes_on_the_clock_of_the_day_and_a_later_run_does_not_lengthen_it() {
    assert_the_approval_lasts(&Lasting {
        settings: "{}",
        settings_after_the_approval: "{}",
        seconds_within: 14 * 60,
        seconds_after: 16 * 60,
    });
}

#[test]
fn an_approval_has_the_length_that_the_settings_file_gave_when_it_was_given() {
    assert_the_approval_lasts(&Lasting {
        settings: r#"{"askedMinutes":60}"#,
        settings_after_the_approval: r#"{"askedMinutes":480}"#,
        seconds_within: 59 * 60,
        seconds_after: 61 * 60,
    });
}

#[test]
fn the_ends_of_the_range_of_the_minutes_of_an_approval_are_taken() {
    for (settings, seconds_within, seconds_after) in [
        (r#"{"askedMinutes":1}"#, 30, 61),
        (
            r#"{"askedMinutes":480,"keyMinutes":1440}"#,
            479 * 60,
            481 * 60,
        ),
    ] {
        assert_the_approval_lasts(&Lasting {
            settings,
            settings_after_the_approval: settings,
            seconds_within,
            seconds_after,
        });
    }
}

#[test]
fn an_approval_ends_with_the_keys_when_they_are_locked() {
    let (world, agent) = world_with_the_asked_keys(&["first"]);
    assert!(is_let_through(&world, &["first"]));
    assert_eq!(world.prompts().len(), 1);

    locked_and_started_again(&world, agent);
    world.set_minutes_after_the_start(1);
    assert!(is_let_through(&world, &["first"]));

    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn an_approval_ends_with_the_window_of_the_keys() {
    let (world, agent) = world_with_the_asked_keys(&["first"]);
    world.set_key_minutes(5);
    assert!(is_let_through(&world, &["first"]));
    assert_eq!(world.prompts().len(), 1);

    world.set_minutes_after_the_start(6);
    world.start_agent_after(agent, no_service());
    assert!(is_let_through(&world, &["first"]));

    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn an_approval_within_the_window_does_not_lengthen_the_window() {
    let (world, agent) = world_with_the_asked_keys(&["first"]);
    opened_by_the_presence_for_another_key(&world);

    world.set_minutes_after_the_start(475);
    assert!(is_let_through(&world, &["first"]));
    world.set_minutes_after_the_start(481);
    world.start_agent_after(agent, no_service());
    assert!(is_let_through(&world, &[NOT_ASKED]));

    assert_eq!(world.prompts().len(), 3);
}

#[test]
fn the_presence_that_opens_the_keys_for_an_asked_key_approves_it() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);

    assert!(is_let_through(&world, &["first"]));
    let prompts_of_the_first = world.prompts().len();
    world.set_minutes_after_the_start(60);
    assert!(is_let_through(&world, &[NOT_ASKED]));

    assert_eq!(prompts_of_the_first, 1);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_later_asked_key_that_the_opening_did_not_name_is_asked_for_by_itself() {
    let (world, _agent) = world_of(&[bearer("first"), asked(&bearer("second"))]);

    assert!(is_let_through(&world, &["first", "second"]));

    let prompts = world.prompts();
    assert_eq!(prompts.len(), 2);
    assert!(prompts[0].contains("first"), "{prompts:?}");
    assert!(prompts[1].contains("second"), "{prompts:?}");
}

pub fn assert_says_that_the_keys_are_closed(run: &Granted) {
    let got = run.sends_after_bearer("/v1/models").unwrap();
    assert_eq!(got.status, 403);
    assert!(got.text().contains("키가 닫혔습니다"), "{}", got.text());
}

#[test]
fn the_end_of_an_approval_closes_the_run_of_its_key_and_no_other() {
    let service = service(ok);
    let world = asked_and_not_asked_at(&service, &["first"]);
    let of_the_asked_key = world.grant_of(&names_of(&["first"])).unwrap();
    let of_another_key = world.grant_of(&names_of(&[NOT_ASKED])).unwrap();

    world.set_minutes_after_the_start(16);
    assert_says_that_the_keys_are_closed(&of_the_asked_key);
    let received_nothing = service.received_nothing();
    let got = of_another_key.sends_after_bearer("/v1/models").unwrap();

    assert!(received_nothing);
    assert_eq!(got.status, 200);
    assert_eq!(world.prompts().len(), 1);
}

pub fn sent_in_the_background(run: &Granted) -> TcpStream {
    let mut connection = TcpStream::connect(&run.address).unwrap();
    write!(
        connection,
        "GET /v1/models HTTP/1.1\r\nhost: {}\r\nauthorization: Bearer {}\r\n\r\n",
        run.address, run.token
    )
    .unwrap();
    connection
}

pub fn service_that_holds_its_answer_until(released: Receiver<()>) -> Service {
    service(move |_request| {
        released.recv().unwrap();
        Reply::of(200, "the answer of the service")
    })
}

#[test]
fn an_answer_that_began_after_the_approval_ended_reaches_the_command_whole() {
    let (release, released) = mpsc::channel();
    let service = service_that_holds_its_answer_until(released);
    let world = asked_and_not_asked_at(&service, &["first"]);
    let run = world.grant_of(&names_of(&["first"])).unwrap();
    let connection = sent_in_the_background(&run);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);

    world.set_minutes_after_the_start(16);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    release.send(()).unwrap();
    let got = answer_on(connection).unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(got.text(), "the answer of the service");
}

#[test]
fn an_answer_that_goes_on_when_the_approval_ends_reaches_the_command_whole() {
    let service = service(|_request| Reply {
        parts: ["one ", "two ", "three"].map(Vec::from).to_vec(),
        pause: Duration::from_millis(400),
        ..Reply::of(200, "")
    });
    let world = asked_and_not_asked_at(&service, &["first"]);
    let run = world.grant_of(&names_of(&["first"])).unwrap();
    let connection = sent_in_the_background(&run);
    service.received();

    world.set_minutes_after_the_start(16);
    let ended_at = Instant::now();
    let got = answer_on(connection).unwrap();

    assert_eq!(got.text(), "one two three");
    assert!(ended_at.elapsed() > TIME_IN_WHICH_NOTHING_HAPPENS);
}

#[test]
fn a_run_of_two_asked_keys_is_served_until_the_first_of_their_approvals_ends() {
    let service = service(ok);
    let world = asked_and_not_asked_at(&service, &["first", "second"]);
    assert!(is_let_through(&world, &["second"]));
    world.set_minutes_after_the_start(10);
    let run = world.grant_of(&names_of(&["first", "second"])).unwrap();

    world.set_minutes_after_the_start(16);
    assert_says_that_the_keys_are_closed(&run);

    assert!(service.received_nothing());
}

#[test]
fn a_later_approval_does_not_open_the_run_again_whose_approval_ended() {
    let service = service(ok);
    let world = asked_and_not_asked_at(&service, &["first"]);
    let before = world.grant_of(&names_of(&["first"])).unwrap();
    world.set_minutes_after_the_start(16);

    let after = world.grant_of(&names_of(&["first"])).unwrap();
    assert_says_that_the_keys_are_closed(&before);
    let got = after.sends_after_bearer("/v1/models").unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(world.prompts().len(), 2);
}

fn assert_asks_for_a_new_code(why: &Why) {
    assert!(matches!(why, Why::NewCodeNeeded { .. }), "{why}");
    assert!(why.to_string().contains("인증 앱의 새 코드"), "{why}");
}

#[test]
fn the_asked_keys_of_a_code_are_open_for_15_minutes_and_the_others_until_the_window_ends() {
    let world = World::with_keys(&[asked(&bearer("first")), bearer(NOT_ASKED)]);
    world.start_holding(no_service());

    world.set_minutes_after_the_start(14);
    let within = is_let_through(&world, &["first"]);
    world.set_minutes_after_the_start(16);
    let after = why_of(&world, &["first"]);
    let another = is_let_through(&world, &[NOT_ASKED]);

    assert!(within);
    assert_asks_for_a_new_code(&after);
    assert!(another);
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn each_asked_key_of_a_code_is_open_for_the_minutes_that_the_settings_gave_when_it_opened() {
    let world = World::with_keys(&[asked(&bearer("first")), asked(&bearer("second"))]);
    world.write_the_settings(r#"{"askedMinutes":60}"#);
    world.start_holding(no_service());
    world.write_the_settings(r#"{"askedMinutes":480}"#);

    world.set_minutes_after_the_start(59);
    let within = ["first", "second"].map(|name| is_let_through(&world, &[name]));
    world.set_minutes_after_the_start(61);
    let after = ["first", "second"].map(|name| why_of(&world, &[name]));

    assert_eq!(within, [true, true]);
    for why in after {
        assert_asks_for_a_new_code(&why);
    }
}

#[test]
fn a_new_code_opens_the_asked_keys_again() {
    let world = World::with_keys(&[asked(&bearer("first"))]);
    let held = world.start_holding(no_service());
    world.set_minutes_after_the_start(16);
    assert_asks_for_a_new_code(&why_of(&world, &["first"]));

    client::lock(&world.places().socket).unwrap();
    world.clear_the_socket_of(held);
    world.start_holding(no_service());

    assert!(is_let_through(&world, &["first"]));
    assert_eq!(world.prompts(), Vec::<String>::new());
}

fn assert_names_the_asked_minutes(why: &Why) {
    let message = why.to_string();
    assert!(message.contains("askedMinutes"), "{message}");
    assert!(message.contains("1 에서 480"), "{message}");
}

const MINUTES_OUTSIDE_THE_RANGE: [&str; 4] = ["0", "481", r#""60""#, "1.5"];

fn settings_with(minutes: &str) -> String {
    format!(r#"{{"askedMinutes":{minutes}}}"#)
}

#[test]
fn asked_minutes_outside_the_range_open_no_key() {
    for minutes in MINUTES_OUTSIDE_THE_RANGE {
        let (world, _agent) = world_of(&[bearer(NOT_ASKED)]);
        world.write_the_settings(&settings_with(minutes));

        let why = why_of(&world, &[NOT_ASKED]);

        assert_names_the_asked_minutes(&why);
        assert_eq!(world.prompts(), Vec::<String>::new(), "{minutes}");
    }
}

#[test]
fn asked_minutes_outside_the_range_approve_no_key_and_leave_the_open_and_the_approved_ones() {
    for minutes in MINUTES_OUTSIDE_THE_RANGE {
        let (world, _agent) = world_with_the_asked_keys(&["approved", "not-approved"]);
        assert!(is_let_through(&world, &["approved"]));
        world.write_the_settings(&settings_with(minutes));

        let why = why_of(&world, &["not-approved"]);

        assert_names_the_asked_minutes(&why);
        assert!(is_let_through(&world, &["approved"]), "{minutes}");
        assert!(is_let_through(&world, &[NOT_ASKED]), "{minutes}");
        assert_eq!(world.prompts().len(), 1, "{minutes}");
    }
}

fn assert_is_refused_a_standing_address(world: &World, names: &[&str]) {
    let (failure, port_has_no_listener) =
        failure_of_a_stand_of(world, names_of(names), &service(ok));

    let message = failure.to_string();
    let asked_key = names.last().unwrap();
    assert!(
        matches!(
            failure,
            Failure::Refused(Why::AskedKeyAtAStandingAddress { .. })
        ),
        "{message}"
    );
    assert!(message.contains(asked_key), "{message}");
    assert!(message.contains("vault key run"), "{message}");
    assert!(port_has_no_listener, "{names:?}");
}

#[test]
fn a_standing_address_of_an_asked_key_is_refused_without_a_presence_while_the_keys_are_open() {
    let (world, _agent) = world_of(&[
        asked(&bearer("not-approved")),
        asked(&bearer("approved")),
        bearer("first"),
    ]);
    assert!(is_let_through(&world, &["approved"]));
    world.set_minutes_after_the_start(1);

    for names in [
        &["not-approved"][..],
        &["approved"],
        &["first", "not-approved"],
    ] {
        assert_is_refused_a_standing_address(&world, names);
    }

    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn the_presence_that_opens_the_keys_for_a_standing_address_approves_no_asked_key() {
    let world = World::with_keys(&[asked(&bearer("first"))]);

    assert_is_refused_a_standing_address(&world, &["first"]);
    let prompts_of_stand = world.prompts().len();
    world.set_minutes_after_the_start(1);
    assert!(is_let_through(&world, &["first"]));

    assert_eq!(prompts_of_stand, 1);
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn another_program_is_given_no_standing_address_of_an_approved_asked_key() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    assert!(is_let_through(&world, &["first"]));
    world.set_minutes_after_the_start(1);

    let answer = world.ask(&Ask::StandOfNames {
        names: names_of(&["first"]),
        port: 18100,
        token: "t".repeat(32),
    });

    assert!(
        matches!(
            answer,
            Answer::Refused {
                why: Why::AskedKeyAtAStandingAddress { .. }
            }
        ),
        "{answer:?}"
    );
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_standing_address_whose_key_became_an_asked_key_goes_on_without_it_after_the_next_opening() {
    let service = service(ok);
    let first = key_entry("first", &service.address("/"), "bearer");
    let world = World::with_keys(std::slice::from_ref(&first));
    let (stood, watch): (Stood, Watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    world.write_vault(&entries_of(&[asked(&first)]));

    let before = stood.send_with_the_token("/v1/models").unwrap();
    client::lock(&world.places().socket).unwrap();
    let message = watch.until_it_asks_again_after_60_seconds();
    let after = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(before.status, 200);
    assert!(message.contains("first"), "{message}");
    assert!(message.contains("vault key run"), "{message}");
    assert!(!stood.has_ended());
    assert_eq!(after.status, 503);
    assert_eq!(after.header("retry-after"), "1");
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn a_run_that_was_approved_after_the_window_ended_during_its_prompt_is_not_let_through() {
    let (world, _agent) = world_with_the_asked_keys(&["first"]);
    let mut going = world.grant_of(&names_of(&[NOT_ASKED])).unwrap();
    world.hold_the_next_prompts();

    let why = thread::scope(|scope| {
        let asking = scope.spawn(|| why_of(&world, &["first"]));
        when(|| world.prompts().len() == 2);
        world.set_minutes_after_the_start(481);
        world.let_the_held_prompts_end();
        asking.join().unwrap()
    });

    assert_eq!(why, Why::KeysNotOpen);
    assert_eq!(
        ask_on(
            &mut going.going_while_it_is_held,
            &Ask::EndRun { status: None }
        ),
        Answer::EndRecorded
    );
}
