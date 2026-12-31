#![cfg(test)]

use crate::host::{serve, Failure, Host, Network};
use crate::own_file::OwnFile;
use crate::surroundings::Surroundings;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use std::ffi::OsString;
use std::io::{self, PipeReader, PipeWriter, Read, Write};
use std::net::{Ipv4Addr, SocketAddrV4, TcpStream, UdpSocket};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::thread::{self, JoinHandle};
use std::time::Duration;
use vault_update::build::{Build, ValuesOfABuild};

const LONGEST_WAIT: Duration = Duration::from_secs(60);
const PORTS_THAT_ANOTHER_MAY_TAKE: usize = 20;
pub const A_MOMENT: Duration = Duration::from_millis(400);

pub type Fields = BTreeMap<String, String>;

pub fn fields_in(json: &str) -> Fields {
    let fields: BTreeMap<String, Box<RawValue>> = serde_json::from_str(json).unwrap();
    fields
        .into_iter()
        .map(|(name, value)| (name, value.get().to_owned()))
        .collect()
}

pub fn at_this_device(port: u16) -> SocketAddrV4 {
    SocketAddrV4::new(Ipv4Addr::LOCALHOST, port)
}

pub fn free_port() -> u16 {
    let socket = UdpSocket::bind(at_this_device(0)).unwrap();
    socket.local_addr().unwrap().port()
}

fn tell_each_message(mut output: PipeReader, told: &Sender<Fields>) {
    let mut length = [0; 4];
    while output.read_exact(&mut length).is_ok() {
        let mut message = vec![0; usize::try_from(u32::from_ne_bytes(length)).unwrap()];
        output.read_exact(&mut message).unwrap();
        told.send(fields_in(str::from_utf8(&message).unwrap()))
            .unwrap();
    }
}

pub struct HostHere {
    pub port_of_the_questions: u16,
    input: PipeWriter,
    messages: Receiver<Fields>,
    serving: JoinHandle<Result<(), Failure>>,
}

pub struct ReceivingHost {
    pub host: HostHere,
    pub port: u16,
}

fn host_at(port_of_the_questions: u16, places_to_ask: Vec<SocketAddrV4>) -> Host {
    Host {
        own_file: OwnFile::of_this_process(),
        surroundings: Surroundings { value_of: |_| None },
        network: Network {
            own_address: Ipv4Addr::LOCALHOST,
            port_of_the_questions,
            places_to_ask: Box::new(move || places_to_ask.clone()),
        },
        build: Build::with(&ValuesOfABuild {
            version: None,
            default_source: None,
        }),
    }
}

impl HostHere {
    fn start(
        port_of_the_questions: u16,
        host_at_the_port: impl FnOnce(u16) -> Host + Send + 'static,
    ) -> Self {
        let (requests, input) = io::pipe().unwrap();
        let (output, answers) = io::pipe().unwrap();
        let (told, messages) = mpsc::channel();
        thread::spawn(move || tell_each_message(output, &told));
        let serving = thread::spawn(move || {
            serve(requests, answers, host_at_the_port(port_of_the_questions))
        });
        Self {
            port_of_the_questions,
            input,
            messages,
            serving,
        }
    }

    pub fn that_receives_at(port_of_the_questions: u16) -> Self {
        Self::start(port_of_the_questions, |port| host_at(port, Vec::new()))
    }

    pub fn that_asks(places: &[SocketAddrV4]) -> Self {
        let places = places.to_vec();
        Self::start(free_port(), |port| host_at(port, places))
    }

    pub fn that_does_not_find_its_own_file(value_of: fn(&str) -> Option<OsString>) -> Self {
        Self::start(free_port(), move |port| Host {
            own_file: OwnFile::at(Err(io::ErrorKind::NotFound.into())),
            surroundings: Surroundings { value_of },
            ..host_at(port, Vec::new())
        })
    }

    pub fn write(&mut self, request: &str) {
        let length = u32::try_from(request.len()).unwrap();
        self.input.write_all(&length.to_ne_bytes()).unwrap();
        self.input.write_all(request.as_bytes()).unwrap();
    }

    pub fn next(&self) -> Fields {
        self.messages.recv_timeout(LONGEST_WAIT).unwrap()
    }

