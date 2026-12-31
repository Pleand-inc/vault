#![cfg(test)]

use crate::asking_for_a_key::{
    assert_says_that_the_keys_are_closed, sent_in_the_background,
    service_that_holds_its_answer_until,
};
use crate::key_of_a_device::{
    asked_key_from_a_device, handed, handed_for, key_from_a_device, run_without_a_person,
    value_from_a_device, MINUTES_OF_A_KEY,
};
use crate::standing::standing_of;
use crate::support::{
    answer_on, answer_to_a_line, ask_on, asked, entries_of, key_entry, key_entry_in, names_in,
    names_of, no_service, service, value_of, when, Granted, Recorded, Reply, Service, World,
    SECONDS_AT_THE_START,
};
use std::fs;
use std::io::BufReader;
use std::os::unix::net::UnixStream;
use std::sync::mpsc;
use std::thread;
use std::time::Duration;
use time::macros::datetime;
use time::OffsetDateTime;
use vault_key::client::{self, State};
use vault_key::keys::Level;
use vault_key::keys_of_a_device::{HandedKey, KeyOfADevice};
use vault_key::protocol::{Act, Answer, Ask, Names, OpenKey, Why};
use vault_key::record::{By, KeyOfALine};
use vault_key::state::words_of_each_open_key;

const AN_ADDRESS: &str = "https://localhost:1/";
const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(300);
const MOST_MINUTES: u32 = 5_256_000;
const SECONDS_OF_3650_DAYS: u64 = 3650 * 24 * 60 * 60;

fn first() -> HandedKey {
    handed(key_from_a_device("first", AN_ADDRESS))
}

fn records() -> HandedKey {
    handed(asked_key_from_a_device("production", "records", AN_ADDRESS))
}

fn world_whose_vault_holds(entries: &[String]) -> World {
    let world = World::with_keys(entries);
    world.start_agent(no_service());
    world
}

fn bearer(name: &str) -> String {
    key_entry(name, AN_ADDRESS, "bearer")
}

fn needs_a_person(world: &World, names: &Names) -> bool {
    !world.names_that_need_a_person(names).is_empty()
}

fn stand_opens_the_keys(world: &World) {
    let prompts = world.prompts().len();
    let opening = Ask::OpenFor {
        act: Act::Stand,
        names: names_of(&["first"]),
        program: None,
    };
    assert_eq!(world.ask(&opening), Answer::Opened);
    assert_eq!(world.prompts().len(), prompts + 1);
}

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn value_sent_by(run: &Granted, service: &Service) -> String {
    assert_eq!(run.sends_after_bearer("/v1/models").unwrap().status, 200);
    service.received().header("authorization")
}

#[test]
fn a_process_without_an_open_key_takes_one_of_a_device_serves_it_and_tells_its_end() {
    let world = World::new();
    world.start_agent(no_service());
    let mut connection = world.connect();

    let answers = [
        Ask::TakeKeys {
            keys: vec![first()],
        },
        Ask::StateOfEachKey,
        run_without_a_person(&names_of(&["first"])),
    ]
    .map(|ask| ask_on(&mut connection, &ask));

    assert_eq!(answers[0], Answer::Opened);
    assert_eq!(
        answers[1],
        Answer::StateOfEachKey {
            window: None,
            keys_with_their_own_ends: None,
            keys_of_devices: vec![OpenKey {
                name: String::from("first"),
                environment: None,
                unix_time: SECONDS_AT_THE_START + u64::from(MINUTES_OF_A_KEY) * 60,
            }],
            holds_a_login: false,
            serves_a_run_with_its_own_keys: false,
        }
    );
    assert!(matches!(answers[2], Answer::Run { .. }), "{:?}", answers[2]);
    for answer in &answers {
        let told = serde_json::to_string(answer).unwrap();
        assert!(!told.contains(&value_from_a_device("first")), "{told}");
    }
    assert_eq!(world.prompts(), Vec::<String>::new());
}

