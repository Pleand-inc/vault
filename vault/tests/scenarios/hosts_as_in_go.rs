#![cfg(test)]

use crate::host_process::{framed, length_of, HostProcess};
use crate::known_outcomes::KnownOutcomes;
use crate::support::World;
use serde::Deserialize;
use std::fs;
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener};
use vault_file::stored::revision_of;

const FILE: &str = include_str!("../../../vault-file/tests/fixtures/by-go.json");
const NEXT_FILE: &str = include_str!("../../../vault-file/tests/fixtures/by-the-extension.json");
const READ: &str = r#"{"type":"read","id":1}"#;
const OF_GO: KnownOutcomes = KnownOutcomes {
    file: include_str!("../fixtures/messages-by-go.json"),
};

struct Conversation {
    prepare: fn(&World),
    input: Vec<Vec<u8>>,
}

#[derive(Debug, PartialEq, Eq, Deserialize)]
struct Outcome {
    status: i32,
    messages: Vec<String>,
    error: String,
    file: Option<String>,
}

fn conversation(requests: &[&str]) -> Conversation {
    Conversation {
        prepare: |_| {},
        input: requests.iter().map(|request| framed(request)).collect(),
    }
}

impl Conversation {
    fn after(self, prepare: fn(&World)) -> Self {
        Self { prepare, ..self }
    }

    fn then_the_bytes(mut self, bytes: Vec<u8>) -> Self {
        self.input.push(bytes);
        self
    }

    fn outcome(&self) -> Outcome {
        let world = World::new();
        fs::write(world.vault_file(), FILE).unwrap();
        (self.prepare)(&world);
        let mut host = HostProcess::in_the_world(&world);
        for bytes in &self.input {
            host.write(bytes);
        }
        let end = host.end();
        let masked = |text: &str| text.replace(world.folder.to_str().unwrap(), "<folder>");
        Outcome {
            status: end.status,
            messages: end.messages.iter().map(|text| masked(text)).collect(),
            error: masked(&end.error),
            file: fs::read_to_string(world.vault_file()).ok(),
        }
    }
}

fn no_vault(world: &World) {
    fs::remove_file(world.vault_file()).unwrap();
}

#[test]
fn the_answers_to_the_messages_of_the_extension() {
    let revision = revision_of(FILE.as_bytes());
    let first =
        format!(r#"{{"type":"write","id":"first","vault":{NEXT_FILE},"baseRevision":null}}"#);
    let change =
        format!(r#"{{"type":"write","id":2,"vault":{NEXT_FILE},"baseRevision":"{revision}"}}"#);
    let with_a_later_field = change.replacen(
        "\"vault\":{",
        "\"vault\":{\"later\":{\"b\":[1,2.50,true],\"a\":\"kept\"},",
        1,
    );
    let outcomes: Vec<Outcome> = [
        conversation(&[]),
        conversation(&[r#"{"type":"ping","id":"a"}"#, r#"{"type":"ping"}"#]),
        conversation(&[
            r#"{"type":"open-everything","id":3}"#,
            r#"{"id":4}"#,
            "no JSON",
            "[1]",
            r#"{"type":7,"id":"x"}"#,
            READ,
        ]),
        conversation(&[READ, &change, READ, &change, &first]),
        conversation(&[&with_a_later_field, READ]),
        conversation(&[READ, &change, &first, READ]).after(no_vault),
        conversation(&[
            r#"{"type":"write","id":5}"#,
            r#"{"type":"write","id":6,"vault":{"format":"another"},"baseRevision":null}"#,
        ]),
        conversation(&[READ])
            .after(|world| fs::write(world.vault_file(), "{\"format\":\"another\"}").unwrap()),
        conversation(&[
            r#"{"type":"share-send","data":"aGVsbG8="}"#,
            r#"{"type":"share-connect","port":1}"#,
            r#"{"type":"share-connect","addr":"127.0.0.1"}"#,
            r#"{"type":"share-disconnect","id":7}"#,
            r#"{"type":"share-close","id":8}"#,
        ]),
        conversation(&[r#"{"type":"ping"}"#]).then_the_bytes(length_of((16 << 20) + 1)),
    ]
    .iter()
    .map(Conversation::outcome)
    .collect();

    OF_GO.assert_that_they_are("the answers to the messages of the extension", &outcomes);
}

#[test]
fn the_answers_of_a_host_that_holds_a_connection() {
    let world = World::new();
    let device = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
    let port = device.local_addr().unwrap().port();
    let mut host = HostProcess::in_the_world(&world);
    let mut said = vec![host
        .ask_for_the_text(&format!(
            r#"{{"type":"share-connect","id":1,"addr":"127.0.0.1","port":{port}}}"#
        ))
        .replace(&port.to_string(), "<port>")];
    let (mut stream, _) = device.accept().unwrap();
    for request in [
        r#"{"type":"share-connect","id":2}"#,
        r#"{"type":"share-send","id":3,"data":"***"}"#,
        r#"{"type":"share-send","id":4,"data":"aGVsbG8="}"#,
    ] {
        said.push(host.ask_for_the_text(request));
    }
    let mut frame = [0; 9];
    stream.read_exact(&mut frame).unwrap();
    said.push(format!("{frame:?}"));
    stream.write_all(b"\0\0\0\x05world\0\0\0\0").unwrap();
    said.extend([host.next_text(), host.next_text()]);
    drop(stream);
    said.push(host.next_text());

    OF_GO.assert_that_they_are("the answers of a host that holds a connection", &said);
}
