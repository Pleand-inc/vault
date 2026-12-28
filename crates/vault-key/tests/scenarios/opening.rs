#![cfg(test)]

use crate::mac_with_added_keys::script_that_marks;
use crate::support::{
    answer_to_a_line, ask_on, entries_of, key_entry, names_of, order_of, when, World,
    SECONDS_AT_THE_START,
};
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::os::unix::net::UnixStream;
use std::thread;
use std::time::Duration;
use vault_key::agent;
use vault_key::client;
use vault_key::protocol::{Answer, Ask, Why};
use vault_key::sender::Sender;

const TIME_BETWEEN_THE_PARTS_OF_AN_ASK: Duration = Duration::from_millis(200);

fn no_service() -> Sender {
    Sender::with_roots(Vec::new()).unwrap()
}

fn two_keys() -> [String; 2] {
    [
        key_entry("measuring-1", "https://localhost:1/v1/", "x-api-key"),
        key_entry("records", "https://localhost:1/records/", "sigv4"),
    ]
}

fn open(name: &str) -> Ask {
    Ask::Open {
        name: name.to_owned(),
    }
}

fn run(name: &str) -> Ask {
    Ask::Run {
        name: name.to_owned(),
    }
}

fn why_of(answer: Answer) -> Why {
    let Answer::Refused { why } = answer else {
        panic!("not refused: {answer:?}");
    };
    why
}

#[test]
fn presence_is_asked_once_with_a_reason_that_holds_the_name_of_the_key() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());

    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    let prompts = world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("measuring-1"));
}

#[test]
fn a_person_who_refuses_opens_no_key() {
    let world = World::with_keys(&two_keys());
    world.refuse_the_next_prompts();
    world.start_agent(no_service());

    let why = why_of(world.ask(&open("measuring-1")));

    assert_eq!(why, Why::PresenceRefused);
    assert!(why.to_string().contains("키를 열지 못했습니다"));
}