#[test]
fn keys_of_which_one_is_no_key_or_has_minutes_out_of_range_are_not_taken() {
    let world = World::new();
    world.start_agent(no_service());
    let mut connection = world.connect();
    let of_first = |changed: KeyOfADevice| vec![handed(changed)];
    let a_key = || key_from_a_device("first", AN_ADDRESS);

    for keys in [
        of_first(key_from_a_device("first", "http://localhost:1/")),
        of_first(KeyOfADevice {
            scheme: String::from("another"),
            ..a_key()
        }),
        of_first(KeyOfADevice {
            kind: String::from("login"),
            ..a_key()
        }),
        of_first(KeyOfADevice {
            environment: Some(String::from("Production")),
            ..a_key()
        }),
        vec![handed_for(MOST_MINUTES + 1, a_key())],
        vec![handed_for(MOST_MINUTES + 1, records().key)],
        vec![
            handed(key_from_a_device("second", AN_ADDRESS)),
            handed_for(0, a_key()),
        ],
        vec![HandedKey {
            minutes: serde_json::from_str("1.5").unwrap(),
            ..handed(a_key())
        }],
    ] {
        let described = format!("{keys:?}");
        let answer = ask_on(&mut connection, &Ask::TakeKeys { keys });
        assert!(
            matches!(
                answer,
                Answer::Refused {
                    why: Why::Trouble { .. }
                }
            ),
            "{described}: {answer:?}"
        );
    }

    assert_no_key_is_open(&mut connection);
}

fn assert_no_key_is_open(connection: &mut BufReader<UnixStream>) {
    assert_eq!(
        ask_on(connection, &Ask::StateOfEachKey),
        Answer::StateOfEachKey {
            window: None,
            keys_with_their_own_ends: None,
            keys_of_devices: Vec::new(),
            holds_a_login: false,
            serves_a_run_with_its_own_keys: false,
        }
    );
}

#[test]
fn a_key_and_an_asked_one_are_open_for_as_long_as_3650_days() {
    let world = World::new();
    world.start_agent(no_service());
    let keys = [first(), records()].map(|handed| handed_for(MOST_MINUTES, handed.key));

    world.take(keys.into());

    let Answer::StateOfEachKey {
        keys_of_devices, ..
    } = world.ask(&Ask::StateOfEachKey)
    else {
        panic!("the process told no state");
    };
    let ends: Vec<_> = keys_of_devices.iter().map(|key| key.unix_time).collect();
    assert_eq!(ends, [SECONDS_AT_THE_START + SECONDS_OF_3650_DAYS; 2]);
}

