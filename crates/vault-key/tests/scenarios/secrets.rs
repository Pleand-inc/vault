#![cfg(test)]

use crate::key_of_a_device::{handed, handed_for, key_from_a_device};
use crate::keys_of_devices_in_the_process::words_of_the_state;
use crate::mac_with_added_keys::{bearer, Mac};
use crate::refusing::authorization_of_the_command;
use crate::support::{
    key_entry, names_of, order_of, parts_of_8_characters, request, send, sender_to, service,
    text_of_the_answer_to, value_of, Got, Reply, World, PASSWORD,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io;
use vault_key::client;
use vault_key::enroll::enroll;
use vault_key::escapes::hex_of;
use vault_key::protocol::Ask;
use vault_key::record::{last_lines, MOST_LINES};
use vault_key::sender::Sender;

fn secrets_of(world: &World, name: &str) -> Vec<String> {
    [
        String::from(PASSWORD),
        STANDARD.encode(world.vault_key),
        hex_of(&world.vault_key),
        value_of(name),
    ]
    .iter()
    .flat_map(|secret| parts_of_8_characters(secret))
    .collect()
}

fn part_of_a_secret_in(text: &str, secrets: &[String]) -> Option<String> {
    secrets
        .iter()
        .find(|part| text.to_lowercase().contains(&part.to_lowercase()))
        .cloned()
}

#[test]
fn what_enrolling_running_and_locking_write_holds_no_part_of_a_secret() {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    let agent = world.start_agent(Sender::with_roots(Vec::new()).unwrap());
    let order = order_of(names_of(&["measuring-1"]), "true");
    let wrong_password = world.enroll_with(&format!("{PASSWORD} ")).unwrap_err();
    let no_terminal = enroll(&world.places(), &world.enclave(), &|_prompt| {
        Err(io::Error::other("no terminal"))
    })
    .unwrap_err();

    let run = world.grant("measuring-1");
    let with_the_token = [("host", run.address.as_str()), ("x-api-key", &run.token)];
    send(&run.address, &request("GET", "/v1/models", &with_the_token)).unwrap();
    world.run(&order).unwrap();
    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();

    let written = format!(
        "{}\n{wrong_password}\n{no_terminal}",
        fs::read_to_string(world.folder.join("log")).unwrap()
    );
    assert!(written.contains("서비스에 연결하지 못했습니다"));
    assert!(written.contains("닫았습니다"));
    assert_eq!(
        part_of_a_secret_in(&written, &secrets_of(&world, "measuring-1")),
        None
    );
}

#[test]
fn what_adding_listing_standing_telling_recording_and_removing_print_holds_no_part_of_a_secret() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let address = service.address("/v1/");
    let mac = Mac::with_keys_of_the_vault(&[key_entry("measuring-1", &address, "bearer")]);
    mac.world.start_agent_for(&service);

    let mut written = vec![mac
        .add(&bearer("added", &address), &value_of("added"))
        .unwrap()];
    written.extend(mac.lines_of_the_added_keys(mac.world.now()));
    let stood = mac.stand(names_of(&["measuring-1"]), sender_to(&service));
    written.push(stood.line_that_says_where_it_stands());
    let served = stood.send_with_the_token("/v1/models").unwrap();
    written.extend(words_of_the_state(&mac.world));
    written.extend(stood.lines_until_it_is_told_to_end());
    written.push(mac.remove("added", None).unwrap());
    let record = last_lines(&mac.world.places().record_file, MOST_LINES).unwrap();
    written.push(String::from_utf8(record).unwrap());

    assert_eq!(served.status, 200);
    let written = written.join("\n");
    for told in ["added", "measuring-1", "까지 열려 있습니다", "고정 주소"] {
        assert!(written.contains(told), "{told} in {written}");
    }
    for name in ["measuring-1", "added"] {
        assert_eq!(
            part_of_a_secret_in(&written, &secrets_of(&mac.world, name)),
            None
        );
    }
}

pub fn keys_that_the_answers_are_about(address: &str) -> [String; 2] {
    [
        key_entry("measuring-1", address, "x-api-key"),
        key_entry("records", address, "sigv4"),
    ]
}

