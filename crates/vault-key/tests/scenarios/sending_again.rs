#![cfg(test)]

use crate::support::{
    self, answer_on, asked, key_entry, request_with_a_body, send, service,
    service_that_answers_each_connection_by_itself, service_that_may_drop, value_of, Got, Granted,
    Recorded, Reply, Service, World,
};
use std::io::{Read, Write};
use std::iter;
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::mpsc::{self, Receiver};
use std::time::{Duration, Instant};
use vault_key::client;
use vault_key::gate::Change;

const NAMES: [&str; 3] = ["first", "second", "third"];

fn name_of_the_value(request: &Recorded) -> String {
    NAMES
        .iter()
        .find(|name| request.header("authorization") == format!("Bearer {}", value_of(name)))
        .map_or_else(String::new, |name| (*name).to_owned())
}

fn seconds_to_wait_for(name: &str) -> String {
    match name {
        "first" => String::from("30"),
        "second" => String::from("60"),
        _ => String::from("90"),
    }
}

fn full(name: &str) -> Reply {
    Reply {
        headers: vec![(String::from("retry-after"), seconds_to_wait_for(name))],
        ..Reply::of(429, &format!("{name} is full"))
    }
}

fn answered(name: &str) -> Reply {
    Reply::of(200, &format!("answered with {name}"))
}

fn full_for_the_names_in_the_body(request: &Recorded) -> Reply {
    let name = name_of_the_value(request);
    let is_full = String::from_utf8_lossy(&request.body)
        .split_whitespace()
        .any(|full| full == name);
    if is_full {
        full(&name)
    } else {
        answered(&name)
    }
}

fn run_of(service: &Service, names: &[&str]) -> (World, Granted) {
    let address = service.address("/");
    let entries: Vec<String> = names
        .iter()
        .map(|name| key_entry(name, &address, "bearer"))
        .collect();
    let world = World::with_keys(&entries);
    world.start_agent_for(service);
    let (name, then) = names.split_first().unwrap();
    let run = world.grant_of_keys(name, then);
    (world, run)
}

fn request_of(run: &Granted, body: &str) -> Vec<u8> {
    request_with_a_body(
        "POST /v1/messages?beta=true",
        &[
            ("host", &run.address),
            ("authorization", &format!("Bearer {}", run.token)),
            ("anthropic-beta", "oauth-2025-04-20"),
        ],
        body.as_bytes(),
    )
}

fn post(run: &Granted, body: &str) -> Got {
    send(&run.address, &request_of(run, body)).unwrap()
}

fn connection_with_a_request(run: &Granted, body: &str) -> TcpStream {
    let mut connection = TcpStream::connect(&run.address).unwrap();
    connection.write_all(&request_of(run, body)).unwrap();
    connection
}

struct HoldingService {
    service: Service,
    holds: Receiver<()>,
    release: mpsc::Sender<()>,
}

fn service_that_holds_the_try_with_the_first_and_finds_it_full() -> HoldingService {
    let (hold, holds) = mpsc::channel();
    let (release, released) = mpsc::channel::<()>();
    let service = service(move |request| match name_of_the_value(request).as_str() {
        "first" => {
            hold.send(()).unwrap();
            released.recv().unwrap();
            full("first")
        }
        name => answered(name),
    });
    HoldingService {
        service,
        holds,
        release,
    }
}

impl HoldingService {
    fn wait_for_the_hold(&self) {
        self.holds.recv_timeout(Duration::from_secs(5)).unwrap();
    }
}

fn each_received(service: &Service) -> Vec<Recorded> {
    iter::from_fn(|| {
        service
            .requests
            .recv_timeout(Duration::from_millis(300))
            .ok()
    })
    .collect()
}

fn names_of(received: &[Recorded]) -> Vec<String> {
    received.iter().map(name_of_the_value).collect()
}