#[test]
fn a_key_of_a_level_that_a_device_gives_none_of_is_a_request_that_the_process_does_not_know() {
    let world = World::new();
    world.start_agent(no_service());
    let of_an_open_key = serde_json::to_string(&Ask::TakeKeys {
        keys: vec![first()],
    })
    .unwrap();
    let level = r#""level":"open""#;
    assert_eq!(of_an_open_key.matches(level).count(), 1);

    let mut connection = world.connect();
    for another in ["maker", "high"] {
        let line = of_an_open_key.replace(level, &format!(r#""level":"{another}""#));
        let answer = answer_to_a_line(&mut connection, &line);

        assert_eq!(answer, Answer::Unknown, "{another}");
        assert_no_key_is_open(&mut connection);
    }
    let answer = answer_to_a_line(&mut connection, &of_an_open_key);
    assert_eq!(answer, Answer::Opened);
}

#[test]
fn a_request_to_take_keys_may_be_longer_than_64_kib() {
    let world = World::new();
    world.start_agent(no_service());
    let keys = (0..500)
        .map(|number| handed(key_from_a_device(&format!("key-{number}"), AN_ADDRESS)))
        .collect();

    world.take(keys);

    assert!(!needs_a_person(&world, &names_of(&["key-0", "key-499"])));
}

#[test]
fn a_key_of_a_device_is_open_for_its_own_minutes_on_the_clock_of_the_day() {
    for (key, names, minutes_within, minutes_after) in [
        (first(), names_of(&["first"]), 470, 481),
        (records(), names_in("production", &["records"]), 14, 16),
        (first(), names_of(&["first"]), 0, 9 * 60),
        (records(), names_in("production", &["records"]), 0, 20),
    ] {
        let world = World::new();
        world.start_agent(no_service());
        world.take(vec![key]);

        world.set_minutes_after_the_start(minutes_within);
        assert!(!needs_a_person(&world, &names), "{minutes_within}");
        world.set_minutes_after_the_start(minutes_after);
        assert!(needs_a_person(&world, &names), "{minutes_after}");
    }
}

#[test]
fn a_key_of_a_device_opens_no_other_key_and_no_other_environment() {
    let world = World::new();
    world.start_agent(no_service());
    world.take(vec![records()]);

    for names in [names_of(&["first"]), names_in("staging", &["records"])] {
        assert_eq!(world.names_that_need_a_person(&names), [names.name]);
    }
}

#[test]
fn the_end_of_one_key_of_a_device_closes_no_other() {
    let world = World::new();
    world.start_agent(no_service());
    world.take(vec![first()]);
    world.set_minutes_after_the_start(100);
    world.take(vec![handed(key_from_a_device("second", AN_ADDRESS))]);

    world.set_minutes_after_the_start(481);

    assert_eq!(
        world.names_that_need_a_person(&names_of(&["first", "second"])),
        ["first"]
    );
}

#[test]
fn neither_the_end_nor_the_start_of_a_window_moves_the_end_of_a_key_of_a_device() {
    for (minutes_of_the_opening, minutes_of_the_key, minutes_within, minutes_after) in
        [(0, 100, 481, 581), (100, 0, 470, 481)]
    {
        let world = world_whose_vault_holds(&[bearer("first")]);
        let third = names_of(&["third"]);
        let mut steps = [(minutes_of_the_opening, true), (minutes_of_the_key, false)];
        steps.sort_unstable();
        for (minutes, opens_the_keys) in steps {
            world.set_minutes_after_the_start(minutes);
            if opens_the_keys {
                stand_opens_the_keys(&world);
            } else {
                world.take(vec![handed(key_from_a_device("third", AN_ADDRESS))]);
            }
        }

        world.set_minutes_after_the_start(minutes_within);
        assert!(!needs_a_person(&world, &third), "{minutes_within}");
        world.set_minutes_after_the_start(minutes_after);
        assert!(needs_a_person(&world, &third), "{minutes_after}");
    }
}

#[test]
fn a_lock_closes_a_key_of_a_device() {
    let world = World::new();
    let agent = world.start_agent(no_service());
    world.take(vec![first()]);

    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();

    assert!(needs_a_person(&world, &names_of(&["first"])));
}

fn world_at(service: &Service) -> World {
    let world = World::new();
    world.start_agent_for(service);
    world
}

#[test]
fn the_end_of_the_minutes_closes_a_run_of_the_key_and_no_other() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = world_at(&service);
    world.take(vec![
        handed(key_from_a_device("first", &address)),
        handed(asked_key_from_a_device("production", "records", &address)),
    ]);
    let of_records = world.grant_without_a_person(&names_in("production", &["records"]));
    let of_first = world.grant_without_a_person(&names_of(&["first"]));

    world.set_minutes_after_the_start(16);
    assert_says_that_the_keys_are_closed(&of_records);
    assert!(service.received_nothing());

    assert!(value_sent_by(&of_first, &service).contains(&value_from_a_device("first")));
}

#[test]
fn a_run_of_two_keys_of_devices_is_served_until_the_first_of_their_ends() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = world_at(&service);
    world.take(vec![handed(key_from_a_device("first", &address))]);
    world.set_minutes_after_the_start(100);
    world.take(vec![handed(key_from_a_device("second", &address))]);
    let run = world.grant_without_a_person(&names_of(&["first", "second"]));

    world.set_minutes_after_the_start(481);
    assert_says_that_the_keys_are_closed(&run);

    assert!(service.received_nothing());
}

#[test]
fn a_key_that_a_device_gives_anew_does_not_open_the_run_again_whose_minutes_ended() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = world_at(&service);
    world.take(vec![handed(key_from_a_device("first", &address))]);
    let before = world.grant_without_a_person(&names_of(&["first"]));

    world.set_minutes_after_the_start(481);
    world.take(vec![handed(key_from_a_device("first", &address))]);
    let after = world.grant_without_a_person(&names_of(&["first"]));

    assert_says_that_the_keys_are_closed(&before);
    assert!(value_sent_by(&after, &service).contains(&value_from_a_device("first")));
}

