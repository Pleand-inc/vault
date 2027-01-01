#![cfg(test)]

use crate::support::{
    entries_of, free_port, key_entry, maker, names_of, order_of, request, send, service,
    service_whose_first_connection_gets_no_answer, start_agent_in, value_of, when, Got, Recorded,
    Reply, Service, World,
};
use rustls::pki_types::CertificateDer;
use std::fs;
use std::io;
use std::net::{SocketAddr, TcpListener, TcpStream, UdpSocket};
use std::os::fd::OwnedFd;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::client::{self, Failure, Stand, Surroundings, PAUSE_BEFORE_ASKING_AGAIN};
use vault_key::escapes::hex_of;
use vault_key::news::News;
use vault_key::protocol::{Answer, Names, Why};
use vault_key::relay;
use vault_key::sealed::random_bytes;
use vault_key::sender::Sender;
use vault_key::standing::Standing;

const TIME_TO_SEE_IT: Duration = Duration::from_secs(10);
const TIME_OF_A_REFUSAL: Duration = Duration::from_secs(5);
const TIME_FOR_THE_REQUEST_TO_REACH_THE_SERVICE: Duration = Duration::from_millis(300);
const TARGET_WHILE_CLOSED: &str = "/v1/while-closed";
const TARGET_AFTER: &str = "/v1/after";

#[derive(Debug)]
pub enum Told {
    KeysClosedByTheUpdate,
    EndNotRecorded(String),
    Stands(String),
    KeysClosed,
    AskingAgain { message: String, after: Duration },
    NotPassed,
}

struct Wait {
    pause: Duration,
    prompts_at_its_start: usize,
    prompts_at_its_end: usize,
}

struct SurroundingsOfATest {
    folder: PathBuf,
    roots: Vec<CertificateDer<'static>>,
    told: mpsc::Sender<Told>,
    waits: mpsc::Sender<Wait>,
    agents: mpsc::Sender<JoinHandle<()>>,
    pauses_end_when_the_test_ends_them: bool,
}

fn prompts_in(folder: &Path) -> usize {
    fs::read_to_string(folder.join("prompts"))
        .unwrap_or_default()
        .lines()
        .count()
}

fn end_of_a_pause_in(folder: &Path) -> PathBuf {
    folder.join("end-of-a-pause")
}

pub fn end_the_pause(world: &World) {
    fs::write(end_of_a_pause_in(&world.folder), "").unwrap();
}

fn until_the_test_ends_the_pause(folder: &Path, goes_on: &dyn Fn() -> bool) {
    let end = end_of_a_pause_in(folder);
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while !end.exists() && goes_on() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    if goes_on() {
        fs::remove_file(end).unwrap();
    }
}

fn send_while_the_test_watches<Item>(watch: &mpsc::Sender<Item>, item: Item) {
    watch.send(item).unwrap_or_default();
}

impl Surroundings for SurroundingsOfATest {
    fn start_the_agent(&self) -> io::Result<()> {
        let sender = Sender::with_roots(self.roots.clone()).unwrap();
        send_while_the_test_watches(&self.agents, start_agent_in(self.folder.clone(), sender));
        Ok(())
    }

    fn tell(&self, news: &News) {
        let told = match news {
            News::KeysClosedByTheUpdate => Told::KeysClosedByTheUpdate,
            News::EndNotRecorded { message } => Told::EndNotRecorded(message.clone()),
            News::Stands { address } => Told::Stands(address.clone()),
            News::KeysClosed { .. } => Told::KeysClosed,
            News::AskingAgain { failure, after } => Told::AskingAgain {
                message: failure.to_string(),
                after: *after,
            },
            News::NotPassed { .. } => Told::NotPassed,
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
            | News::RunNotRecorded { .. } => panic!("a standing address asked another device"),
        };
        send_while_the_test_watches(&self.told, told);
    }

