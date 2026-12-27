#![cfg(test)]

use crate::support::{
    key_entry, names_of, order_of, parts_of_8_characters, request, send, service,
    text_of_the_answer_to, value_of, Got, Reply, World, PASSWORD,
};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io;
use vault_key::client;
use vault_key::enroll::enroll;
use vault_key::escapes::hex_of;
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

pub fn answers_of_its_own(world: &World) -> String {
    world.start_agent(Sender::of_the_web().unwrap());
    let mut connection = world.connect();
    let lines = [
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
    let run = world.grant("measuring-1");
    let with_the_token = [("host", run.address.as_str()), ("x-api-key", &run.token)];
    let requests = [
        request("GET", "/v1/models", &[("host", &run.address)]),
        request("GET", "/api/hello", &with_the_token),
        request("GET", "https://example.com/v1/models", &with_the_token),
        request("GET", "/v1/models", &with_the_token),
        b"not a request\r\n\r\n".to_vec(),
    ];
    let mut gots: Vec<Got> = requests
        .iter()
        .map(|request| send(&run.address, request).unwrap())
        .collect();
    world.set_minutes_after_the_start(481);
    gots.push(send(&run.address, &request("GET", "/v1/models", &with_the_token)).unwrap());
    answers.extend(
        gots.iter()
            .map(|got| format!("{:?} {}", got.headers, got.text())),
    );

    let statuses: Vec<u16> = gots.iter().map(|got| got.status).collect();
    assert_eq!(statuses, [403, 403, 400, 502, 400, 403]);
    answers.join("\n")
}

#[test]
fn no_answer_of_its_own_holds_a_part_of_a_secret() {
    let service = service(|_| Reply::of(200, "the answer of the service"));
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )]);

    let answers = answers_of_its_own(&world);

    assert!(service.received_nothing());
    assert_eq!(
        part_of_a_secret_in(&answers, &secrets_of(&world, "measuring-1")),
        None
    );
}
