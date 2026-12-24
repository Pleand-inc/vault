#![cfg(test)]

use crate::standing::{
    end_the_pause, failure_of_a_stand_of, let_a_stand_be_refused_until_its_agent_ended,
    standing_of, standing_of_names, standing_whose_pauses_the_test_ends,
};
use crate::support::{
    ask_on, asked, entries_of, holding_with_its_line, key_entry, key_entry_in, names_in, names_of,
    no_service, order_of, parts_of_8_characters, request_with_a_body, send, service, value_of,
    when, Granted, Home, Recorded, Reply, Service, World, PASSWORD,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io::BufReader;
use std::os::unix::net::UnixStream;
use std::thread;
use std::time::{Duration, Instant};
use time::macros::datetime;
use vault_key::client;
use vault_key::escapes::hex_of;
use vault_key::keys::Level;
use vault_key::protocol::{Act, Answer, Ask, Names};
use vault_key::record::{By, EndLine, FirstLine, KeyOfALine, Refusal};

const AN_ADDRESS: &str = "https://localhost:1/";
const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(300);

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn bearer(name: &str) -> String {
    key_entry(name, AN_ADDRESS, "bearer")
}

fn world_of(entries: &[String]) -> World {
    let world = World::with_keys(entries);
    world.start_agent(no_service());
    world
}

fn world_at(service: &Service, names: &[&str]) -> World {
    let address = service.address("/v1/");
    let entries: Vec<String> = names
        .iter()
        .map(|name| key_entry(name, &address, "bearer"))
        .collect();
    let world = World::with_keys(&entries);
    world.start_agent_for(service);
    world
}

fn sent_on(run: &Granted) {
    assert_eq!(run.sends_after_bearer("/v1/models").unwrap().status, 200);
}

fn the_first_line(world: &World) -> FirstLine {
    let mut lines = world.first_lines();
    assert_eq!(lines.len(), 1, "{lines:?}");
    lines.remove(0)
}

fn the_end_line(world: &World) -> EndLine {
    let mut lines = world.end_lines();
    assert_eq!(lines.len(), 1, "{lines:?}");
    lines.remove(0)
}

#[test]
fn a_run_that_is_let_through_has_its_first_line_before_its_command_and_a_second_after_it() {
    let world = world_of(&[bearer("first")]);
    let seen = world.folder.join("seen-by-the-command");
    let script = format!(
        "cp '{}' '{}'",
        world.places().record_file.display(),
        seen.display()
    );

    world.run(&order_of(names_of(&["first"]), &script)).unwrap();

    let lines = world.lines_of_the_record();
    assert_eq!(fs::read_to_string(seen).unwrap(), format!("{}\n", lines[0]));
    assert_eq!(lines.len(), 2);
    assert_eq!(the_first_line(&world).id, the_end_line(&world).id);
}

#[test]
fn each_refused_run_leaves_one_line() {
    let world = world_of(&[bearer("first"), asked(&bearer("second"))]);

    world
        .run(&order_of(names_of(&["absent"]), "true"))
        .unwrap_err();
    let after_the_first = world.lines_of_the_record().len();
    world.refuse_the_next_prompts();
    world
        .run(&order_of(names_of(&["second"]), "true"))
        .unwrap_err();

    assert_eq!(after_the_first, 1);
    assert_eq!(world.lines_of_the_record().len(), 2);
}

fn run_without_a_program(names: Names) -> Ask {
    Ask::RunOfNames {
        names,
        program: None,
    }
}

#[test]
fn a_program_that_speaks_to_the_process_itself_leaves_a_line_of_a_run_without_a_program() {
    let world = world_of(&[bearer("first")]);
    drop(world.grant_of(&names_of(&["first"])).unwrap());
    when(|| world.lines_of_the_record().len() == 2);

    let mut connection = world.connect();
    let answer = ask_on(
        &mut connection,
        &run_without_a_program(names_of(&["first"])),
    );

    let lines = world.first_lines();
    assert!(matches!(answer, Answer::Run { .. }), "{answer:?}");
    assert_eq!(world.lines_of_the_record().len(), 3);
    assert_eq!(lines[1].act, Act::Run);
    assert_eq!(lines[1].program, None);
}

#[test]
fn a_run_that_goes_on_past_the_window_has_the_line_of_its_end_when_it_ends() {
    let service = service(ok);
    let world = world_at(&service, &["first"]);
    let mut run = world.grant_of(&names_of(&["first"])).unwrap();
    sent_on(&run);

    world.set_minutes_after_the_start(481);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    let lines_when_the_window_ended = world.lines_of_the_record().len();
    world.set_minutes_after_the_start(490);
    let told = run.end_with(0);

    assert_eq!(lines_when_the_window_ended, 1);
    assert_eq!(told, Answer::EndRecorded);
    assert_eq!(world.lines_of_the_record().len(), 2);
    assert_eq!(the_end_line(&world).requests, 1);
}

#[test]
fn a_lock_writes_the_line_of_the_end_of_a_run_that_goes_on_and_the_command_no_other() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry("first", &service.address("/v1/"), "bearer")]);
    let agent = world.start_agent_for(&service);
    let run = world.grant_of(&names_of(&["first"])).unwrap();
    sent_on(&run);

    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();
    let end = the_end_line(&world);
    drop(run);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);

    assert_eq!(end.id, the_first_line(&world).id);
    assert_eq!(end.requests, 1);
    assert_eq!(end.status, None);
    assert_eq!(world.lines_of_the_record().len(), 2);
}