    fn wait(&self, pause: Duration, goes_on: &dyn Fn() -> bool) {
        let prompts_at_its_start = prompts_in(&self.folder);
        if self.pauses_end_when_the_test_ends_them && pause == PAUSE_BEFORE_ASKING_AGAIN {
            until_the_test_ends_the_pause(&self.folder, goes_on);
        }
        let wait = Wait {
            pause,
            prompts_at_its_start,
            prompts_at_its_end: prompts_in(&self.folder),
        };
        send_while_the_test_watches(&self.waits, wait);
    }

    fn is_told_to_end(&self) -> bool {
        signal_in(&self.folder).exists()
    }
}

fn signal_in(folder: &Path) -> PathBuf {
    folder.join("told-to-end")
}

pub struct Watch {
    pub told: Receiver<Told>,
    waits: Receiver<Wait>,
    agents: Receiver<JoinHandle<()>>,
}

fn next_within<Item>(items: &Receiver<Item>, deadline: Instant) -> Item {
    items
        .recv_timeout(deadline.saturating_duration_since(Instant::now()))
        .unwrap()
}

impl Watch {
    pub fn until_it_stands(&self) -> String {
        let deadline = Instant::now() + TIME_TO_SEE_IT;
        loop {
            if let Told::Stands(address) = next_within(&self.told, deadline) {
                return address;
            }
        }
    }

    pub fn until_it_asks_again_after_60_seconds(&self) -> String {
        let deadline = Instant::now() + TIME_TO_SEE_IT;
        loop {
            match next_within(&self.told, deadline) {
                Told::AskingAgain { message, after } if after == PAUSE_BEFORE_ASKING_AGAIN => {
                    return message;
                }
                Told::KeysClosedByTheUpdate
                | Told::EndNotRecorded(_)
                | Told::Stands(_)
                | Told::KeysClosed
                | Told::AskingAgain { .. }
                | Told::NotPassed => {}
            }
        }
    }

    pub fn until_it_says_that_an_end_was_not_recorded(&self) -> String {
        let deadline = Instant::now() + TIME_TO_SEE_IT;
        loop {
            if let Told::EndNotRecorded(message) = next_within(&self.told, deadline) {
                return message;
            }
        }
    }

    fn until_a_wait_of(&self, pause: Duration) -> Wait {
        let deadline = Instant::now() + TIME_TO_SEE_IT;
        loop {
            let wait = next_within(&self.waits, deadline);
            if wait.pause == pause {
                return wait;
            }
        }
    }
}

pub struct Stood {
    pub port: u16,
    pub token: String,
    folder: PathBuf,
    ending: Option<JoinHandle<Failure>>,
}

impl Drop for Stood {
    fn drop(&mut self) {
        if let Some(ending) = self.ending.take() {
            fs::write(signal_in(&self.folder), "").unwrap();
            assert!(ending.join().is_ok() || thread::panicking());
        }
    }
}

impl Stood {
    pub fn has_ended(&self) -> bool {
        self.ending.as_ref().is_none_or(JoinHandle::is_finished)
    }

    fn address(&self) -> String {
        format!("127.0.0.1:{}", self.port)
    }

    fn request_with(&self, target: &str, token: Option<&str>) -> Vec<u8> {
        let address = self.address();
        let bearer = token.map(|token| format!("Bearer {token}"));
        let mut headers = vec![("host", address.as_str())];
        headers.extend(bearer.as_deref().map(|value| ("authorization", value)));
        request("GET", target, &headers)
    }

    pub fn send_with_the_token(&self, target: &str) -> Option<Got> {
        send(
            &self.address(),
            &self.request_with(target, Some(&self.token)),
        )
    }

    fn sent_in_the_background(&self) -> Receiver<Option<Got>> {
        let address = self.address();
        let request = self.request_with("/v1/messages", Some(&self.token));
        let (answered, answer) = mpsc::channel();
        thread::spawn(move || answered.send(send(&address, &request)).unwrap());
        answer
    }

