#![cfg(test)]

use crate::support::{
    entries_of, key_entry, key_entry_with_the_value, maker, names_of, order_of,
    parts_of_8_characters, sender_to, service, text_of_the_answer_to, value_of, with_fields,
    Recorded, Reply, Service, ToldOfARun, World,
};
use std::fs;
use std::io;
use vault_key::client;
use vault_key::protocol::Why;

const VALUE_THAT_THE_ISSUER_STILL_TAKES: &str = "the-value-before";

const FIELDS_OF_A_COMPANY: &str = r#""company":"company-a","passwordToChangeSince":"2026-12-01T09:00:00.000Z","passkeyToChangeSince":"2026-12-01T09:00:00.000Z""#;
const FIELDS_OF_A_CHANGED_KEY: &str = r#""change":{"issuer":"test-issuer","days":30},"keyBeingMade":{"name":"db-dev-2","since":"2026-12-22T09:00:00.000Z"},"keysAtTheIssuer":[{"password":"the-value-before","endsAt":"2027-01-01T09:00:00.000Z"}],"passwordChangedAt":"2026-11-21T09:00:00.000Z","changeFailure":{"at":"2026-12-21T09:00:00.000Z","reason":"no-maker"}"#;
const LOGIN_THAT_CHANGES_ITS_PASSWORD: &str = r#"{"id":"login","title":"records","url":"https://a.example/","username":"alice@example.com","password":"secret-1","change":{"recipe":"test-site","days":30},"passwordBeingSet":{"password":"secret-2","since":"2026-12-22T09:00:00.000Z"},"passwordKept":[{"password":"secret-0","until":"2027-01-01T09:00:00.000Z"}],"passwordChangedAt":"2026-11-21T09:00:00.000Z","changeFailure":{"at":"2026-12-21T09:00:00.000Z","count":2,"step":3}}"#;
const LOGIN_WITH_A_PASSKEY: &str = r#"{"id":"login","title":"records","url":"https://a.example/","username":"alice@example.com","password":"secret-1","passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"a.example","userHandle":"dXNlcg==","userName":"alice@example.com","privateKey":"cHJpdmF0ZSBrZXk=","addedAt":"2026-12-22T00:00:00.000Z"}}"#;

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn value_that_a_run_of_records_sends(world: &World, service: &Service) -> String {
    let run = world.grant_of(&names_of(&["records"])).unwrap();
    assert_eq!(run.sends_after_bearer("/").unwrap().status, 200);
    let sent = service.received().header("authorization");
    assert!(service.received_nothing());
    sent
}

fn bearer(value: &str) -> String {
    format!("Bearer {value}")
}

fn assert_that_a_presence_and_a_given_key_serve(world: &World, service: &Service) {
    let value = bearer(&value_of("records"));

    let agent = world.start_agent_for(service);
    assert_eq!(value_that_a_run_of_records_sends(world, service), value);
    client::lock(&world.places().socket).unwrap();
    world.clear_the_socket_of(agent);

    world.start_holding(sender_to(service));
    assert_eq!(value_that_a_run_of_records_sends(world, service), value);
}

#[test]
fn a_key_of_a_company_is_served_as_one_of_the_person() {
    let service = service(ok);
    let key = key_entry("records", &service.address("/"), "bearer");
    let world = World::with_keys(&[with_fields(&key, FIELDS_OF_A_COMPANY)]);

    assert_that_a_presence_and_a_given_key_serve(&world, &service);
}

#[test]
fn a_key_that_the_vault_changes_is_served_once_with_its_present_value() {
    let service = service(ok);
    let key = key_entry("records", &service.address("/"), "bearer");
    let world = World::with_keys(&[with_fields(&key, FIELDS_OF_A_CHANGED_KEY)]);

    assert_that_a_presence_and_a_given_key_serve(&world, &service);
}

#[test]
fn a_key_is_served_beside_a_login_of_its_name_that_changes_its_password_or_holds_a_passkey() {
    for login in [LOGIN_THAT_CHANGES_ITS_PASSWORD, LOGIN_WITH_A_PASSKEY] {
        let service = service(ok);
        let key = key_entry("records", &service.address("/"), "bearer");
        let world = World::with_keys(&[String::from(login), key]);

        assert_that_a_presence_and_a_given_key_serve(&world, &service);
    }
}

#[test]
fn a_key_is_served_from_a_file_with_the_time_of_its_connection() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry("records", &service.address("/"), "bearer")]);
    let file = world.places().vault_file;
    let connected = fs::read_to_string(&file).unwrap().replacen(
        '{',
        r#"{"connectedAt":"2026-12-22T09:00:00.000Z","#,
        1,
    );
    fs::write(file, connected).unwrap();

    assert_that_a_presence_and_a_given_key_serve(&world, &service);
}