#[test]
fn an_answer_that_begins_after_the_minutes_of_the_key_ended_reaches_the_command_whole() {
    let (release, released) = mpsc::channel();
    let service = service_that_holds_its_answer_until(released);
    let world = world_at(&service);
    world.take(vec![handed(key_from_a_device(
        "first",
        &service.address("/v1/"),
    ))]);
    let run = world.grant_without_a_person(&names_of(&["first"]));
    let connection = sent_in_the_background(&run);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);

    world.set_minutes_after_the_start(481);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    release.send(()).unwrap();

    assert_eq!(
        answer_on(connection).unwrap().text(),
        "the answer of the service"
    );
}

#[test]
fn an_answer_that_goes_on_when_the_minutes_of_the_key_end_reaches_the_command_whole() {
    let service = service(|_request| Reply {
        parts: ["one ", "two ", "three"].map(Vec::from).to_vec(),
        pause: Duration::from_millis(400),
        ..Reply::of(200, "")
    });
    let world = world_at(&service);
    world.take(vec![handed(key_from_a_device(
        "first",
        &service.address("/v1/"),
    ))]);
    let run = world.grant_without_a_person(&names_of(&["first"]));
    let connection = sent_in_the_background(&run);
    service.received();

    world.set_minutes_after_the_start(481);

    assert_eq!(answer_on(connection).unwrap().text(), "one two three");
}

#[test]
fn a_run_uses_the_open_key_of_the_vault_file_before_that_of_a_device() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = World::with_keys(&[key_entry("first", &address, "bearer")]);
    world.start_agent_for(&service);
    world.take(vec![handed(key_from_a_device("first", &address))]);
    stand_opens_the_keys(&world);

    let run = world.grant_without_a_person(&names_of(&["first"]));

    assert_eq!(
        value_sent_by(&run, &service),
        format!("Bearer {}", value_of("first"))
    );
}

#[test]
fn a_run_uses_the_key_of_a_device_while_the_asked_one_of_the_vault_file_has_no_approval() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = World::with_keys(&[
        key_entry("first", &address, "bearer"),
        asked(&key_entry_in("production", "records", &address)),
    ]);
    world.start_agent_for(&service);
    stand_opens_the_keys(&world);
    world.take(vec![handed(asked_key_from_a_device(
        "production",
        "records",
        &address,
    ))]);

    let run = world.grant_without_a_person(&names_in("production", &["records"]));

    assert_eq!(
        value_sent_by(&run, &service),
        format!("Bearer {}", value_from_a_device("records"))
    );
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_process_with_a_key_of_a_device_alone_opens_the_vault_for_a_run_at_the_mac_and_keeps_the_key() {
    for a_code_opened_the_keys_before in [false, true] {
        let world = World::with_keys(&[bearer("first")]);
        if a_code_opened_the_keys_before {
            world.start_holding(no_service());
        } else {
            world.start_agent(no_service());
        }
        world.set_minutes_after_the_start(470);
        world.take(vec![handed(key_from_a_device("third", AN_ADDRESS))]);
        world.set_minutes_after_the_start(481);

        assert!(world.grant_of(&names_of(&["first"])).is_ok());

        let prompts = world.prompts();
        assert_eq!(prompts.len(), 1);
        assert!(prompts[0].contains("first"), "{prompts:?}");
        assert!(!needs_a_person(&world, &names_of(&["third"])));
    }
}