    pub fn end_by_a_signal(self, world: &World) -> Failure {
        fs::write(signal_in(&world.folder), "").unwrap();
        let failure = self.end();
        fs::remove_file(signal_in(&world.folder)).unwrap();
        failure
    }

    pub fn end(mut self) -> Failure {
        let deadline = Instant::now() + TIME_TO_SEE_IT;
        while !self.has_ended() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(10));
        }
        assert!(self.has_ended(), "the standing address did not end");
        self.ending.take().unwrap().join().unwrap()
    }
}

fn has_no_listener(address: &str) -> bool {
    let deadline = Instant::now() + Duration::from_secs(1);
    while TcpStream::connect(address).is_ok() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(10));
    }
    TcpStream::connect(address).is_err()
}

fn surroundings_for(world: &World, service: &Service) -> (SurroundingsOfATest, Watch) {
    let (told, told_of_the_test) = mpsc::channel();
    let (waits, waits_of_the_test) = mpsc::channel();
    let (agents, agents_of_the_test) = mpsc::channel();
    let surroundings = SurroundingsOfATest {
        folder: world.folder.clone(),
        roots: vec![service.certificate.clone()],
        told,
        waits,
        agents,
        pauses_end_when_the_test_ends_them: false,
    };
    let watch = Watch {
        told: told_of_the_test,
        waits: waits_of_the_test,
        agents: agents_of_the_test,
    };
    (surroundings, watch)
}

fn started(world: &World, names: Names, surroundings: SurroundingsOfATest) -> Stood {
    let port = free_port();
    let token = hex_of(&random_bytes::<16>().unwrap());
    let order = Stand {
        names,
        standing: Standing {
            port,
            token: token.clone(),
        },
        added_keys: Vec::new(),
    };
    let socket = world.places().socket;
    let ending = thread::spawn(move || client::stand(&socket, &order, &surroundings));
    Stood {
        port,
        token,
        folder: world.folder.clone(),
        ending: Some(ending),
    }
}

pub fn standing_of(world: &World, names: &[&str], service: &Service) -> (Stood, Watch) {
    standing_of_names(world, names_of(names), service)
}

pub fn standing_of_names(world: &World, names: Names, service: &Service) -> (Stood, Watch) {
    let (surroundings, watch) = surroundings_for(world, service);
    (started(world, names, surroundings), watch)
}

pub fn standing_whose_pauses_the_test_ends(world: &World, service: &Service) -> (Stood, Watch) {
    let (surroundings, watch) = surroundings_for(world, service);
    let stood = started(
        world,
        names_of(&["first"]),
        SurroundingsOfATest {
            pauses_end_when_the_test_ends_them: true,
            ..surroundings
        },
    );
    (stood, watch)
}

fn keys_at(address: &str, names: &[&str]) -> Vec<String> {
    names
        .iter()
        .map(|name| key_entry(name, address, "bearer"))
        .collect()
}

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn value_in(recorded: &Recorded) -> String {
    recorded.header("authorization")
}

fn bearer_of(name: &str) -> String {
    format!("Bearer {}", value_of(name))
}

fn status_and_retry_after(got: &Got) -> (u16, String) {
    (got.status, got.header("retry-after"))
}

pub fn answer_and_time_while_closed(stood: &Stood) -> (Option<(u16, String)>, Duration) {
    let sent_at = Instant::now();
    let got = stood.send_with_the_token(TARGET_WHILE_CLOSED);
    (got.as_ref().map(status_and_retry_after), sent_at.elapsed())
}

pub fn answer_to_wait_for_the_keys() -> (u16, String) {
    (503, String::from("1"))
}

fn first_request_sent_on_after(stood: &Stood, service: &Service) -> String {
    let after = stood.send_with_the_token(TARGET_AFTER).unwrap();
    assert_eq!(after.status, 200);
    service.received().target
}

