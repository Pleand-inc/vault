#![cfg(test)]

use rustls::pki_types::PrivatePkcs8KeyDer;
use rustls::{ServerConfig, ServerConnection, StreamOwned};
use std::collections::BTreeMap;
use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, Shutdown, TcpListener, TcpStream};
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread;
use std::time::Duration;

const LONGEST_SILENCE: Duration = Duration::from_secs(20);
const END_OF_A_HEAD: &[u8] = b"\r\n\r\n";

type Connection = StreamOwned<ServerConnection, TcpStream>;
type Answering = Box<dyn FnMut(&Request) -> Answer + Send>;

#[derive(Debug)]
pub struct Request {
    pub first_line: String,
    pub path: String,
    pub headers: BTreeMap<String, String>,
}

impl Request {
    fn read(head: &str) -> Self {
        let mut lines = head.lines();
        let first_line = lines.next().unwrap_or_default().to_owned();
        Self {
            path: first_line.split(' ').nth(1).unwrap_or_default().to_owned(),
            headers: lines
                .filter_map(|line| line.split_once(": "))
                .map(|(name, value)| (name.to_lowercase(), value.to_owned()))
                .collect(),
            first_line,
        }
    }

    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.get(name).map(String::as_str)
    }
}

#[derive(Clone, Debug)]
pub struct Answer {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Vec<u8>,
    pub bytes_that_never_come: usize,
}

impl Answer {
    pub fn of(status: u16) -> Self {
        Self {
            status,
            headers: Vec::new(),
            body: Vec::new(),
            bytes_that_never_come: 0,
        }
    }

    pub fn with(body: impl Into<Vec<u8>>) -> Self {
        Self {
            body: body.into(),
            ..Self::of(200)
        }
    }

    pub fn that_sends_to(address: &str) -> Self {
        Self::of(302).and("location", address)
    }

    pub fn and(mut self, name: &'static str, value: &str) -> Self {
        self.headers.push((name, value.to_owned()));
        self
    }

    fn bytes(&self) -> Vec<u8> {
        let length = self.body.len() + self.bytes_that_never_come;
        let mut head = format!(
            "HTTP/1.1 {} Status\r\nContent-Length: {length}\r\nConnection: close\r\n",
            self.status
        );
        for (name, value) in &self.headers {
            head.push_str(name);
            head.push_str(": ");
            head.push_str(value);
            head.push_str("\r\n");
        }
        [head.as_bytes(), b"\r\n", &self.body].concat()
    }
}

fn head_on(stream: &mut impl Read) -> io::Result<String> {
    let mut head = Vec::new();
    let mut byte = [0];
    while !head.ends_with(END_OF_A_HEAD) {
        stream.read_exact(&mut byte)?;
        head.extend(byte);
    }
    Ok(String::from_utf8_lossy(&head).into_owned())
}

struct Serving {
    config: ServerConfig,
    answering: Answering,
    changes: Receiver<Answering>,
    told: Sender<Request>,
    held: Vec<Connection>,
}

impl Serving {
    fn answer_on(&mut self, stream: TcpStream) -> io::Result<()> {
        stream.set_read_timeout(Some(LONGEST_SILENCE))?;
        let connection =
            ServerConnection::new(self.config.clone().into()).map_err(io::Error::other)?;
        let mut stream = StreamOwned::new(connection, stream);
        let request = Request::read(&head_on(&mut stream)?);
        if let Some(answering) = self.changes.try_iter().last() {
            self.answering = answering;
        }
        let answer = (self.answering)(&request);
        self.told.send(request).map_err(io::Error::other)?;
        stream.write_all(&answer.bytes())?;
        stream.flush()?;
        if answer.bytes_that_never_come > 0 {
            self.held.push(stream);
        } else {
            stream.conn.send_close_notify();
            stream.flush()?;
            stream.sock.shutdown(Shutdown::Write)?;
        }
        Ok(())
    }
}