#[test]
fn a_mac_without_a_presence_file_is_told_to_enroll_and_is_asked_no_presence() {
    let world = World::new();
    world.write_vault(&entries_of(&two_keys()));
    world.start_agent(no_service());

    let why = why_of(world.ask(&open("measuring-1")));

    assert_eq!(why, Why::NotEnrolled);
    assert!(why.to_string().contains("vault key enroll"));
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn a_presence_file_with_the_id_of_another_vault_is_no_enrollment() {
    let world = World::new();
    world.write_vault(&entries_of(&two_keys()));
    let another = World::with_keys(&two_keys());
    fs::copy(another.places().presence_file, world.places().presence_file).unwrap();
    world.start_agent(no_service());

    assert_eq!(why_of(world.ask(&open("measuring-1"))), Why::NotEnrolled);
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn a_presence_file_that_does_not_open_the_vault_is_told_to_enroll_again() {
    let world = World::with_keys(&two_keys());
    world.write_vault_with(&[7; 32], &entries_of(&two_keys()));
    world.start_agent(no_service());

    let why = why_of(world.ask(&open("measuring-1")));

    assert_eq!(why, Why::PresenceStale);
    assert!(why.to_string().contains("vault key enroll"));
}

#[test]
fn a_second_run_within_the_window_opens_another_key_without_a_presence() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    world.set_minutes_after_the_start(10);
    let mut connection = world.connect();
    assert_eq!(ask_on(&mut connection, &open("records")), Answer::Opened);
    let answer = ask_on(&mut connection, &run("records"));

    assert!(matches!(answer, Answer::Run { .. }));
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn the_window_is_480_minutes_from_the_presence_and_not_from_a_later_run() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    world.set_minutes_after_the_start(470);
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
    assert_eq!(world.prompts().len(), 1);

    world.set_minutes_after_the_start(481);
    world.start_agent_after(agent, no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn the_settings_file_gives_the_minutes_of_the_window_below_480_and_above() {
    for minutes in [5_u32, 600] {
        let world = World::with_keys(&two_keys());
        world.set_key_minutes(i64::from(minutes));
        let agent = world.start_agent(no_service());
        assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

        world.set_minutes_after_the_start(u64::from(minutes.saturating_sub(1)));
        assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
        assert_eq!(world.prompts().len(), 1, "{minutes}");

        world.set_minutes_after_the_start(u64::from(minutes.saturating_add(1)));
        world.start_agent_after(agent, no_service());
        assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
        assert_eq!(world.prompts().len(), 2, "{minutes}");
    }
}

#[test]
fn a_window_that_the_settings_file_lengthens_after_the_presence_ends_when_it_was_to_end() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    world.set_key_minutes(1440);
    world.set_minutes_after_the_start(481);
    world.start_agent_after(agent, no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn the_ends_of_the_range_of_the_window_are_taken() {
    for minutes in [1, 1440] {
        let world = World::with_keys(&two_keys());
        world.set_key_minutes(minutes);
        world.start_agent(no_service());

        assert_eq!(world.ask(&open("measuring-1")), Answer::Opened, "{minutes}");
    }
}

#[test]
fn a_window_outside_its_range_opens_nothing_and_asks_no_presence() {
    for minutes in [0, 1441] {
        let world = World::with_keys(&two_keys());
        world.set_key_minutes(minutes);
        world.start_agent(no_service());

        let why = why_of(world.ask(&open("measuring-1")));

        let message = why.to_string();
        assert!(matches!(why, Why::WindowOutOfRange { .. }), "{minutes}");
        assert!(message.contains("keyMinutes"), "{message}");
        assert!(message.contains("1 에서 1440"), "{message}");
        assert_eq!(world.prompts(), Vec::<String>::new());
    }
}

#[test]
fn a_key_that_was_added_after_the_presence_is_not_among_the_open_keys_until_a_new_presence() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
    let started = world.folder.join("started");
    let order = order_of(names_of(&["later"]), &script_that_marks(&started));

    let mut entries = two_keys().to_vec();
    entries.push(key_entry("later", "https://localhost:1/v1/", "x-api-key"));
    world.write_vault(&entries_of(&entries));
    let refused = world.run(&order).unwrap_err();
    let was_started_by_the_first_run = started.exists();
    client::lock(&world.places().socket).unwrap();
    world.start_agent_after(agent, no_service());
    let status = world.run(&order);

    let client::Failure::Refused(why) = refused else {
        panic!("not refused for want of a key: {refused}");
    };
    let message = why.to_string();
    assert_eq!(
        why,
        Why::NoKey {
            name: String::from("later")
        }
    );
    assert!(message.contains("열린 키 가운데 없습니다"), "{message}");
    assert!(message.contains("vault key lock"), "{message}");
    assert!(!was_started_by_the_first_run);
    assert_eq!(status.unwrap(), 0);
    assert!(started.exists());
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn a_name_that_no_key_has_is_refused_with_the_name() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let mut connection = world.connect();
    assert_eq!(ask_on(&mut connection, &open("absent")), Answer::Opened);

    let why = why_of(ask_on(&mut connection, &run("absent")));

    assert!(why.to_string().contains("absent"));
}

#[test]
fn a_name_that_two_keys_have_is_refused() {
    let twice = [
        key_entry("measuring-1", "https://localhost:1/v1/", "x-api-key"),
        key_entry("measuring-1", "https://localhost:1/v2/", "x-api-key"),
    ];
    let world = World::with_keys(&twice);
    world.start_agent(no_service());
    let mut connection = world.connect();
    assert_eq!(
        ask_on(&mut connection, &open("measuring-1")),
        Answer::Opened
    );

    let why = why_of(ask_on(&mut connection, &run("measuring-1")));

    assert_eq!(
        why,
        Why::TwoKeys {
            name: String::from("measuring-1")
        }
    );
    assert!(why.to_string().contains("키가 둘입니다"));
}

#[test]
fn the_keys_are_closed_at_the_minute_the_window_ends() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let mut program = world.connect();
    assert_eq!(ask_on(&mut program, &open("measuring-1")), Answer::Opened);

    world.set_minutes_after_the_start(480);

    assert_eq!(
        why_of(ask_on(&mut program, &run("measuring-1"))),
        Why::KeysNotOpen
    );
}

#[test]
fn a_folder_in_the_place_of_the_socket_is_not_taken_for_a_socket_that_was_left() {
    let world = World::new();
    let socket = world.places().socket;
    fs::create_dir_all(&socket).unwrap();

    let failure = agent::listener_at(&socket).unwrap_err();

    assert!(
        matches!(failure, agent::Failure::SocketNotCleared(_)),
        "{failure}"
    );
    assert!(failure
        .to_string()
        .contains("남은 소켓 파일을 지우지 못했습니다"));
}

#[test]
fn a_run_before_the_keys_were_opened_is_refused() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());

    assert_eq!(why_of(world.ask(&run("measuring-1"))), Why::KeysNotOpen);
}

#[test]
fn a_lock_closes_the_keys_so_that_the_next_run_asks_for_presence_again() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);

    client::lock(&world.places().socket).unwrap();

    world.start_agent_after(agent, no_service());
    assert_eq!(world.ask(&open("measuring-1")), Answer::Opened);
    assert_eq!(world.prompts().len(), 2);
}

#[test]
fn a_lock_ends_well_when_no_process_holds_the_keys() {
    let world = World::with_keys(&two_keys());

    client::lock(&world.places().socket).unwrap();
}