fn another_program_can_listen_at(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn failure_of_a_run_in(world: &World, names: &[&str]) -> Failure {
    let order = order_of(names_of(names), "true");
    let start = || {
        start_agent_in(
            world.folder.clone(),
            Sender::with_roots(Vec::new()).unwrap(),
        );
        Ok(())
    };
    world.run_that_starts(&order, start).0.unwrap_err()
}

fn failure_of_a_stand_in(world: &World, names: &[&str], service: &Service) -> (Failure, bool) {
    failure_of_a_stand_of(world, names_of(names), service)
}

pub fn failure_of_a_stand_of(world: &World, names: Names, service: &Service) -> (Failure, bool) {
    let (stood, _watch) = standing_of_names(world, names, service);
    let address = stood.address();
    let failure = stood.end();
    (failure, has_no_listener(&address))
}

pub fn let_a_stand_be_refused_until_its_agent_ended(world: &World, name: &str, service: &Service) {
    let (stood, watch) = standing_of(world, &[name], service);
    let failure = stood.end();
    assert!(matches!(failure, Failure::Refused(_)), "{failure}");
    for agent in watch.agents.try_iter() {
        world.clear_the_socket_of(agent);
    }
}

#[test]
fn a_request_to_the_standing_address_is_sent_with_the_value_of_the_first_key() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first", "second"]));
    let (stood, watch) = standing_of(&world, &["first", "second"], &service);

    let address = watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(address, format!("http://127.0.0.1:{}", stood.port));
    assert_eq!(got.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("first"));
}

#[test]
fn a_full_key_at_the_standing_address_moves_it_to_the_next_key() {
    let service = service(|request| {
        if value_in(request) == bearer_of("first") {
            Reply::of(429, "full")
        } else {
            Reply::of(200, "the answer of the service")
        }
    });
    let world = World::with_keys(&keys_at(&service.address("/"), &["first", "second"]));
    let (stood, watch) = standing_of(&world, &["first", "second"], &service);
    watch.until_it_stands();

    let got = stood.send_with_the_token("/v1/messages").unwrap();
    let tried = [service.received(), service.received()].map(|tried| value_in(&tried));
    let next = stood.send_with_the_token("/v1/messages").unwrap();

    assert_eq!(got.status, 200);
    assert_eq!(tried, [bearer_of("first"), bearer_of("second")]);
    assert_eq!(next.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("second"));
}

#[test]
fn a_request_without_the_token_of_the_settings_is_refused() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let another_token = hex_of(&random_bytes::<16>().unwrap());

    for token in [Some(another_token.as_str()), None] {
        let got = send(&stood.address(), &stood.request_with("/v1/models", token)).unwrap();

        assert_eq!(got.status, 403, "{token:?}");
    }
    assert_eq!(first_request_sent_on_after(&stood, &service), TARGET_AFTER);
}

#[test]
fn a_request_that_a_run_refuses_is_refused_at_the_standing_address() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/v1/"), &["first"]));
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let address = stood.address();
    let bearer = format!("Bearer {}", stood.token);
    let of_the_run = [
        ("host", address.as_str()),
        ("authorization", bearer.as_str()),
    ];
    let chunked = [
        ("host", address.as_str()),
        ("authorization", bearer.as_str()),
        ("transfer-encoding", "chunked"),
    ];
    let refused: [(Vec<u8>, u16); 4] = [
        (
            request(
                "GET",
                "/v1/models",
                &[("host", "example.com"), ("authorization", &bearer)],
            ),
            403,
        ),
        (request("GET", "/api/hello", &of_the_run), 403),
        (request("GET", "/v1/../api/hello", &of_the_run), 403),
        (request("POST", "/v1/messages", &chunked), 411),
    ];

    for (refused, status) in refused {
        let got = send(&address, &refused).unwrap();

        assert_eq!(got.status, status, "{}", String::from_utf8_lossy(&refused));
    }
    assert_eq!(first_request_sent_on_after(&stood, &service), TARGET_AFTER);
}