#[test]
fn a_program_that_closes_its_connection_ends_its_run_within_a_second_without_a_status() {
    let world = world_of(&[bearer("first")]);
    let run = world.grant_of(&names_of(&["first"])).unwrap();

    drop(run);
    let closed_at = Instant::now();
    when(|| world.end_lines().len() == 1);

    assert!(closed_at.elapsed() < Duration::from_secs(1));
    assert_eq!(the_end_line(&world).status, None);
}

#[test]
fn a_process_that_is_killed_writes_no_line_of_an_end() {
    let home = Home::with_a_vault();
    let (mut holding, _line) = holding_with_its_line(&home);
    let mut connection = BufReader::new(UnixStream::connect(home.socket()).unwrap());
    let answer = ask_on(
        &mut connection,
        &run_without_a_program(names_of(&["measuring-1"])),
    );
    assert!(matches!(answer, Answer::Run { .. }), "{answer:?}");

    holding.child.kill().unwrap();
    holding.child.wait().unwrap();

    let written = fs::read_to_string(home.record_file()).unwrap();
    let lines: Vec<&str> = written.lines().collect();
    assert_eq!(lines.len(), 1);
    assert!(serde_json::from_str::<FirstLine>(lines[0]).is_ok());
}

fn assert_is_an_id(id: &str) {
    assert_eq!(id.len(), 16, "{id}");
    assert!(
        id.chars()
            .all(|character| character.is_ascii_digit() || ('a'..='f').contains(&character)),
        "{id}"
    );
}

#[test]
fn the_first_line_of_an_asked_key_holds_its_fields_and_the_name_of_the_program_alone() {
    let world = world_of(&[asked(&key_entry_in("production", "records", AN_ADDRESS))]);
    world.set_the_time(datetime!(2026-12-22 09:00:00 UTC));

    let run = world
        .grant_of(&names_in("production", &["records"]))
        .unwrap();

    let id = the_first_line(&world).id;
    assert_is_an_id(&id);
    assert!(!run.token.contains(&id));
    assert_eq!(
        world.lines_of_the_record(),
        [format!(
            r#"{{"id":"{id}","time":"2026-12-22T09:00:00Z","act":"run","environment":"production","keys":[{{"name":"records","level":"asked","by":"presence"}}],"refused":null,"program":"a-program"}}"#
        )]
    );
}

fn key_of_a_line(name: &str, level: Level, by: By) -> KeyOfALine {
    KeyOfALine {
        name: name.to_owned(),
        level: Some(level),
        by: Some(by),
    }
}