fn requests_to_take_a_key_that_fits_and_one_that_does_not() -> [String; 2] {
    [
        handed(key_from_a_device("third", "https://localhost:1/")),
        handed_for(0, key_from_a_device("fourth", "https://localhost:1/")),
    ]
    .map(|key| serde_json::to_string(&Ask::TakeKeys { keys: vec![key] }).unwrap())
}

fn refusals_of_a_signing_run(world: &World) -> [Got; 2] {
    let run = world.grant("records");
    let authorization = authorization_of_the_command(&run.token);
    let over_64_mib = (64 * 1024 * 1024 + 1).to_string();
    [
        ("content-length", over_64_mib.as_str()),
        ("content-encoding", "aws-chunked"),
    ]
    .map(|refused| {
        let headers = [
            ("host", run.address.as_str()),
            ("authorization", &authorization),
            refused,
        ];
        send(&run.address, &request("PUT", "/v1/a-file", &headers)).unwrap()
    })
}

pub fn answers_of_its_own(world: &World) -> String {
    world.start_agent(Sender::of_the_web().unwrap());
    let mut connection = world.connect();
    let [taken, not_taken] = requests_to_take_a_key_that_fits_and_one_that_does_not();
    let lines = [
        &taken,
        &not_taken,
        r#"{"ask":"run","name":"measuring-1"}"#,
        r#"{"ask":"open","name":"measuring-1"}"#,
        r#"{"ask":"run","name":"absent"}"#,
        r#"{"ask":"give","name":"measuring-1"}"#,
        r#"{"ask":"state"}"#,
        r#"{"ask":"state-of-keys"}"#,
        r#"{"ask":"state-of-each-key"}"#,
        r#"{"ask":"take-login","page":"https://shop.example.com","login":{"url":"https://shop.example.com","username":null,"password":"a login"},"minutes":15,"device":"a device"}"#,
        r#"{"ask":"give-login","page":"https://shop.example.com"}"#,
        r#"{"ask":"end-run","status":7}"#,
        r#"{"ask":"run","name":"measuring-1"}"#,
        r#"{"ask":"end-run","status":7}"#,
    ];
    let mut answers: Vec<String> = lines
        .iter()
        .map(|line| text_of_the_answer_to(&mut connection, line))
        .collect();
    assert_eq!(answers[0], "{\"answer\":\"opened\"}\n");
    let run = world.grant("measuring-1");
    let with_the_token = [("host", run.address.as_str()), ("x-api-key", &run.token)];
    let to_another_host = [("host", "example.com"), ("x-api-key", &run.token)];
    let without_a_length = [&with_the_token[..], &[("transfer-encoding", "chunked")]].concat();
    let requests = [
        request("GET", "/v1/models", &[("host", &run.address)]),
        request("GET", "/v1/models", &to_another_host),
        request("GET", "/api/hello", &with_the_token),
        request("GET", "https://example.com/v1/models", &with_the_token),
        request("POST", "/v1/messages", &without_a_length),
        request("GET", "/v1/models", &with_the_token),
        b"not a request\r\n\r\n".to_vec(),
    ];
    let mut gots: Vec<Got> = requests
        .iter()
        .map(|request| send(&run.address, request).unwrap())
        .collect();
    gots.extend(refusals_of_a_signing_run(world));
    world.set_minutes_after_the_start(481);
    gots.push(send(&run.address, &request("GET", "/v1/models", &with_the_token)).unwrap());
    answers.extend(
        gots.iter()
            .map(|got| format!("{:?} {}", got.headers, got.text())),
    );
    let closed = text_of_the_answer_to(&mut world.connect(), r#"{"ask":"close"}"#);
    assert_eq!(closed, "{\"answer\":\"closed\"}\n");
    answers.push(closed);

    let statuses: Vec<u16> = gots.iter().map(|got| got.status).collect();
    assert_eq!(statuses, [403, 403, 403, 400, 411, 502, 400, 413, 400, 403]);
    answers.join("\n")
}

#[test]
fn no_answer_of_its_own_holds_a_part_of_a_secret() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let world = World::with_keys(&keys_that_the_answers_are_about(&service.address("/v1/")));

    let answers = answers_of_its_own(&world);

    assert!(service.received_nothing());
    for name in ["measuring-1", "records", "third from a device"] {
        assert_eq!(
            part_of_a_secret_in(&answers, &secrets_of(&world, name)),
            None
        );
    }
}