#[test]
fn a_run_without_a_person_makes_macos_ask_for_nothing_and_names_each_key_that_needs_one() {
    let world = world_whose_vault_holds(&[
        bearer("first"),
        asked(&bearer("second")),
        asked(&key_entry_in("production", "records", AN_ADDRESS)),
    ]);
    stand_opens_the_keys(&world);
    world.write_vault(&entries_of(&[bearer("third")]));

    for (names, needed) in [
        (names_of(&["first"]), &[][..]),
        (
            names_of(&["first", "second", "third"]),
            &["second", "third"],
        ),
        (names_in("production", &["records"]), &["records"]),
        (names_in("staging", &["records"]), &["records"]),
    ] {
        assert_eq!(world.names_that_need_a_person(&names), needed, "{names:?}");
    }
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_key_that_a_code_opened_stays_what_it_was_and_no_new_one_is_open() {
    let service = service(ok);
    let address = service.address("/v1/");
    let world = World::with_keys(&[key_entry("first", &address, "bearer")]);
    world.start_holding(crate::support::sender_to(&service));
    let another_value = key_entry("first", &address, "bearer").replace(&value_of("first"), "new");
    world.write_vault(&entries_of(&[
        another_value,
        key_entry("third", &address, "bearer"),
    ]));

    let run = world.grant_of(&names_of(&["first"])).unwrap();
    let why = world.grant_of(&names_of(&["third"])).map(drop);

    assert_eq!(
        value_sent_by(&run, &service),
        format!("Bearer {}", value_of("first"))
    );
    assert!(why
        .unwrap_err()
        .to_string()
        .contains("열린 키 가운데 없습니다"));
}

pub fn words_of_the_state(world: &World) -> Vec<String> {
    let State::Open {
        window,
        keys_with_their_own_ends,
        keys_of_devices,
    } = client::state(&world.places().socket).unwrap()
    else {
        panic!("no key is open");
    };
    let in_utc = |unix_time| {
        Ok(OffsetDateTime::from_unix_timestamp(i64::try_from(unix_time).unwrap()).unwrap())
    };
    words_of_each_open_key(
        (
            window.as_ref(),
            keys_with_their_own_ends.as_deref(),
            &keys_of_devices,
        ),
        OffsetDateTime::from(world.now()),
        &in_utc,
    )
    .unwrap()
}

#[test]
fn the_state_tells_each_key_of_a_device_with_its_environment_until_its_minutes_end() {
    let world = World::new();
    world.start_agent(no_service());
    world.set_the_time(datetime!(2026-12-25 09:00 UTC));
    world.take(vec![first()]);
    world.set_the_time(datetime!(2026-12-25 09:05 UTC));
    world.take(vec![records()]);

    world.set_the_time(datetime!(2026-12-25 09:10 UTC));
    let with_the_asked_key = words_of_the_state(&world);
    world.set_the_time(datetime!(2026-12-25 09:30 UTC));
    let after_its_end = words_of_the_state(&world);

    let of_first = "first 키가 17:00 까지 열려 있습니다.";
    assert_eq!(
        with_the_asked_key,
        [
            of_first,
            "records (production) 키가 09:20 까지 열려 있습니다."
        ]
    );
    assert_eq!(after_its_end, [of_first]);
}

#[test]
fn the_state_tells_a_key_of_a_device_beside_the_window_and_the_asked_keys_of_a_code() {
    for opened_by_a_code in [false, true] {
        let world = World::with_keys(&[bearer("first"), asked(&bearer("second"))]);
        world.set_the_time(datetime!(2026-12-25 09:00 UTC));
        if opened_by_a_code {
            world.start_holding(no_service());
        } else {
            world.start_agent(no_service());
            stand_opens_the_keys(&world);
        }
        world.set_the_time(datetime!(2026-12-25 09:05 UTC));
        world.take(vec![handed(key_from_a_device("third", AN_ADDRESS))]);

        world.set_the_time(datetime!(2026-12-25 09:10 UTC));
        let words = words_of_the_state(&world);

        let of_the_window = "키가 17:00 까지 열려 있습니다.";
        let of_the_asked_keys = "중요한 키는 09:15 까지 열려 있습니다.";
        let of_third = "third 키가 17:05 까지 열려 있습니다.";
        if opened_by_a_code {
            assert_eq!(words, [of_the_window, of_the_asked_keys, of_third]);
        } else {
            assert_eq!(words, [of_the_window, of_third]);
        }
    }
}

#[test]
fn the_state_tells_the_date_of_a_key_of_a_device_whose_minutes_end_on_another_day() {
    let world = World::new();
    world.start_agent(no_service());
    world.set_the_time(datetime!(2026-12-21 09:00 UTC));
    world.take(vec![handed_for(
        1440,
        key_from_a_device("first", AN_ADDRESS),
    )]);

    world.set_the_time(datetime!(2026-12-21 10:00 UTC));

    assert_eq!(
        words_of_the_state(&world),
        ["first 키가 2026-12-22 09:00 까지 열려 있습니다."]
    );
}

#[test]
fn the_first_line_of_a_run_says_which_keys_a_device_gave() {
    let world = World::with_keys(&[bearer("first")]);
    world.start_holding(no_service());
    world.take(vec![
        records(),
        handed(key_from_a_device("third", AN_ADDRESS)),
    ]);

    drop(world.grant_without_a_person(&names_in("production", &["records"])));
    drop(world.grant_without_a_person(&names_of(&["first", "third"])));

    let key = |name: &str, level, by| KeyOfALine {
        name: name.to_owned(),
        level: Some(level),
        by: Some(by),
        account: None,
    };
    let lines = world.first_lines();
    assert_eq!(lines[0].keys, [key("records", Level::Asked, By::Device)]);
    assert_eq!(lines[0].program.as_deref(), Some("curl"));
    assert_eq!(
        lines[1].keys,
        [
            key("first", Level::Open, By::Code),
            key("third", Level::Open, By::Device)
        ]
    );
}

#[test]
fn two_runs_have_identifiers_of_their_own_that_are_no_part_of_their_tokens() {
    let world = World::new();
    world.start_agent(no_service());
    world.take(vec![first()]);

    let runs = [0, 1].map(|_run| world.grant_without_a_person(&names_of(&["first"])));

    let lines = world.first_lines();
    assert_ne!(lines[0].id, lines[1].id);
    for run in runs {
        for line in &lines {
            assert!(!run.token.contains(&line.id));
        }
    }
}

#[test]
fn an_end_that_another_connection_tells_ends_no_run() {
    let world = World::new();
    world.start_agent(no_service());
    world.take(vec![first()]);
    let run = world.grant_without_a_person(&names_of(&["first"]));

    let answer = world.ask(&Ask::EndRun { status: Some(7) });

    assert_eq!(answer, Answer::Unknown);
    assert_eq!(world.end_lines(), []);
    assert!(std::net::TcpStream::connect(&run.address).is_ok());
}

#[test]
fn an_end_that_the_record_file_does_not_take_is_answered_as_not_recorded() {
    let world = World::new();
    world.start_agent(no_service());
    world.take(vec![first()]);
    let mut run = world.grant_without_a_person(&names_of(&["first"]));
    let record_file = world.places().record_file;
    fs::remove_file(&record_file).unwrap();
    fs::create_dir(&record_file).unwrap();

    let answer = run.end_with(7);

    assert!(
        matches!(answer, Answer::EndNotRecorded { .. }),
        "{answer:?}"
    );
}

#[test]
fn a_standing_address_opens_the_keys_beside_a_key_of_a_device_and_keeps_that_key() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[key_entry("first", &address, "bearer")]);
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    world.set_minutes_after_the_start(100);
    world.take(vec![handed(key_from_a_device("third", &address))]);

    world.set_minutes_after_the_start(481);
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();
    world.set_minutes_after_the_start(490);

    assert_eq!(got.status, 200);
    assert_eq!(world.prompts().len(), 2);
    assert!(!needs_a_person(&world, &names_of(&["third"])));
}

#[test]
fn a_standing_address_uses_no_key_of_a_device() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[key_entry("first", &address, "bearer")]);
    world.start_agent_for(&service);
    world.take(vec![handed(key_from_a_device("first", &address))]);

    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(world.prompts().len(), 1);
    assert_eq!(
        service.received().header("authorization"),
        format!("Bearer {}", value_of("first"))
    );
}

#[test]
fn a_process_whose_last_key_of_a_device_ended_ends() {
    let world = World::new();
    let agent = world.start_agent(no_service());
    world.take(vec![first()]);

    world.set_minutes_after_the_start(481);

    when(|| agent.is_finished());
}