#[test]
fn keys_that_are_not_asked_for_are_in_the_first_line_in_their_order_as_open_by_the_window() {
    let world = world_of(&[bearer("second"), bearer("first")]);

    let _run = world.grant_of(&names_of(&["first", "second"])).unwrap();

    let line = the_first_line(&world);
    assert_eq!(line.environment, None);
    assert_eq!(
        line.keys,
        ["first", "second"].map(|name| key_of_a_line(name, Level::Open, By::Window))
    );
}

#[test]
fn keys_that_a_code_opened_are_in_the_first_line_as_opened_by_the_code() {
    let world = World::with_keys(&[asked(&bearer("first")), bearer("second")]);
    world.start_holding(no_service());

    let _runs = ["first", "second"].map(|name| world.grant_of(&names_of(&[name])).unwrap());

    let keys: Vec<KeyOfALine> = world
        .first_lines()
        .into_iter()
        .flat_map(|line| line.keys)
        .collect();
    assert_eq!(
        keys,
        [
            key_of_a_line("first", Level::Asked, By::Code),
            key_of_a_line("second", Level::Open, By::Code),
        ]
    );
}

#[test]
fn a_standing_address_is_recorded_as_one_without_a_program() {
    let service = service(ok);
    let world = World::with_keys(&[bearer("first")]);
    let (_stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();

    let line = the_first_line(&world);

    assert_eq!(line.act, Act::Stand);
    assert_eq!(line.program, None);
    assert_eq!(line.refused, None);
}

#[test]
fn a_run_that_the_person_refused_has_the_time_of_the_refusal() {
    let world = world_of(&[bearer("first")]);
    world.set_the_time(datetime!(2026-12-22 09:00:00 UTC));
    world.hold_the_next_prompts();
    world.refuse_the_next_prompts();

    thread::scope(|scope| {
        let run = scope.spawn(|| world.grant_of(&names_of(&["first"])).is_err());
        when(|| world.prompts().len() == 1);
        world.set_the_time(datetime!(2026-12-22 09:00:20 UTC));
        world.let_the_held_prompts_end();
        assert!(run.join().unwrap());
    });

    assert_eq!(the_first_line(&world).time, "2026-12-22T09:00:20Z");
}

fn assert_the_refusal_is(refusal: Refusal, world: &World, (act, program): (Act, Option<&str>)) {
    let line = world.first_lines().pop().unwrap();
    assert_eq!(line.refused, Some(refusal));
    assert_eq!(line.act, act, "{refusal:?}");
    assert_eq!(line.program.as_deref(), program, "{refusal:?}");
    assert!(!line.keys.is_empty(), "{refusal:?}");
    for key in line.keys {
        assert_eq!((key.level, key.by), (None, None), "{refusal:?}");
    }
    assert!(world.end_lines().is_empty(), "{refusal:?}");
}

fn assert_a_run_is_refused_as(refusal: Refusal, world: &World, names: &Names) {
    assert!(world.grant_of(names).is_err(), "{refusal:?}");
    assert_the_refusal_is(refusal, world, (Act::Run, Some("a-program")));
}

#[test]
fn a_run_that_can_open_no_keys_has_the_word_of_its_refusal() {
    let of_first = names_of(&["first"]);
    let not_enrolled = World::new();
    not_enrolled.write_vault(&entries_of(&[bearer("first")]));
    not_enrolled.start_agent(no_service());
    assert_a_run_is_refused_as(Refusal::NotEnrolled, &not_enrolled, &of_first);

    let refused = world_of(&[bearer("first")]);
    refused.refuse_the_next_prompts();
    assert_a_run_is_refused_as(Refusal::PresenceRefused, &refused, &of_first);

    let stale = world_of(&[bearer("first")]);
    stale.write_vault_with(&[7; 32], &entries_of(&[bearer("first")]));
    assert_a_run_is_refused_as(Refusal::PresenceStale, &stale, &of_first);

    let failed = world_of(&[bearer("first")]);
    failed.end_the_next_prompts_without_the_person();
    assert_a_run_is_refused_as(Refusal::Trouble, &failed, &of_first);

    for settings in [r#"{"keyMinutes":0}"#, r#"{"askedMinutes":0}"#] {
        let out_of_range = world_of(&[bearer("first")]);
        out_of_range.write_the_settings(settings);
        assert_a_run_is_refused_as(Refusal::MinutesOutOfRange, &out_of_range, &of_first);
    }
}

#[test]
fn a_run_whose_names_give_no_keys_has_the_word_of_its_refusal() {
    let world = world_of(&[
        bearer("first"),
        bearer("twice"),
        bearer("twice"),
        key_entry("elsewhere", "https://localhost:2/", "bearer"),
    ]);

    for (refusal, names) in [
        (Refusal::NoKey, names_of(&["absent"])),
        (
            Refusal::NoKeyForTheEnvironment,
            names_in("staging", &["first"]),
        ),
        (Refusal::TwoKeys, names_of(&["twice"])),
        (Refusal::NamedTwice, names_of(&["first", "first"])),
        (Refusal::KeysDiffer, names_of(&["first", "elsewhere"])),
    ] {
        assert_a_run_is_refused_as(refusal, &world, &names);
    }
}

#[test]
fn a_run_of_an_asked_key_whose_code_is_too_old_has_the_word_of_its_refusal() {
    let world = World::with_keys(&[asked(&bearer("first"))]);
    world.start_holding(no_service());
    world.set_minutes_after_the_start(16);

    assert_a_run_is_refused_as(Refusal::NewCodeNeeded, &world, &names_of(&["first"]));
}

#[test]
fn a_run_before_the_opening_and_a_standing_asked_key_have_the_word_of_their_refusal() {
    let world = World::with_keys(&[asked(&bearer("first"))]);
    let agent = world.start_agent(no_service());

    let answer = world.ask(&run_without_a_program(names_of(&["first"])));

    assert!(matches!(answer, Answer::Refused { .. }), "{answer:?}");
    assert_the_refusal_is(Refusal::KeysNotOpen, &world, (Act::Run, None));

    agent.join().unwrap();
    failure_of_a_stand_of(&world, names_of(&["first"]), &service(ok));
    assert_the_refusal_is(Refusal::AskedKey, &world, (Act::Stand, None));
}

#[test]
fn the_line_of_an_end_holds_its_time_the_requests_that_were_sent_on_and_the_status() {
    let service = service(ok);
    let world = world_at(&service, &["first"]);
    let mut run = world.grant_of(&names_of(&["first"])).unwrap();
    sent_on(&run);
    let refused = run.sends_after_bearer("/another-path").unwrap();
    world.set_the_time(datetime!(2026-12-22 09:05:00 UTC));

    let told = run.end_with(7);

    let id = the_first_line(&world).id;
    assert_eq!(refused.status, 403);
    assert_eq!(told, Answer::EndRecorded);
    assert_eq!(
        world.lines_of_the_record().last().unwrap(),
        &format!(r#"{{"id":"{id}","time":"2026-12-22T09:05:00Z","requests":1,"status":7}}"#)
    );
    assert!(run.sends_after_bearer("/v1/models").is_none());
}

#[test]
fn a_request_that_is_sent_again_with_a_further_key_counts_once() {
    let service = service(|request| {
        if request.header("authorization") == format!("Bearer {}", value_of("first")) {
            Reply::of(429, "full")
        } else {
            Reply::of(200, "the answer of the service")
        }
    });
    let world = world_at(&service, &["first", "second"]);
    let mut run = world.grant_of(&names_of(&["first", "second"])).unwrap();
    sent_on(&run);

    run.end_with(0);

    let end = the_end_line(&world);
    assert_eq!((end.requests, end.status), (1, Some(0)));
}

#[test]
fn the_ends_of_two_runs_at_a_time_hold_the_identifier_of_their_own_first_line() {
    let world = world_of(&[bearer("first")]);
    let mut one = world.grant_of(&names_of(&["first"])).unwrap();
    let mut another = world.grant_of(&names_of(&["first"])).unwrap();

    one.end_with(1);
    another.end_with(2);

    let ids: Vec<String> = world
        .first_lines()
        .into_iter()
        .map(|line| line.id)
        .collect();
    let ends: Vec<(String, Option<u8>)> = world
        .end_lines()
        .into_iter()
        .map(|line| (line.id, line.status))
        .collect();
    assert_ne!(ids[0], ids[1]);
    assert_eq!(ends, [(ids[0].clone(), Some(1)), (ids[1].clone(), Some(2))]);
}

#[test]
fn a_standing_address_leaves_its_two_lines_for_each_time_that_it_stood() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry("first", &service.address("/"), "bearer")]);
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    for _ in 0..2 {
        assert_eq!(stood.send_with_the_token("/a").unwrap().status, 200);
    }

    client::lock(&world.places().socket).unwrap();
    watch.until_it_stands();
    assert_eq!(stood.send_with_the_token("/a").unwrap().status, 200);
    stood.end_by_a_signal(&world);

    let firsts = world.first_lines();
    let ends: Vec<(String, usize, Option<u8>)> = world
        .end_lines()
        .into_iter()
        .map(|end| (end.id, end.requests, end.status))
        .collect();
    assert_eq!(world.lines_of_the_record().len(), 4);
    assert_ne!(firsts[0].id, firsts[1].id);
    for first in &firsts {
        assert_eq!(first.act, Act::Stand);
        assert_eq!(
            first.keys,
            [key_of_a_line("first", Level::Open, By::Window)]
        );
    }
    assert_eq!(
        ends,
        [
            (firsts[0].id.clone(), 2, None),
            (firsts[1].id.clone(), 1, None)
        ]
    );
}