#[test]
fn a_name_that_no_key_has_ends_the_standing_address_with_the_name_in_its_message() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));

    let (failure, port_has_no_listener) = failure_of_a_stand_in(&world, &["absent"], &service);

    assert!(matches!(
        &failure,
        Failure::Refused(Why::NoKey { name }) if name == "absent"
    ));
    assert!(failure.to_string().contains("absent"));
    assert!(port_has_no_listener);
}

#[test]
fn a_maker_gets_no_standing_address() {
    let service = service(ok);
    let address = service.address("/");
    let world = World::with_keys(&[
        key_entry("records", &address, "bearer"),
        maker(&key_entry("records-maker", &address, "bearer")),
    ]);

    let (failure, port_has_no_listener) =
        failure_of_a_stand_in(&world, &["records-maker"], &service);

    assert!(failure.to_string().contains("records-maker"));
    assert!(port_has_no_listener);
}

#[test]
fn names_that_a_run_refuses_end_the_standing_address_with_the_message_of_a_run() {
    let service = service(ok);
    let address = service.address("/");
    let keys = [
        key_entry("first", &address, "bearer"),
        key_entry("twice", &address, "bearer"),
        key_entry("twice", &address, "bearer"),
        key_entry("other", "https://localhost:1/", "bearer"),
    ];
    let world = World::with_keys(&keys);
    let world_of_the_runs = World::with_keys(&keys);
    let names: [&[&str]; 3] = [&["twice"], &["first", "first"], &["first", "other"]];

    for names in names {
        let (failure, port_has_no_listener) = failure_of_a_stand_in(&world, names, &service);

        assert!(
            matches!(
                &failure,
                Failure::Refused(
                    Why::TwoKeys { .. } | Why::NamedTwice { .. } | Why::KeysDiffer { .. }
                )
            ),
            "{names:?}: {failure:?}"
        );
        assert_eq!(
            failure.to_string(),
            failure_of_a_run_in(&world_of_the_runs, names).to_string(),
            "{names:?}"
        );
        assert!(port_has_no_listener, "{names:?}");
    }
}

#[test]
fn keys_that_are_not_open_at_the_start_are_opened_by_one_presence_for_the_first_name() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    let (stood, watch) = standing_of(&world, &["first"], &service);

    watch.until_it_stands();
    let got = stood.send_with_the_token("/v1/models").unwrap();

    let prompts = world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first"));
    assert_eq!(got.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("first"));
}

fn world_whose_person_refuses() -> World {
    let world = World::with_keys(&keys_at("https://localhost:1/", &["first"]));
    world.refuse_the_next_prompts();
    world
}

fn world_that_is_not_enrolled() -> World {
    let world = World::new();
    world.write_vault(&entries_of(&keys_at("https://localhost:1/", &["first"])));
    world
}

fn world_whose_presence_file_does_not_open_the_vault() -> World {
    let keys = keys_at("https://localhost:1/", &["first"]);
    let world = World::with_keys(&keys);
    world.write_vault_with(&[7; 32], &entries_of(&keys));
    world
}

#[test]
fn keys_that_are_not_opened_at_the_start_end_it_with_the_message_of_a_run() {
    let service = service(ok);
    let worlds: [(Why, fn() -> World); 3] = [
        (Why::PresenceRefused, world_whose_person_refuses),
        (Why::NotEnrolled, world_that_is_not_enrolled),
        (
            Why::PresenceStale,
            world_whose_presence_file_does_not_open_the_vault,
        ),
    ];

    for (why, world_of) in worlds {
        let (failure, port_has_no_listener) =
            failure_of_a_stand_in(&world_of(), &["first"], &service);

        assert!(
            matches!(&failure, Failure::Refused(refused) if *refused == why),
            "{why:?}: {failure:?}"
        );
        assert_eq!(
            failure.to_string(),
            failure_of_a_run_in(&world_of(), &["first"]).to_string(),
            "{why:?}"
        );
        assert!(port_has_no_listener, "{why:?}");
    }
}