pub struct Server {
    pub port: u16,
    pub certificate: Vec<u8>,
    requests: Receiver<Request>,
    changes: Sender<Answering>,
}

impl Server {
    pub fn that_answers(answering: impl FnMut(&Request) -> Answer + Send + 'static) -> Self {
        let names = ["127.0.0.1", "localhost"].map(String::from).to_vec();
        let certified = rcgen::generate_simple_self_signed(names).unwrap();
        let certificate = certified.cert.der().clone();
        let key = PrivatePkcs8KeyDer::from(certified.signing_key.serialize_der());
        let provider = rustls::crypto::aws_lc_rs::default_provider();
        let config = ServerConfig::builder_with_provider(provider.into())
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_no_client_auth()
            .with_single_cert(vec![certificate.clone()], key.into())
            .unwrap();
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        let (told, requests) = mpsc::channel();
        let (changes, later_answers) = mpsc::channel();
        let mut serving = Serving {
            config,
            answering: Box::new(answering),
            changes: later_answers,
            told,
            held: Vec::new(),
        };
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                match serving.answer_on(stream) {
                    Ok(()) | Err(_) => {}
                }
            }
        });
        Self {
            port,
            certificate: certificate.to_vec(),
            requests,
            changes,
        }
    }

    pub fn now_answers(&self, answering: impl FnMut(&Request) -> Answer + Send + 'static) {
        self.changes.send(Box::new(answering)).unwrap();
    }

    pub fn host(&self) -> String {
        format!("127.0.0.1:{}", self.port)
    }

    pub fn address(&self) -> String {
        format!("https://{}/", self.host())
    }

    pub fn requests(&self) -> Vec<Request> {
        self.requests.try_iter().collect()
    }

    pub fn paths(&self) -> Vec<String> {
        self.requests()
            .into_iter()
            .map(|request| request.path)
            .collect()
    }
}

pub fn silent_listener() -> TcpListener {
    TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap()
}

pub fn port_at_which_nothing_listens() -> u16 {
    silent_listener().local_addr().unwrap().port()
}

pub struct Proxy {
    pub port: u16,
    received: Receiver<Vec<u8>>,
}

fn hand_on(
    mut from: TcpStream,
    mut to: TcpStream,
    tell: impl Fn(&[u8]) -> io::Result<()>,
) -> io::Result<()> {
    let mut part = [0; 16 << 10];
    loop {
        let length = from.read(&mut part)?;
        if length == 0 {
            return to.shutdown(Shutdown::Write);
        }
        tell(&part[..length])?;
        to.write_all(&part[..length])?;
    }
}

fn connect_through(mut client: TcpStream, told: &Sender<Vec<u8>>) -> io::Result<()> {
    let head = head_on(&mut client)?;
    let request = Request::read(&head);
    told.send(head.into_bytes()).map_err(io::Error::other)?;
    if !request.first_line.starts_with("CONNECT ") {
        return client.write_all(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n");
    }
    let server = TcpStream::connect(&request.path)?;
    client.write_all(b"HTTP/1.1 200 Connected\r\n\r\n")?;
    let (from_the_server, to_the_client) = (server.try_clone()?, client.try_clone()?);
    thread::spawn(move || hand_on(from_the_server, to_the_client, |_| Ok(())));
    hand_on(client, server, |part| {
        told.send(part.to_vec()).map_err(io::Error::other)
    })
}

impl Proxy {
    pub fn new() -> Self {
        let listener = silent_listener();
        let port = listener.local_addr().unwrap().port();
        let (told, received) = mpsc::channel();
        thread::spawn(move || {
            for client in listener.incoming().flatten() {
                let told = told.clone();
                thread::spawn(move || connect_through(client, &told));
            }
        });
        Self { port, received }
    }

    pub fn address(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }

    pub fn received(&self) -> String {
        let bytes: Vec<u8> = self.received.try_iter().flatten().collect();
        String::from_utf8_lossy(&bytes).into_owned()
    }
}