fn headers_other_than_the_value(request: &Recorded) -> Vec<(String, String)> {
    request
        .headers
        .iter()
        .filter(|(name, _)| name != "authorization")
        .cloned()
        .collect()
}

#[test]
fn a_request_that_the_first_key_is_full_for_is_sent_the_same_with_the_second() {
    let service = service(full_for_the_names_in_the_body);
    let (_world, run) = run_of(&service, &["first", "second"]);

    let got = post(&run, "first");

    let received = each_received(&service);
    assert_eq!(names_of(&received), ["first", "second"]);
    let [with_the_first, with_the_second] = received.as_slice() else {
        panic!("{received:?}");
    };
    assert_eq!(with_the_second.method, "POST");
    assert_eq!(with_the_second.target, "/v1/messages?beta=true");
    assert_eq!(with_the_second.body, b"first");
    assert_eq!(with_the_first.method, with_the_second.method);
    assert_eq!(with_the_first.target, with_the_second.target);
    assert_eq!(with_the_first.body, with_the_second.body);
    assert_eq!(
        headers_other_than_the_value(with_the_first),
        headers_other_than_the_value(with_the_second)
    );
    assert_eq!(got.status, 200);
    assert_eq!(got.text(), "answered with second");
    assert_eq!(got.header("retry-after"), "");
}

#[test]
fn the_run_goes_on_with_the_key_that_was_answered() {
    let service = service(full_for_the_names_in_the_body);
    let (_world, run) = run_of(&service, &["first", "second"]);
    post(&run, "first");
    assert_eq!(names_of(&each_received(&service)), ["first", "second"]);

    let got = post(&run, "");

    assert_eq!(got.status, 200);
    assert_eq!(names_of(&each_received(&service)), ["second"]);
}

#[test]
fn the_order_goes_round_from_the_last_key_to_the_first() {
    let service = service(full_for_the_names_in_the_body);
    let (_world, run) = run_of(&service, &["first", "second", "third"]);
    post(&run, "first");
    assert_eq!(names_of(&each_received(&service)), ["first", "second"]);

    let got = post(&run, "second third");
    let received = each_received(&service);
    post(&run, "");

    assert_eq!(names_of(&received), ["second", "third", "first"]);
    assert_eq!(got.status, 200);
    assert_eq!(got.text(), "answered with first");
    assert_eq!(names_of(&each_received(&service)), ["first"]);
}

#[test]
fn when_each_key_is_full_the_command_gets_the_last_429_and_the_current_key_stays() {
    let service = service(full_for_the_names_in_the_body);
    let (_world, run) = run_of(&service, &["first", "second"]);
    let started = Instant::now();

    let got = post(&run, "first second");
    let tried_each_key_within = started.elapsed();
    let received = each_received(&service);
    post(&run, "");

    assert_eq!(names_of(&received), ["first", "second"]);
    assert!(
        tried_each_key_within < Duration::from_secs(5),
        "{tried_each_key_within:?}"
    );
    assert_eq!(got.status, 429);
    assert_eq!(got.header("retry-after"), "60");
    assert_eq!(got.text(), "second is full");
    assert_eq!(names_of(&each_received(&service)), ["first"]);
}

#[test]
fn a_key_that_gives_no_answer_after_a_full_one_gives_502_and_no_later_key_is_tried() {
    let service = service_that_may_drop(|request| match name_of_the_value(request).as_str() {
        "first" => Some(full("first")),
        "second" => None,
        name => Some(answered(name)),
    });
    let (_world, run) = run_of(&service, &["first", "second", "third"]);

    let got = post(&run, "a request");
    let received = each_received(&service);
    post(&run, "a request");

    assert_eq!(got.status, 502);
    assert!(!got.text().contains("first is full"), "{}", got.text());
    assert_eq!(got.header("retry-after"), "");
    assert_eq!(names_of(&received), ["first", "second"]);
    assert_eq!(names_of(&each_received(&service))[0], "first");
}