#[test]
fn the_end_of_the_window_asks_for_presence_once_and_the_same_address_serves_after_it() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    world.set_key_minutes(1440);
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    world.hold_the_next_prompts();

    world.set_minutes_after_the_start(1441);
    when(|| world.prompts().len() == 2);
    let answers_while_the_prompt_is_shown = [(); 2].map(|()| answer_and_time_while_closed(&stood));
    world.let_the_held_prompts_end();
    watch.until_it_stands();
    let after = stood.send_with_the_token(TARGET_AFTER).unwrap();
    let first_sent_on = service.received();
    thread::sleep(Duration::from_millis(200));

    for (answer, elapsed) in answers_while_the_prompt_is_shown {
        assert_eq!(answer, Some(answer_to_wait_for_the_keys()));
        assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
    }
    assert_eq!(after.status, 200);
    assert_eq!(first_sent_on.target, TARGET_AFTER);
    assert_eq!(value_in(&first_sent_on), bearer_of("first"));
    let prompts = world.prompts();
    assert_eq!(prompts.len(), 2);
    assert!(prompts[1].contains("first"), "{prompts:?}");
}

#[test]
fn a_lock_asks_for_presence_again_and_the_same_address_serves_after_it() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    world.hold_the_next_prompts();

    client::lock(&world.places().socket).unwrap();
    when(|| world.prompts().len() == 2);
    let (answer, elapsed) = answer_and_time_while_closed(&stood);
    world.let_the_held_prompts_end();
    watch.until_it_stands();
    let after = stood.send_with_the_token(TARGET_AFTER).unwrap();
    let first_sent_on = service.received();

    assert_eq!(answer, Some(answer_to_wait_for_the_keys()));
    assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
    assert_eq!(after.status, 200);
    assert_eq!(first_sent_on.target, TARGET_AFTER);
    assert_eq!(value_in(&first_sent_on), bearer_of("first"));
}

#[test]
fn another_program_cannot_listen_at_the_port_while_the_keys_are_closed() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    let (stood, watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    world.hold_the_next_prompts();
    world.refuse_the_next_prompts();

    client::lock(&world.places().socket).unwrap();
    when(|| world.prompts().len() == 2);
    let listens_while_the_prompt_is_shown = another_program_can_listen_at(stood.port);
    world.let_the_held_prompts_end();
    watch.until_it_asks_again_after_60_seconds();
    let listens_between_two_prompts = another_program_can_listen_at(stood.port);
    world.let_the_person_answer_the_next_prompts();
    end_the_pause(&world);
    watch.until_it_stands();
    let after = stood.send_with_the_token("/v1/models").unwrap();

    assert!(!listens_while_the_prompt_is_shown);
    assert!(!listens_between_two_prompts);
    assert_eq!(after.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("first"));
}

fn an_answer_that_the_service_holds_is_ended_when_the_keys_close(close: fn(&World)) {
    let service = service(ok);
    let silent = service_whose_first_connection_gets_no_answer(&service);
    let world = World::with_keys(&keys_at(&silent.address("/"), &["first"]));
    world.set_key_minutes(1440);
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let held = stood.sent_in_the_background();
    silent.until_it_holds_a_connection();
    thread::sleep(TIME_FOR_THE_REQUEST_TO_REACH_THE_SERVICE);

    close(&world);
    let closed_at = Instant::now();
    let answer_of_the_held = held.recv_timeout(TIME_OF_A_REFUSAL);
    let ended_after = closed_at.elapsed();
    when(|| world.prompts().len() == 2);
    watch.until_it_stands();
    let after = stood.send_with_the_token("/v1/models").unwrap();

    let answer_of_the_held = answer_of_the_held.unwrap();
    assert!(answer_of_the_held.is_none());
    assert!(ended_after < TIME_OF_A_REFUSAL, "{ended_after:?}");
    assert_eq!(after.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("first"));
}

fn locked(world: &World) {
    client::lock(&world.places().socket).unwrap();
}