#[test]
fn the_process_answers_to_open_to_run_and_to_close() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    let mut connection = world.connect();

    let opened = ask_on(&mut connection, &open("measuring-1"));
    let given = ask_on(&mut connection, &run("measuring-1"));
    let closed = world.ask(&Ask::Close);

    assert_eq!(opened, Answer::Opened);
    let Answer::Run { address, token } = given else {
        panic!("no run was given: {given:?}");
    };
    assert!(address.starts_with("http://127.0.0.1:"));
    assert_eq!(token.len(), 64);
    assert_eq!(closed, Answer::Closed);
    agent.join().unwrap();
}

#[test]
fn the_state_is_the_end_of_the_window_and_then_closed_without_a_presence() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let _going = world.grant("measuring-1");

    let open = world.ask(&Ask::State);
    world.set_minutes_after_the_start(481);
    let closed = world.ask(&Ask::State);

    assert_eq!(
        open,
        Answer::OpenUntil {
            unix_time: SECONDS_AT_THE_START + 480 * 60
        }
    );
    assert_eq!(closed, Answer::NotOpen);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn the_process_does_not_know_a_request_other_than_the_eight() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let mut connection = world.connect();
    assert_eq!(
        ask_on(&mut connection, &open("measuring-1")),
        Answer::Opened
    );

    let end_of_no_run_of_the_connection = r#"{"ask":"end-run","status":7}"#;
    for line in [
        r#"{"ask":"give","name":"measuring-1"}"#,
        "give measuring-1",
        end_of_no_run_of_the_connection,
    ] {
        assert_eq!(answer_to_a_line(&mut connection, line), Answer::Unknown);
    }
}

fn answer_read_on(connection: &mut BufReader<UnixStream>) -> String {
    let mut answer = String::new();
    connection.read_line(&mut answer).unwrap();
    answer
}

#[test]
fn two_asks_that_arrive_together_get_an_answer_each() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let mut connection = world.connect();

    connection.get_mut().write_all(b"one\ntwo\n").unwrap();

    let unknown = format!("{}\n", serde_json::to_string(&Answer::Unknown).unwrap());
    assert_eq!(answer_read_on(&mut connection), unknown);
    assert_eq!(answer_read_on(&mut connection), unknown);
}

#[test]
fn an_ask_that_arrives_in_two_parts_gets_one_answer() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let mut connection = world.connect();
    let ask = serde_json::to_string(&open("measuring-1")).unwrap();
    let (first, second) = ask.split_at(ask.len() / 2);

    connection.get_mut().write_all(first.as_bytes()).unwrap();
    thread::sleep(TIME_BETWEEN_THE_PARTS_OF_AN_ASK);
    connection
        .get_mut()
        .write_all(format!("{second}\n").as_bytes())
        .unwrap();

    let opened = format!("{}\n", serde_json::to_string(&Answer::Opened).unwrap());
    assert_eq!(answer_read_on(&mut connection), opened);
}

#[test]
fn an_ask_of_64_kib_is_answered_and_one_byte_more_ends_the_connection_without_an_answer() {
    let world = World::with_keys(&two_keys());
    let agent = world.start_agent(no_service());
    let most = 64 * 1024;
    let mut within = world.connect();
    let mut over = world.connect();

    let answered = answer_to_a_line(&mut within, &"x".repeat(most - 1));
    over.get_mut()
        .write_all("x".repeat(most + 1).as_bytes())
        .unwrap();

    assert_eq!(answered, Answer::Unknown);
    assert_eq!(answer_read_on(&mut over), "");
    agent.join().unwrap();
    assert!(fs::read_to_string(world.folder.join("log"))
        .unwrap()
        .contains("프로그램의 요청이 너무 깁니다"));
}

#[test]
fn a_prompt_that_is_answered_after_more_than_5_seconds_leaves_the_program_its_next_ask() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    world.answer_the_next_prompts_after(6);
    let mut connection = world.connect();

    let opened = ask_on(&mut connection, &open("measuring-1"));
    let given = ask_on(&mut connection, &run("measuring-1"));

    assert_eq!(opened, Answer::Opened);
    assert!(matches!(given, Answer::Run { .. }), "{given:?}");
}

#[test]
fn a_run_starts_its_command_after_a_presence_that_came_5_minutes_after_its_one_prompt() {
    let world = World::with_keys(&two_keys());
    world.start_agent(no_service());
    let started = world.folder.join("started");
    let order = order_of(names_of(&["measuring-1"]), &script_that_marks(&started));
    world.hold_the_next_prompts();
    world.answer_the_next_prompts_after(6);

    let status = thread::scope(|scope| {
        let run = scope.spawn(|| world.run(&order));
        when(|| world.prompts().len() == 1);
        world.set_minutes_after_the_start(5);
        assert!(!run.is_finished() && !started.exists());
        world.let_the_held_prompts_end();
        run.join().unwrap()
    });

    assert_eq!(status.unwrap(), 0);
    assert!(started.exists());
    assert_eq!(world.prompts().len(), 1);
}