    pub fn ask(&mut self, request: &str) -> Fields {
        self.write(request);
        self.next()
    }

    pub fn connect(&mut self, port: u16) -> Fields {
        self.ask(&format!(
            r#"{{"type":"share-connect","addr":"127.0.0.1","port":{port}}}"#
        ))
    }

    pub fn send(&mut self, content: &[u8]) -> Fields {
        self.ask(&format!(
            r#"{{"type":"share-send","data":"{}"}}"#,
            STANDARD.encode(content)
        ))
    }

    pub fn event(&self, event: &str) -> Fields {
        let fields = self.next();
        assert_eq!(fields["event"], format!("\"{event}\""), "{fields:?}");
        assert_eq!(fields["ok"], "true", "{fields:?}");
        fields
    }

    pub fn content(&self) -> Vec<u8> {
        let event = self.event("share-data");
        STANDARD.decode(event["data"].trim_matches('"')).unwrap()
    }

    pub fn peer(&self) {
        let event = self.event("share-peer");
        assert!(event["addr"].starts_with("\"127.0.0.1:"), "{event:?}");
    }

    pub fn closed_by_a_side(&self) {
        let event = self.event("share-closed");
        assert_eq!(event.get("message"), None);
    }

    pub fn closed_by_a_break(&self) {
        let event = self.event("share-closed");
        assert!(event["message"].len() > 2, "{event:?}");
    }

    pub fn ends_its_connection_for(&mut self, request: &str) {
        let first = self.ask(request);
        let (event, answer) = if first.contains_key("event") {
            (first, self.next())
        } else {
            (self.next(), first)
        };
        assert_eq!(answer, fields_in(r#"{"ok":true}"#));
        assert_eq!(event, fields_in(r#"{"event":"share-closed","ok":true}"#));
    }

    pub fn says_nothing(&self) {
        assert_eq!(
            self.messages.recv_timeout(A_MOMENT),
            Err(RecvTimeoutError::Timeout)
        );
    }

    pub fn end(self) -> Vec<Fields> {
        drop(self.input);
        self.serving.join().unwrap().unwrap();
        self.messages.iter().collect()
    }
}

fn host_that_listens(request: &str) -> Option<(ReceivingHost, Fields)> {
    let mut host = HostHere::that_receives_at(free_port());
    let answer = host.ask(request);
    if answer["ok"] == "true" {
        let port = answer["port"].parse().unwrap();
        return Some((ReceivingHost { host, port }, answer));
    }
    assert_eq!(answer["error"], "\"listen\"", "{answer:?}");
    None
}

pub fn receiving_for(request: &str) -> (ReceivingHost, Fields) {
    (0..PORTS_THAT_ANOTHER_MAY_TAKE)
        .find_map(|_| host_that_listens(request))
        .unwrap()
}

pub fn receiving(name: &str, id: &str) -> ReceivingHost {
    receiving_for(&listen_as(name, id)).0
}

pub fn listen_as(name: &str, id: &str) -> String {
    format!(r#"{{"type":"share-listen","name":"{name}","deviceId":"{id}"}}"#)
}

pub fn studio() -> ReceivingHost {
    receiving("studio", "id-a")
}

impl ReceivingHost {
    pub fn place(&self) -> SocketAddrV4 {
        at_this_device(self.host.port_of_the_questions)
    }

    pub fn is_reached_by_a_program(&self) -> TcpStream {
        let stream = TcpStream::connect(at_this_device(self.port)).unwrap();
        self.host.peer();
        stream
    }

    pub fn takes_the_next_connection(&self) {
        let mut stream = self.is_reached_by_a_program();
        stream.write_all(&[0, 0, 0, 1, 7]).unwrap();
        assert_eq!(self.host.content(), [7]);
        drop(stream);
        self.host.closed_by_a_side();
    }
}

pub fn connected() -> (ReceivingHost, HostHere) {
    let receiver = studio();
    let mut sender = HostHere::that_asks(&[]);
    let answer = sender.connect(receiver.port);
    assert_eq!(answer["ok"], "true", "{answer:?}");
    assert_eq!(
        answer["addr"],
        format!("\"{}\"", at_this_device(receiver.port))
    );
    receiver.host.peer();
    (receiver, sender)
}