fn takes_no_connection_within(address: &str, time: Duration) -> bool {
    let address: SocketAddr = address.parse().unwrap();
    matches!(
        TcpStream::connect_timeout(&address, time),
        Err(cause) if cause.kind() == io::ErrorKind::TimedOut
    )
}

#[test]
fn a_connection_to_the_service_that_is_not_made_when_the_keys_close_ends_within_5_seconds() {
    assert!(takes_no_connection_within(
        "192.0.2.1:443",
        Duration::from_secs(1)
    ));
    let service = service(ok);
    let world = World::with_keys(&keys_at("https://192.0.2.1/", &["first"]));
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let held = stood.sent_in_the_background();
    thread::sleep(TIME_FOR_THE_REQUEST_TO_REACH_THE_SERVICE);
    world.hold_the_next_prompts();

    locked(&world);
    let closed_at = Instant::now();
    let answer_of_the_held = held.recv_timeout(TIME_OF_A_REFUSAL);
    let ended_after = closed_at.elapsed();
    when(|| world.prompts().len() == 2);
    let (answer, elapsed) = answer_and_time_while_closed(&stood);
    world.let_the_held_prompts_end();
    watch.until_it_stands();

    assert!(answer_of_the_held.unwrap().is_none());
    assert!(ended_after < TIME_OF_A_REFUSAL, "{ended_after:?}");
    assert_eq!(answer, Some(answer_to_wait_for_the_keys()));
    assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
}

#[test]
fn another_answer_of_the_process_that_holds_the_keys_is_told_by_its_kind_alone() {
    let failure = Failure::AnotherAnswer(Answer::Run {
        address: String::from("http://127.0.0.1:4321"),
        token: String::from("the-token-of-a-run"),
    });

    let told = failure.to_string();

    assert!(told.ends_with(": run"), "{told}");
    assert!(!told.contains("the-token-of-a-run"), "{told}");
    assert!(!told.contains("4321"), "{told}");
}

#[test]
fn the_relay_ends_with_a_failure_when_its_listener_takes_no_connection() {
    let not_a_listener = UdpSocket::bind(("127.0.0.1", 0)).unwrap();
    let listener = TcpListener::from(OwnedFd::from(not_a_listener));
    listener.set_nonblocking(true).unwrap();
    let (ended_sender, ended) = mpsc::channel();
    thread::spawn(move || {
        let (_orders_of_the_test, orders) = mpsc::channel();
        let served = relay::serve(&listener, &orders, &|_failure| {});
        ended_sender.send(served).unwrap();
    });

    let served = ended.recv_timeout(TIME_TO_SEE_IT).unwrap();

    assert!(
        matches!(served, Err(relay::Failure::NoMoreConnections(_))),
        "{served:?}"
    );
}

fn past_the_window(world: &World) {
    world.set_minutes_after_the_start(1441);
}

#[test]
fn an_answer_that_the_service_holds_is_ended_by_a_lock_and_the_address_serves_after_the_presence() {
    an_answer_that_the_service_holds_is_ended_when_the_keys_close(locked);
}

#[test]
fn an_answer_that_the_service_holds_is_ended_by_the_end_of_the_window() {
    an_answer_that_the_service_holds_is_ended_when_the_keys_close(past_the_window);
}

#[test]
fn keys_that_a_process_holds_closed_for_a_run_that_goes_on_are_locked_before_presence_is_asked() {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    world.start_holding(Sender::with_roots(vec![service.certificate.clone()]).unwrap());
    let run_of_a_command = world.grant("first");
    let (stood, watch) = standing_of(&world, &["first"], &service);
    watch.until_it_stands();
    let prompts_while_the_hold_had_them_open = world.prompts().len();

    world.set_minutes_after_the_start(481);
    watch.until_it_stands();
    let after = stood.send_with_the_token("/v1/models").unwrap();

    assert_eq!(prompts_while_the_hold_had_them_open, 0);
    let prompts = world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("first"), "{prompts:?}");
    assert!(has_no_listener(&run_of_a_command.address));
    assert_eq!(after.status, 200);
    assert_eq!(value_in(&service.received()), bearer_of("first"));
}

