#![cfg(test)]

use crate::host_process::{end_with, HostProcess};
use crate::support::{fields_in, Fields, World};
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};

const DISCONNECT: &str = r#"{"type":"share-disconnect"}"#;
const CLOSE: &str = r#"{"type":"share-close"}"#;
#[cfg(target_os = "macos")]
const LOOPBACK_ADDRESS_OF_NOBODY: &str = "127.0.0.2";

struct Device {
    listener: TcpListener,
    port: u16,
}

impl Device {
    fn that_receives() -> Self {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        Self { listener, port }
    }

    fn takes(&self, host: &mut HostProcess) -> TcpStream {
        assert_eq!(
            connect(host, self.port),
            fields_in(&format!(
                r#"{{"ok":true,"addr":"127.0.0.1:{}"}}"#,
                self.port
            ))
        );
        self.listener.accept().unwrap().0
    }
}

fn connect(host: &mut HostProcess, port: u16) -> Fields {
    host.ask(&format!(
        r#"{{"type":"share-connect","addr":"127.0.0.1","port":{port}}}"#
    ))
}

fn a_host() -> (World, HostProcess) {
    let world = World::new();
    let host = HostProcess::in_the_world(&world);
    (world, host)
}

fn closed() -> Fields {
    fields_in(r#"{"event":"share-closed","ok":true}"#)
}

fn assert_it_ended(mut stream: TcpStream) {
    assert_eq!(stream.read(&mut [0; 1]).unwrap(), 0);
}

#[test]
fn frames_go_over_a_connection_in_both_directions() {
    let (_world, mut host) = a_host();
    let device = Device::that_receives();
    let mut stream = device.takes(&mut host);

    assert_eq!(
        host.ask(r#"{"type":"share-send","data":"aGVsbG8="}"#)["ok"],
        "true"
    );
    let mut frame = [0; 9];
    stream.read_exact(&mut frame).unwrap();
    assert_eq!(&frame, b"\0\0\0\x05hello");

    stream.write_all(b"\0\0\0\x05world\0\0\0\0").unwrap();
    assert_eq!(
        host.next(),
        fields_in(r#"{"event":"share-data","ok":true,"data":"d29ybGQ="}"#)
    );
    assert_eq!(
        host.next(),
        fields_in(r#"{"event":"share-data","ok":true}"#)
    );

    drop(stream);
    assert_eq!(host.next(), closed());
}

#[test]
fn a_device_that_cannot_be_reached_is_told_apart_from_a_wrong_request() {
    let (_world, mut host) = a_host();
    let nobody = Device::that_receives().port;
    let device = Device::that_receives();

    assert_eq!(connect(&mut host, nobody)["error"], "\"connect\"");
    for request in [
        format!(r#"{{"type":"share-connect","port":{}}}"#, device.port),
        r#"{"type":"share-connect","addr":"127.0.0.1"}"#.to_owned(),
        r#"{"type":"share-connect","addr":"127.0.0.1","port":0}"#.to_owned(),
        r#"{"type":"share-connect","addr":"127.0.0.1","port":-1}"#.to_owned(),
        r#"{"type":"share-connect","addr":"127.0.0.1","port":65536}"#.to_owned(),
    ] {
        assert_eq!(host.ask(&request)["error"], "\"bad-request\"", "{request}");
    }
    let stream = device.takes(&mut host);
    assert_eq!(connect(&mut host, device.port)["error"], "\"busy\"");
    assert_eq!(host.ask(r#"{"type":"share-connect"}"#)["error"], "\"busy\"");
    drop(stream);
}

#[cfg(target_os = "macos")]
#[test]
fn a_device_that_answers_nothing_is_given_up_after_five_seconds() {
    use std::time::{Duration, Instant};

    let (_world, mut host) = a_host();
    let start = Instant::now();

    let answer = host.ask(&format!(
        r#"{{"type":"share-connect","addr":"{LOOPBACK_ADDRESS_OF_NOBODY}","port":51234}}"#
    ));

    assert_eq!(answer["error"], "\"connect\"", "{answer:?}");
    let waited = start.elapsed();
    assert!(waited > Duration::from_millis(4900), "{waited:?}");
    assert!(waited < Duration::from_secs(6), "{waited:?}");
}

#[test]
fn the_host_ends_its_connection_when_it_is_told_and_when_its_input_ends() {
    for request in [DISCONNECT, CLOSE] {
        let (_world, mut host) = a_host();
        let device = Device::that_receives();
        let stream = device.takes(&mut host);

        let mut said = [host.ask(request), host.next()];
        said.sort_by_key(|message| message.contains_key("event"));
        assert_eq!(said, [fields_in(r#"{"ok":true}"#), closed()]);
        assert_it_ended(stream);

        let stream = device.takes(&mut host);
        let mut end = host.end();

        let messages: Vec<Fields> = end
            .messages
            .drain(..)
            .map(|text| fields_in(&text))
            .collect();
        assert_eq!(messages, [closed()]);
        assert_eq!(end, end_with(0, ""));
        assert_it_ended(stream);
    }
}