fn refusals_of(world: &World) -> Vec<(Act, Option<Refusal>)> {
    world
        .first_lines()
        .into_iter()
        .map(|line| (line.act, line.refused))
        .filter(|(_, refused)| refused.is_some())
        .collect()
}

#[test]
fn a_standing_address_that_is_refused_again_and_again_leaves_one_line_of_it() {
    let service = service(ok);
    let world = World::with_keys(&[bearer("first")]);
    let (_stood, watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    world.refuse_the_next_prompts();

    client::lock(&world.places().socket).unwrap();
    for _ in 0..2 {
        watch.until_it_asks_again_after_60_seconds();
        end_the_pause(&world);
    }
    watch.until_it_asks_again_after_60_seconds();

    assert_eq!(world.prompts().len(), 4);
    assert_eq!(
        refusals_of(&world),
        [(Act::Stand, Some(Refusal::PresenceRefused))]
    );
}

#[test]
fn a_refused_run_between_two_refusals_of_a_standing_address_leaves_a_line_for_each() {
    let service = service(ok);
    let world = World::with_keys(&[bearer("first")]);
    world.refuse_the_next_prompts();

    let_a_stand_be_refused_until_its_agent_ended(&world, "first", &service);
    let agent = world.start_agent(no_service());
    assert!(world.grant_of(&names_of(&["first"])).is_err());
    agent.join().unwrap();
    failure_of_a_stand_of(&world, names_of(&["first"]), &service);

    assert_eq!(
        refusals_of(&world),
        [Act::Stand, Act::Run, Act::Stand].map(|act| (act, Some(Refusal::PresenceRefused)))
    );
}

#[test]
fn refusals_of_standing_addresses_that_differ_leave_a_line_for_each() {
    let service = service(ok);
    let world = World::new();
    world.write_vault(&entries_of(&[bearer("first")]));
    let of_staging = names_in("staging", &["second"]);

    for names in [
        names_of(&["first"]),
        names_of(&["second"]),
        of_staging.clone(),
    ] {
        failure_of_a_stand_of(&world, names, &service);
    }
    world.enroll();
    world.refuse_the_next_prompts();
    failure_of_a_stand_of(&world, of_staging, &service);

    let lines: Vec<(String, Option<String>, Option<Refusal>)> = world
        .first_lines()
        .into_iter()
        .map(|line| (line.keys[0].name.clone(), line.environment, line.refused))
        .collect();
    let staging = Some(String::from("staging"));
    assert_eq!(
        lines,
        [
            (String::from("first"), None, Some(Refusal::NotEnrolled)),
            (String::from("second"), None, Some(Refusal::NotEnrolled)),
            (
                String::from("second"),
                staging.clone(),
                Some(Refusal::NotEnrolled)
            ),
            (
                String::from("second"),
                staging,
                Some(Refusal::PresenceRefused)
            ),
        ]
    );
}

struct AddressAndToken {
    address: String,
    token: String,
}

fn sent_by_the_command_of_a_run(world: &World, names: Names) -> AddressAndToken {
    let given = world.folder.join("given-to-the-command");
    let sent = world.folder.join("sent-by-the-command");
    let mut order = order_of(
        names,
        &format!(
            r#"printf '%s %s ' "$ADDRESS" "$TOKEN" > '{}'; until [ -e '{}' ]; do sleep 0.02; done"#,
            given.display(),
            sent.display()
        ),
    );
    order
        .command
        .push(String::from("an-argument-of-the-command"));
    thread::scope(|scope| {
        let run = scope.spawn(|| world.run(&order).unwrap());
        when(|| fs::read_to_string(&given).is_ok_and(|given| given.ends_with(' ')));
        let written = fs::read_to_string(&given).unwrap();
        let (address, token) = written
            .trim()
            .strip_prefix("http://")
            .unwrap()
            .split_once(' ')
            .unwrap();
        let authorization = format!(
            "AWS4-HMAC-SHA256 Credential={token}/20260101/auto/s3/aws4_request, SignedHeaders=host, Signature=00"
        );
        let request = request_with_a_body(
            "PUT /records/a-path-of-the-request",
            &[
                ("host", address),
                ("authorization", &authorization),
                ("x-amz-meta-run", "a-header-of-the-request"),
            ],
            b"a-body-of-the-request",
        );
        assert_eq!(send(address, &request).unwrap().status, 200);
        fs::write(&sent, "").unwrap();
        run.join().unwrap();
        AddressAndToken {
            address: address.to_owned(),
            token: token.to_owned(),
        }
    })
}

#[test]
fn the_record_holds_no_secret_no_address_of_a_run_no_argument_and_nothing_of_a_request() {
    let service = service(ok);
    let world = World::with_keys(&[
        key_entry("records", &service.address("/records/"), "sigv4"),
        key_entry("standing", &service.address("/"), "bearer"),
    ]);
    let agent = world.start_agent_for(&service);

    let run = sent_by_the_command_of_a_run(&world, names_of(&["records"]));
    let mut refused = order_of(names_of(&["absent"]), "true");
    refused
        .command
        .push(String::from("an-argument-of-the-command"));
    world.run(&refused).unwrap_err();
    let (stood, watch) = standing_of_names(&world, names_of(&["standing"]), &service);
    watch.until_it_stands();
    assert_eq!(
        stood
            .send_with_the_token("/a-path-of-the-request")
            .unwrap()
            .status,
        200
    );
    let token_of_the_settings = stood.token.clone();
    stood.end_by_a_signal(&world);
    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();

    let written = world.lines_of_the_record().join("\n");
    let port = run.address.rsplit(':').next().unwrap();
    let secrets = [
        value_of("records"),
        value_of("standing"),
        STANDARD.encode(world.vault_key),
        hex_of(&world.vault_key),
        String::from(PASSWORD),
        run.token.clone(),
        token_of_the_settings,
    ];
    assert_eq!(world.lines_of_the_record().len(), 5);
    for part in secrets
        .iter()
        .flat_map(|secret| parts_of_8_characters(secret))
    {
        assert!(!written.contains(&part), "{written}");
    }
    for text in [
        "access-key-id-of",
        "an-argument-of-the-command",
        "of-the-request",
        &format!(":{port}"),
        &format!("\"{port}\""),
    ] {
        assert!(!written.contains(text), "{text} in {written}");
    }
}