#[test]
fn a_key_that_is_gone_after_a_closing_does_not_end_it_and_serves_after_it_is_back_and_a_lock() {
    let service = service(ok);
    let keys = keys_at(&service.address("/"), &["first"]);
    let world = World::with_keys(&keys);
    let (stood, watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    world.write_vault(&entries_of(&keys_at(&service.address("/"), &["other"])));

    client::lock(&world.places().socket).unwrap();
    watch.until_it_asks_again_after_60_seconds();
    let (answer_without_the_key, elapsed) = answer_and_time_while_closed(&stood);
    end_the_pause(&world);
    watch.until_it_asks_again_after_60_seconds();
    let has_ended = stood.has_ended();
    let prompts_without_the_key = world.prompts().len();
    world.write_vault(&entries_of(&keys));
    client::lock(&world.places().socket).unwrap();
    end_the_pause(&world);
    watch.until_it_stands();
    let after = stood.send_with_the_token(TARGET_AFTER).unwrap();

    assert_eq!(prompts_without_the_key, 2);
    assert_eq!(world.prompts().len(), 3);
    assert_eq!(answer_without_the_key, Some(answer_to_wait_for_the_keys()));
    assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
    assert!(!has_ended);
    assert_eq!(after.status, 200);
    assert_eq!(service.received().target, TARGET_AFTER);
}

fn prompts_that_end_without_a_presence_are_asked_again_after_60_seconds(end_them: fn(&World)) {
    let service = service(ok);
    let world = World::with_keys(&keys_at(&service.address("/"), &["first"]));
    let (stood, watch) = standing_whose_pauses_the_test_ends(&world, &service);
    watch.until_it_stands();
    end_them(&world);

    client::lock(&world.places().socket).unwrap();
    watch.until_it_asks_again_after_60_seconds();
    let (answer_between_the_prompts, elapsed) = answer_and_time_while_closed(&stood);
    end_the_pause(&world);
    let after_the_first = watch.until_a_wait_of(PAUSE_BEFORE_ASKING_AGAIN);
    watch.until_it_asks_again_after_60_seconds();
    let has_ended = stood.has_ended();
    world.let_the_person_answer_the_next_prompts();
    end_the_pause(&world);
    let after_the_second = watch.until_a_wait_of(PAUSE_BEFORE_ASKING_AGAIN);
    watch.until_it_stands();
    let after = stood.send_with_the_token(TARGET_AFTER).unwrap();
    let first_sent_on = service.received();

    assert_eq!(PAUSE_BEFORE_ASKING_AGAIN, Duration::from_secs(60));
    assert_eq!(after_the_first.prompts_at_its_start, 2);
    assert_eq!(after_the_first.prompts_at_its_end, 2);
    assert_eq!(after_the_second.prompts_at_its_start, 3);
    assert_eq!(after_the_second.prompts_at_its_end, 3);
    assert!(!has_ended);
    assert_eq!(
        answer_between_the_prompts,
        Some(answer_to_wait_for_the_keys())
    );
    assert!(elapsed < TIME_OF_A_REFUSAL, "{elapsed:?}");
    assert_eq!(world.prompts().len(), 4);
    assert_eq!(after.status, 200);
    assert_eq!(first_sent_on.target, TARGET_AFTER);
    assert_eq!(value_in(&first_sent_on), bearer_of("first"));
}

#[test]
fn prompts_that_end_with_the_status_of_a_cancel_are_asked_again_after_60_seconds() {
    prompts_that_end_without_a_presence_are_asked_again_after_60_seconds(
        World::refuse_the_next_prompts,
    );
}

#[test]
fn prompts_that_end_with_a_trouble_of_the_helper_are_asked_again_after_60_seconds() {
    prompts_that_end_without_a_presence_are_asked_again_after_60_seconds(
        World::end_the_next_prompts_without_the_person,
    );
}