#[test]
fn a_run_of_a_key_that_moved_sends_the_value_of_its_new_entry_once() {
    let service = service(ok);
    let address = service.address("/");
    let old = key_entry_with_the_value("records", &address, ("bearer", "the-value-before"));
    let new = key_entry("records", &address, "bearer").replacen("records", "new", 1);
    let world = World::with_keys(&[with_fields(&old, r#""movedTo":"new""#), new]);
    world.start_agent_for(&service);

    assert_eq!(
        value_that_a_run_of_records_sends(&world, &service),
        bearer(&value_of("records"))
    );
}

#[test]
fn a_run_of_a_key_that_moved_twice_sends_the_value_of_its_last_entry() {
    let service = service(ok);
    let address = service.address("/");
    let entry = |id: &str, value: &str| {
        key_entry_with_the_value("records", &address, ("bearer", value)).replacen("records", id, 1)
    };
    let world = World::with_keys(&[
        with_fields(&entry("first", "value-1"), r#""movedTo":"second""#),
        with_fields(&entry("second", "value-2"), r#""movedTo":"third""#),
        entry("third", "value-3"),
    ]);
    world.start_agent_for(&service);

    assert_eq!(
        value_that_a_run_of_records_sends(&world, &service),
        bearer("value-3")
    );
}

#[test]
fn a_key_is_served_when_its_moves_lead_back_to_it_through_one_login_or_two() {
    let login = |id: &str, target: &str| {
        format!(r#"{{"id":"{id}","title":"{id}","password":"secret-1","movedTo":"{target}"}}"#)
    };
    let logins_after_the_key = [
        vec![login("portal", "records")],
        vec![login("portal", "work-mail"), login("work-mail", "records")],
    ];

    for logins in logins_after_the_key {
        let service = service(ok);
        let key = key_entry("records", &service.address("/"), "bearer");
        let mut entries = vec![with_fields(&key, r#""movedTo":"portal""#)];
        entries.extend(logins);
        let world = World::with_keys(&entries);
        world.start_agent_for(&service);

        assert_eq!(
            value_that_a_run_of_records_sends(&world, &service),
            bearer(&value_of("records")),
            "{} entries",
            entries.len()
        );
    }
}

#[test]
fn a_key_that_leaves_the_file_is_served_until_a_lock_or_the_end_of_the_window() {
    let ends_of_the_open_keys: [fn(&World); 2] = [
        |world| client::lock(&world.places().socket).unwrap(),
        |world| world.set_minutes_after_the_start(481),
    ];
    for end_the_open_keys_of in ends_of_the_open_keys {
        let service = service(ok);
        let key = key_entry("records", &service.address("/"), "bearer");
        let world = World::with_keys(&[with_fields(&key, FIELDS_OF_A_COMPANY)]);
        let agent = world.start_agent_for(&service);
        value_that_a_run_of_records_sends(&world, &service);

        world.write_vault(&entries_of(&[]));
        world.set_minutes_after_the_start(479);
        let sent_while_it_is_open = value_that_a_run_of_records_sends(&world, &service);
        end_the_open_keys_of(&world);
        world.start_agent_after(agent, sender_to(&service));
        let why = world.grant_of(&names_of(&["records"])).err().unwrap();

        assert_eq!(sent_while_it_is_open, bearer(&value_of("records")));
        assert!(matches!(why, Why::NoKey { .. }), "{why:?}");
    }
}

#[test]
fn a_run_of_a_name_that_a_key_and_a_maker_have_sends_the_value_of_the_key() {
    let service = service(ok);
    let address = service.address("/");
    let of_the_maker = key_entry_with_the_value("records", &address, ("bearer", "of-the-maker"));
    let world = World::with_keys(&[
        maker(&of_the_maker),
        key_entry("records", &address, "bearer"),
    ]);
    world.start_agent_for(&service);

    assert_eq!(
        value_that_a_run_of_records_sends(&world, &service),
        bearer(&value_of("records"))
    );
}

#[test]
fn no_answer_of_the_process_and_no_word_of_a_run_holds_a_value_that_the_issuer_still_takes() {
    let service = service(ok);
    let key = key_entry("records", &service.address("/"), "bearer");
    let world = World::with_keys(&[with_fields(&key, FIELDS_OF_A_CHANGED_KEY)]);
    world.start_agent_for(&service);

    let run = world.grant_of(&names_of(&["records"])).unwrap();
    let served = run.sends_after_bearer("/").unwrap();
    let not_served = run.sends_after_bearer("https://example.com/").unwrap();
    let mut told: Vec<String> = [&served, &not_served]
        .map(|got| format!("{:?} {}", got.headers, got.text()))
        .into();
    let mut connection = world.connect();
    told.extend(
        [
            r#"{"ask":"state-of-each-key"}"#,
            r#"{"ask":"run","name":"absent"}"#,
            r#"{"ask":"run","name":"records"}"#,
            r#"{"ask":"end-run","status":0}"#,
        ]
        .map(|ask| text_of_the_answer_to(&mut connection, ask)),
    );
    for (name, is_started) in [("records", true), ("absent", false)] {
        let order = order_of(names_of(&[name]), "true");
        let (ended, news) = world.run_that_starts(&order, || {
            Err(io::Error::other("no process is to be started"))
        });
        assert_eq!(ended.is_ok(), is_started, "{name}");
        told.extend(ended.err().map(|failure| failure.to_string()));
        told.extend(news.iter().map(ToldOfARun::text));
    }
    told.extend(world.lines_of_the_record());

    assert_eq!((served.status, not_served.status), (200, 400));
    let told = told.join("\n");
    for part in parts_of_8_characters(VALUE_THAT_THE_ISSUER_STILL_TAKES) {
        assert!(!told.contains(&part), "{part} in {told}");
    }
}
