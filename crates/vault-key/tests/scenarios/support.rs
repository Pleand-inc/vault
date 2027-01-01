#![cfg(test)]

pub use crate::ports::free_port;
pub use crate::process_of_the_keys::{answer_to_a_line, text_of_the_answer_to, when};
pub use crate::server_of_approvals::{Recorded, Reply};
pub use crate::world::{
    asked, entries_of, key_entry, key_entry_in, key_entry_with_the_value, numbered_lines,
    parts_of_8_characters, value_in, value_of, with_fields, World, PASSWORD, RECOVERY_KEY,
};

use crate::asking_device::presence_of_the_tests;
use crate::process_of_the_keys::connection_to_the_process_at;
use crate::world::{places_in, SoftwareEnclave};
use rustls::pki_types::{CertificateDer, PrivatePkcs8KeyDer};
use rustls::{ServerConfig, ServerConnection, StreamOwned};
use std::fs::{self, OpenOptions};
use std::io::{self, BufReader, Read, Write};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime};
use time::OffsetDateTime;
use vault_key::agent;
use vault_key::asking::{self, AskerOfARun, WayOfARun};
use vault_key::asking_a_device::Asker;
use vault_key::client::{self, Failure, Look, Order, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::hold;
use vault_key::http::{
    length_in, read_head, read_head_of_an_answer, values_of, write_head, BodyInChunks,
};
use vault_key::news::News;
use vault_key::parts::Parts;
use vault_key::protocol::{Act, Answer, Ask, Names, Why};
use vault_key::record::{EndLine, FirstLine};
use vault_key::sender::Sender;
use vault_key::vault_file::VaultKey;

pub const RECOVERY_KEY_OF_THE_VAULT_THAT_GO_WROTE: &str = "QD50-5XKP-EEWD-RV2C-QJHE-M8HJ-9N7N-98E2";
pub const SECONDS_AT_THE_START: u64 = 1_800_000_000;
const MOST_TIME_OF_A_PAUSE: Duration = Duration::from_millis(50);
const MOST_TIME_WITHOUT_A_PART_OF_AN_ANSWER: Duration = Duration::from_secs(60);

pub fn maker(entry: &str) -> String {
    with_fields(entry, r#""level":"maker""#)
}

pub fn names_of(names: &[&str]) -> Names {
    let (name, then) = names.split_first().unwrap();
    Names {
        name: (*name).to_owned(),
        then: then.iter().map(|later| (*later).to_owned()).collect(),
        environment: None,
    }
}

pub fn names_in(environment: &str, names: &[&str]) -> Names {
    Names {
        environment: Some(environment.to_owned()),
        ..names_of(names)
    }
}

pub fn order_of(names: Names, script: &str) -> Order {
    Order {
        names,
        variable_of_the_address: String::from("ADDRESS"),
        variable_of_the_token: String::from("TOKEN"),
        command: vec![String::from("sh"), String::from("-c"), script.to_owned()],
        added_keys: Vec::new(),
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum ToldOfARun {
    KeysClosedByTheUpdate,
    EndNotRecorded(String),
    OfAnotherDevice(String),
}

impl ToldOfARun {
    pub fn text(&self) -> String {
        match self {
            Self::KeysClosedByTheUpdate => News::KeysClosedByTheUpdate.to_string(),
            Self::EndNotRecorded(text) | Self::OfAnotherDevice(text) => text.clone(),
        }
    }
}

pub struct SurroundingsOfARun<Start> {
    pub start: Start,
    pub told: mpsc::Sender<ToldOfARun>,
}

impl<Start: Fn() -> io::Result<()> + Sync> Surroundings for SurroundingsOfARun<Start> {
    fn start_the_agent(&self) -> io::Result<()> {
        (self.start)()
    }

    fn tell(&self, news: &News) {
        let told = match news {
            News::KeysClosedByTheUpdate => ToldOfARun::KeysClosedByTheUpdate,
            News::EndNotRecorded { message } => ToldOfARun::EndNotRecorded(message.clone()),
            News::WaitsForAnotherRun
            | News::WaitsForAnApproval { .. }
            | News::LoginWaitsForItsTurn
            | News::LoginWaitsForAnApproval
            | News::ServerNotReached { .. }
            | News::ConnectionEnded { .. }
            | News::KeptKeysUsed { .. }
            | News::KeyHandedOver { .. }
            | News::KeptKeysNamed { .. }
            | News::AllowedKeysNotSeen
            | News::RunNotRecorded { .. } => ToldOfARun::OfAnotherDevice(news.to_string()),
            News::Stands { .. }
            | News::KeysClosed { .. }
            | News::AskingAgain { .. }
            | News::NotPassed { .. } => panic!("a run told of a standing address"),
        };
        self.told.send(told).unwrap();
    }

    fn wait(&self, pause: Duration, _goes_on: &dyn Fn() -> bool) {
        thread::sleep(pause.min(MOST_TIME_OF_A_PAUSE));
    }

    fn is_told_to_end(&self) -> bool {
        false
    }
}

fn status_of_a_run_of_open_keys(way: &WayOfARun) -> u8 {
    match way {
        WayOfARun::Ended(status) => *status,
        WayOfARun::ServesItself(_) | WayOfARun::NamesAValue { .. } => {
            panic!("a run of no added key served itself or named a value")
        }
    }
}

impl World {
    pub fn with_keys(entries: &[String]) -> Self {
        let world = Self::new();
        world.write_vault(&entries_of(entries));
        world.enroll();
        world
    }

    pub fn refuse_the_prompts_that_name(&self, word: &str) {
        fs::write(self.folder.join("refused-reasons"), word).unwrap();
    }

    pub fn end_the_next_prompts_without_the_person(&self) {
        fs::write(self.folder.join("end-without-the-person"), "").unwrap();
    }

    pub fn let_the_person_answer_the_next_prompts(&self) {
        for ending_without_the_person in ["refuse", "end-without-the-person"] {
            let file = self.folder.join(ending_without_the_person);
            if file.exists() {
                fs::remove_file(file).unwrap();
            }
        }
    }

    pub fn hold_the_next_prompts(&self) {
        fs::write(self.folder.join("held-prompts"), "").unwrap();
    }

    pub fn answer_the_next_prompts_after(&self, seconds: u64) {
        fs::write(self.folder.join("seconds-of-a-prompt"), seconds.to_string()).unwrap();
    }

    pub fn set_seconds_after_the_start(&self, seconds: u64) {
        self.set_the_clock(SECONDS_AT_THE_START + seconds);
    }

    pub fn set_minutes_after_the_start(&self, minutes: u64) {
        self.set_seconds_after_the_start(minutes * 60);
    }

    pub fn set_the_time(&self, moment: OffsetDateTime) {
        self.set_the_clock(u64::try_from(moment.unix_timestamp()).unwrap());
    }

    fn set_the_clock(&self, seconds: u64) {
        let written = self.folder.join("clock-being-written");
        fs::write(&written, seconds.to_string()).unwrap();
        fs::rename(written, self.folder.join("clock")).unwrap();
    }

    pub fn write_the_settings(&self, settings: &str) {
        fs::write(self.places().settings_file, settings).unwrap();
    }

    pub fn set_key_minutes(&self, minutes: i64) {
        self.write_the_settings(&format!(r#"{{"keyMinutes":{minutes}}}"#));
    }

    pub fn now(&self) -> SystemTime {
        time_in(&self.folder)
    }

    pub fn start_agent(&self, sender: Sender) -> JoinHandle<()> {
        start_agent_in(self.folder.clone(), sender)
    }

    pub fn start_holding(&self, sender: Sender) -> JoinHandle<()> {
        let listener = agent::listener_at(&self.places().socket).unwrap().unwrap();
        let key = VaultKey::from_bytes(&self.vault_key).unwrap();
        let open = hold::opened_by(&key, &parts_in(self.folder.clone(), no_service())).unwrap();
        let folder = self.folder.clone();
        thread::spawn(move || agent::hold(&listener, open, &parts_in(folder, sender)).unwrap())
    }

    pub fn clear_the_socket_of(&self, ended: JoinHandle<()>) {
        ended.join().unwrap();
        fs::remove_file(self.places().socket).unwrap();
    }

    pub fn start_agent_after(&self, ended: JoinHandle<()>, sender: Sender) -> JoinHandle<()> {
        self.clear_the_socket_of(ended);
        self.start_agent(sender)
    }

    pub fn start_agent_for(&self, service: &Service) -> JoinHandle<()> {
        self.start_agent(sender_to(service))
    }

    pub fn run_that_starts(
        &self,
        order: &Order,
        start: impl Fn() -> io::Result<()> + Sync,
    ) -> (Result<u8, Failure>, Vec<ToldOfARun>) {
        let (told, told_of_the_run) = mpsc::channel();
        let hears_nothing = || Err(io::Error::other("no signal is to be heard"));
        let asker = AskerOfARun {
            asker: asker_in(&self.folder),
            hear_signals: Box::new(hears_nothing),
        };
        let status = asker
            .run(order, &SurroundingsOfARun { start, told })
            .map(|way| status_of_a_run_of_open_keys(&way))
            .map_err(|failure| match failure {
                asking::Failure::Client(failure) => failure,
                asking::Failure::Ended(_) | asking::Failure::Fault(_) => {
                    panic!("a run asked another device: {failure}")
                }
            });
        (status, told_of_the_run.try_iter().collect())
    }

    pub fn look_of_a_run(&self, names: &Names) -> Result<Look, Failure> {
        let (told, _told_of_the_run) = mpsc::channel();
        let surroundings = SurroundingsOfARun {
            start: || Err(io::Error::other("no process is to be started")),
            told,
        };
        client::run_without_a_person(
            &self.places().socket,
            (&order_of(names.clone(), "true"), &[]),
            (&surroundings, &|| true),
        )
    }

    pub fn run(&self, order: &Order) -> Result<u8, Failure> {
        self.run_that_starts(order, || {
            Err(io::Error::other("no process is to be started"))
        })
        .0
    }

    pub fn connect(&self) -> BufReader<UnixStream> {
        connection_to_the_process_at(&self.places().socket)
    }

    pub fn ask(&self, ask: &Ask) -> Answer {
        ask_on(&mut self.connect(), ask)
    }

    pub fn grant(&self, name: &str) -> Granted {
        self.grant_of_keys(name, &[])
    }

    pub fn grant_of_keys(&self, name: &str, then: &[&str]) -> Granted {
        let mut connection = self.connect();
        let name = name.to_owned();
        assert_eq!(
            ask_on(&mut connection, &Ask::Open { name: name.clone() }),
            Answer::Opened
        );
        let ask = if then.is_empty() {
            Ask::Run { name }
        } else {
            let then = then.iter().map(|later| (*later).to_owned()).collect();
            Ask::RunOfKeys { name, then }
        };
        granted_on(connection, &ask).unwrap()
    }

    pub fn open_for_a_run(&self, names: &Names) -> (BufReader<UnixStream>, Answer) {
        let mut connection = self.connect();
        let opening = Ask::OpenFor {
            act: Act::Run,
            names: names.clone(),
            program: Some(String::from("/usr/bin/a-program")),
        };
        let answer = ask_on(&mut connection, &opening);
        (connection, answer)
    }

    pub fn grant_of(&self, names: &Names) -> Result<Granted, Why> {
        let (connection, opened) = self.open_for_a_run(names);
        if let Answer::Refused { why } = opened {
            return Err(why);
        }
        assert_eq!(opened, Answer::Opened);
        let run = Ask::RunOfNames {
            names: names.clone(),
            program: Some(String::from("/usr/bin/a-program")),
        };
        granted_on(connection, &run)
    }

    pub fn lines_of_the_record(&self) -> Vec<String> {
        fs::read_to_string(self.places().record_file)
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    pub fn first_lines(&self) -> Vec<FirstLine> {
        self.lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    pub fn end_lines(&self) -> Vec<EndLine> {
        self.lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }
}

pub fn granted_on(mut connection: BufReader<UnixStream>, ask: &Ask) -> Result<Granted, Why> {
    let answer = ask_on(&mut connection, ask);
    if let Answer::Refused { why } = answer {
        return Err(why);
    }
    let Answer::Run { address, token } = answer else {
        panic!("neither a run nor a refusal: {answer:?}");
    };
    Ok(Granted {
        address: address.strip_prefix("http://").unwrap().to_owned(),
        token,
        going_while_it_is_held: connection,
    })
}

pub fn start_agent_in(folder: PathBuf, sender: Sender) -> JoinHandle<()> {
    let listener = agent::listener_at(&places_in(&folder).socket)
        .unwrap()
        .unwrap();
    thread::spawn(move || {
        let parts = parts_in(folder.clone(), sender);
        let mut log = OpenOptions::new()
            .create(true)
            .append(true)
            .open(folder.join("log"))
            .unwrap();
        agent::serve(&listener, &parts, &mut log).unwrap();
    })
}

pub fn sender_to(service: &Service) -> Sender {
    Sender::with_roots(vec![service.certificate.clone()]).unwrap()
}

pub fn no_service() -> Sender {
    Sender::with_roots(Vec::new()).unwrap()
}

pub fn asker_in(folder: &Path) -> Asker {
    let of_the_clock = folder.to_owned();
    Asker {
        places: places_in(folder),
        helper: HelperProgram {
            program: presence_of_the_tests(),
            words: Vec::new(),
        },
        sender: no_service(),
        clock: Box::new(move || time_in(&of_the_clock)),
    }
}

pub fn parts_in(folder: PathBuf, sender: Sender) -> Parts {
    Parts {
        places: places_in(&folder),
        enclave: Box::new(SoftwareEnclave {
            folder: folder.clone(),
        }),
        sender,
        clock: Box::new(move || time_in(&folder)),
    }
}

pub fn time_in(folder: &Path) -> SystemTime {
    let seconds: u64 = fs::read_to_string(folder.join("clock"))
        .ok()
        .and_then(|text| text.trim().parse().ok())
        .unwrap_or(SECONDS_AT_THE_START);
    SystemTime::UNIX_EPOCH + Duration::from_secs(seconds)
}

pub fn ask_on(connection: &mut BufReader<UnixStream>, ask: &Ask) -> Answer {
    answer_to_a_line(connection, &serde_json::to_string(ask).unwrap())
}

pub struct Granted {
    pub address: String,
    pub token: String,
    pub going_while_it_is_held: BufReader<UnixStream>,
}

impl Granted {
    pub fn sends_after_bearer(&self, target: &str) -> Option<Got> {
        let bearer = format!("Bearer {}", self.token);
        send(
            &self.address,
            &request(
                "GET",
                target,
                &[("host", &self.address), ("authorization", &bearer)],
            ),
        )
    }

    pub fn end_with(&mut self, status: u8) -> Answer {
        ask_on(
            &mut self.going_while_it_is_held,
            &Ask::EndRun {
                status: Some(status),
            },
        )
    }
}

pub struct Got {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
    pub first_part_at: Instant,
}

impl Got {
    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }

    pub fn header(&self, name: &str) -> String {
        values_of(&self.headers, name).join(",")
    }
}

pub fn request(method: &str, target: &str, headers: &[(&str, &str)]) -> Vec<u8> {
    request_with_a_body(&format!("{method} {target}"), headers, b"")
}

pub fn request_with_a_body(
    method_and_target: &str,
    headers: &[(&str, &str)],
    body: &[u8],
) -> Vec<u8> {
    let mut headers: Vec<(String, String)> = headers
        .iter()
        .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
        .collect();
    if !body.is_empty() {
        headers.push((String::from("content-length"), body.len().to_string()));
    }
    let mut bytes = Vec::new();
    write_head(
        &mut bytes,
        &format!("{method_and_target} HTTP/1.1"),
        &headers,
    )
    .unwrap();
    bytes.extend_from_slice(body);
    bytes
}

pub fn send(address: &str, request: &[u8]) -> Option<Got> {
    let mut connection = TcpStream::connect(address).ok()?;
    connection
        .set_read_timeout(Some(MOST_TIME_WITHOUT_A_PART_OF_AN_ANSWER))
        .ok()?;
    connection.write_all(request).ok()?;
    let sent_at = Instant::now();
    let answer = answer_on(connection);
    assert!(
        answer.is_some() || sent_at.elapsed() < MOST_TIME_WITHOUT_A_PART_OF_AN_ANSWER,
        "neither an answer nor an end came"
    );
    answer
}

pub fn answer_on(connection: TcpStream) -> Option<Got> {
    let mut reader = BufReader::new(connection);
    let head = read_head_of_an_answer(&mut reader).ok()?;
    let mut body = Vec::new();
    let mut first = [0_u8; 1];
    let is_in_chunks = !values_of(&head.headers, "transfer-encoding").is_empty();
    let mut rest: Box<dyn Read> = if is_in_chunks {
        Box::new(BodyInChunks::new(reader))
    } else {
        Box::new(reader)
    };
    let count = rest.read(&mut first).ok()?;
    let first_part_at = Instant::now();
    body.extend_from_slice(&first[..count]);
    rest.read_to_end(&mut body).ok()?;
    Some(Got {
        status: head.status,
        headers: head.headers,
        body,
        first_part_at,
    })
}

impl Recorded {
    pub fn holds(&self, text: &str) -> bool {
        self.headers.iter().any(|(_, value)| value.contains(text))
    }
}

pub struct Service {
    pub port: u16,
    pub certificate: CertificateDer<'static>,
    pub pem: String,
    pub requests: Receiver<Recorded>,
    pub last_parts_sent_at: Receiver<Instant>,
}

impl Service {
    pub fn host(&self) -> String {
        format!("localhost:{}", self.port)
    }

    pub fn address(&self, path: &str) -> String {
        format!("https://{}{path}", self.host())
    }

    pub fn received(&self) -> Recorded {
        self.requests
            .recv_timeout(Duration::from_secs(5))
            .expect("the service received no request")
    }

    pub fn received_nothing(&self) -> bool {
        self.requests
            .recv_timeout(Duration::from_millis(200))
            .is_err()
    }
}

type StreamOfTheService = StreamOwned<ServerConnection, TcpStream>;

fn request_on(
    connection: TcpStream,
    config: &ServerConfig,
) -> Option<(BufReader<StreamOfTheService>, Recorded)> {
    let session = ServerConnection::new(config.clone().into()).ok()?;
    let mut reader = BufReader::new(StreamOwned::new(session, connection));
    let head = read_head(&mut reader).ok()?;
    let length = length_in(&head.headers).ok()?.unwrap_or(0);
    let mut body = Vec::new();
    (&mut reader).take(length).read_to_end(&mut body).ok()?;
    let recorded = Recorded {
        method: head.method,
        target: head.target,
        headers: head.headers,
        body,
    };
    Some((reader, recorded))
}

fn write_the_reply(
    stream: &mut StreamOfTheService,
    reply: &Reply,
    method: &str,
) -> Option<Instant> {
    let first_line = format!("HTTP/1.1 {} OK", reply.status);
    let mut headers = reply.headers.clone();
    headers.push((String::from("connection"), String::from("close")));
    if method == "HEAD" {
        write_head(stream, &first_line, &headers).ok()?;
        stream.flush().ok()?;
        thread::sleep(reply.pause);
    } else if let [only] = reply.parts.as_slice() {
        headers.push((String::from("content-length"), only.len().to_string()));
        write_head(stream, &first_line, &headers).ok()?;
        stream.write_all(only).ok()?;
    } else {
        headers.push((String::from("transfer-encoding"), String::from("chunked")));
        write_head(stream, &first_line, &headers).ok()?;
        for part in &reply.parts {
            stream
                .write_all(format!("{:x}\r\n", part.len()).as_bytes())
                .ok()?;
            stream.write_all(part).ok()?;
            stream.write_all(b"\r\n").ok()?;
            stream.flush().ok()?;
            thread::sleep(reply.pause);
        }
        stream.write_all(b"0\r\n\r\n").ok()?;
    }
    stream.flush().ok()?;
    let sent_at = Instant::now();
    stream.conn.send_close_notify();
    stream.flush().ok()?;
    Some(sent_at)
}

pub struct SilentAtFirst {
    pub port: u16,
    pub held: Receiver<()>,
}

impl SilentAtFirst {
    pub fn address(&self, path: &str) -> String {
        format!("https://localhost:{}{path}", self.port)
    }

    pub fn until_it_holds_a_connection(&self) {
        self.held.recv_timeout(Duration::from_secs(5)).unwrap();
    }
}

fn passed_on(from: TcpStream, to: TcpStream) {
    thread::spawn(move || {
        let mut reader = &from;
        let mut writer = &to;
        if io::copy(&mut reader, &mut writer).is_ok() {
            to.shutdown(Shutdown::Write).unwrap();
        }
    });
}

pub fn service_whose_first_connection_gets_no_answer(service: &Service) -> SilentAtFirst {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let behind = service.port;
    let (held_sender, held) = mpsc::channel();
    thread::spawn(move || {
        let mut connections = listener.incoming().flatten();
        let Some(_held_without_an_answer) = connections.next() else {
            return;
        };
        if held_sender.send(()).is_err() {
            return;
        }
        for connection in connections {
            let to_the_service = TcpStream::connect(("127.0.0.1", behind)).unwrap();
            passed_on(
                connection.try_clone().unwrap(),
                to_the_service.try_clone().unwrap(),
            );
            passed_on(to_the_service, connection);
        }
    });
    SilentAtFirst { port, held }
}

pub fn service(reply: impl Fn(&Recorded) -> Reply + Send + 'static) -> Service {
    service_that_may_drop(move |request| Some(reply(request)))
}

struct Answering {
    listener: TcpListener,
    config: ServerConfig,
    requests: mpsc::Sender<Recorded>,
    last_parts_sent_at: mpsc::Sender<Instant>,
}

impl Answering {
    fn is_heard_after_it_answered(
        &self,
        connection: TcpStream,
        reply: &impl Fn(&Recorded) -> Option<Reply>,
    ) -> bool {
        let Some((mut reader, recorded)) = request_on(connection, &self.config) else {
            return true;
        };
        let reply = reply(&recorded);
        let method = recorded.method.clone();
        if self.requests.send(recorded).is_err() {
            return false;
        }
        reply
            .and_then(|reply| write_the_reply(reader.get_mut(), &reply, &method))
            .is_none_or(|sent_at| self.last_parts_sent_at.send(sent_at).is_ok())
    }
}

fn service_and_what_answers_for_it() -> (Service, Answering) {
    let certified = rcgen::generate_simple_self_signed(vec![String::from("localhost")]).unwrap();
    let certificate = certified.cert.der().clone();
    let key = PrivatePkcs8KeyDer::from(certified.signing_key.serialize_der());
    let config =
        ServerConfig::builder_with_provider(rustls::crypto::aws_lc_rs::default_provider().into())
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_no_client_auth()
            .with_single_cert(vec![certificate.clone()], key.into())
            .unwrap();
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (request_sender, requests) = mpsc::channel();
    let (sent_sender, last_parts_sent_at) = mpsc::channel();
    let service = Service {
        port,
        certificate,
        pem: certified.cert.pem(),
        requests,
        last_parts_sent_at,
    };
    let answering = Answering {
        listener,
        config,
        requests: request_sender,
        last_parts_sent_at: sent_sender,
    };
    (service, answering)
}

pub fn service_that_may_drop(
    reply: impl Fn(&Recorded) -> Option<Reply> + Send + 'static,
) -> Service {
    let (service, answering) = service_and_what_answers_for_it();
    thread::spawn(move || {
        for connection in answering.listener.incoming().flatten() {
            if !answering.is_heard_after_it_answered(connection, &reply) {
                return;
            }
        }
    });
    service
}

pub fn service_that_answers_each_connection_by_itself(
    reply: impl Fn(&Recorded) -> Reply + Send + Sync + 'static,
) -> Service {
    let (service, answering) = service_and_what_answers_for_it();
    thread::spawn(move || {
        let answering = &answering;
        let reply = &|request: &Recorded| Some(reply(request));
        thread::scope(|connections| {
            for connection in answering.listener.incoming().flatten() {
                connections.spawn(move || answering.is_heard_after_it_answered(connection, reply));
            }
        });
    });
    service
}