#[test]
fn a_first_key_that_gives_no_answer_gives_502_and_stays_the_current_one() {
    let service = service_that_may_drop(|request| match name_of_the_value(request).as_str() {
        "first" => None,
        name => Some(answered(name)),
    });
    let (_world, run) = run_of(&service, &["first", "second"]);

    let got = post(&run, "a request");
    let received = each_received(&service);
    post(&run, "a request");

    assert_eq!(got.status, 502);
    assert_eq!(names_of(&received), ["first"]);
    assert_eq!(names_of(&each_received(&service)), ["first"]);
}

#[test]
fn a_run_with_one_key_gives_the_429_as_the_service_gave_it() {
    let service = service(|_| full("first"));
    let (_world, run) = run_of(&service, &["first"]);

    let got = post(&run, "a request");

    assert_eq!(names_of(&each_received(&service)), ["first"]);
    assert_eq!(got.status, 429);
    assert_eq!(got.header("retry-after"), "30");
    assert_eq!(got.text(), "first is full");
}

#[test]
fn another_status_is_given_back_and_the_run_stays_with_its_key() {
    let service = service(|request| {
        let status = String::from_utf8_lossy(&request.body)
            .parse()
            .unwrap_or(200);
        Reply::of(status, "the answer of the service")
    });
    let (_world, run) = run_of(&service, &["first", "second"]);

    for status in [401, 500, 529] {
        let got = post(&run, &status.to_string());
        let received = each_received(&service);
        post(&run, "");

        assert_eq!(got.status, status);
        assert_eq!(names_of(&received), ["first"], "{status}");
        assert_eq!(names_of(&each_received(&service)), ["first"], "{status}");
    }
}

#[test]
fn two_requests_at_one_time_each_reach_the_full_key_once_at_most() {
    let service = service(|request| match name_of_the_value(request).as_str() {
        "first" => full("first"),
        name => answered(name),
    });
    let (_world, run) = run_of(&service, &["first", "second"]);
    let connections: Vec<TcpStream> = ["one", "two"]
        .iter()
        .map(|body| {
            let mut connection = TcpStream::connect(&run.address).unwrap();
            connection.write_all(&request_of(&run, body)).unwrap();
            connection
        })
        .collect();

    let statuses: Vec<u16> = connections
        .into_iter()
        .map(|connection| answer_on(connection).unwrap().status)
        .collect();

    let received = each_received(&service);
    post(&run, "three");

    assert_eq!(statuses, [200, 200]);
    for body in ["one", "two"] {
        let with_the_first = received
            .iter()
            .filter(|request| {
                request.body == body.as_bytes() && name_of_the_value(request) == "first"
            })
            .count();
        assert!(with_the_first <= 1, "{body}: {received:?}");
    }
    assert_eq!(names_of(&each_received(&service)), ["second"]);
}

#[test]
fn when_each_key_is_full_the_current_key_stays_and_does_not_go_back_to_the_first() {
    let service = service(full_for_the_names_in_the_body);
    let (_world, run) = run_of(&service, &["first", "second"]);
    post(&run, "first");
    assert_eq!(names_of(&each_received(&service)), ["first", "second"]);

    let got = post(&run, "first second");
    let received = each_received(&service);
    post(&run, "");

    assert_eq!(got.status, 429);
    assert_eq!(names_of(&received), ["second", "first"]);
    assert_eq!(names_of(&each_received(&service)), ["second"]);
}

#[test]
fn a_429_after_the_window_ended_is_not_tried_with_the_next_key_and_the_command_gets_403() {
    let holding = service_that_holds_the_try_with_the_first_and_finds_it_full();
    let (world, run) = run_of(&holding.service, &["first", "second"]);
    let connection = connection_with_a_request(&run, "a request");
    holding.wait_for_the_hold();

    world.set_minutes_after_the_start(481);
    holding.release.send(()).unwrap();
    let got = answer_on(connection).unwrap();

    assert_eq!(names_of(&each_received(&holding.service)), ["first"]);
    assert_eq!(got.status, 403);
    assert!(got.text().contains("키가 닫혔습니다"), "{}", got.text());
}

#[test]
fn a_429_after_the_approval_of_a_key_of_the_run_ended_is_given_back_and_not_tried_again() {
    for first_to_be_approved in ["first", "second"] {
        let holding = service_that_holds_the_try_with_the_first_and_finds_it_full();
        let address = holding.service.address("/");
        let world = World::with_keys(
            &["first", "second"].map(|name| asked(&key_entry(name, &address, "bearer"))),
        );
        world.start_agent_for(&holding.service);
        drop(
            world
                .grant_of(&support::names_of(&[first_to_be_approved]))
                .unwrap(),
        );
        world.set_minutes_after_the_start(10);
        let run = world
            .grant_of(&support::names_of(&["first", "second"]))
            .unwrap();
        let connection = connection_with_a_request(&run, "a request");
        holding.wait_for_the_hold();

        world.set_minutes_after_the_start(16);
        holding.release.send(()).unwrap();
        let got = answer_on(connection).unwrap();

        assert_eq!(names_of(&each_received(&holding.service)), ["first"]);
        assert_eq!(got.status, 429, "{first_to_be_approved}");
        assert_eq!(got.header("retry-after"), seconds_to_wait_for("first"));
        assert_eq!(got.text(), "first is full");
    }
}

#[test]
fn a_429_after_the_keys_were_locked_is_not_tried_with_the_next_key() {
    let holding = service_that_holds_the_try_with_the_first_and_finds_it_full();
    let (world, run) = run_of(&holding.service, &["first", "second"]);
    let connection = connection_with_a_request(&run, "a request");
    holding.wait_for_the_hold();

    client::lock(&world.places().socket).unwrap();
    let cut = answer_on(connection);
    holding.release.send(()).unwrap();

    assert!(cut.is_none());
    assert_eq!(names_of(&each_received(&holding.service)), ["first"]);
}

fn service_whose_first_two_are_full_and_that_holds_the_slow_request_with(
    held: &'static str,
    gate: SocketAddr,
) -> Service {
    service_that_answers_each_connection_by_itself(move |request| {
        let name = name_of_the_value(request);
        if request.body == b"slow" && name == held {
            let mut until_the_test_lets_go = TcpStream::connect(gate).unwrap();
            assert_eq!(until_the_test_lets_go.read(&mut [0]).unwrap(), 0);
            answered(&name)
        } else if name == "third" {
            answered(&name)
        } else {
            full(&name)
        }
    })
}

#[test]
fn a_slow_answer_of_a_key_that_the_run_has_left_leaves_the_run_with_its_later_key() {
    for held in ["first", "second"] {
        let gate = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let service = service_whose_first_two_are_full_and_that_holds_the_slow_request_with(
            held,
            gate.local_addr().unwrap(),
        );
        let (_world, run) = run_of(&service, &["first", "second", "third"]);
        let slow = connection_with_a_request(&run, "slow");
        let (held_until_it_is_dropped, _) = gate.accept().unwrap();

        let of_another_request = post(&run, "another");
        drop(held_until_it_is_dropped);
        let of_the_slow_one = answer_on(slow).unwrap();
        each_received(&service);
        post(&run, "the next");

        assert_eq!(of_another_request.text(), "answered with third");
        assert_eq!(of_the_slow_one.text(), format!("answered with {held}"));
        assert_eq!(names_of(&each_received(&service)), ["third"], "{held}");
    }
}

#[test]
fn a_change_moves_the_current_key_that_its_request_found_full() {
    let change = Change {
        full: vec![1, 2],
        answered: 0,
    };

    assert_eq!(change.current_after(2), 0);
}

#[test]
fn a_change_leaves_a_current_key_that_its_request_did_not_find_full() {
    let change = Change {
        full: vec![0],
        answered: 1,
    };

    assert_eq!(change.current_after(2), 2);
}
