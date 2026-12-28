#![cfg(test)]

use super::support::{
    at_this_device, connected, fields_in, free_port, receiving, studio, HostHere, A_MOMENT,
};
use socket2::SockRef;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::thread;
use std::time::Duration;

const LONGEST_CONTENT: usize = 716_800;
const CLOSE: &str = r#"{"type":"share-close"}"#;
const DISCONNECT: &str = r#"{"type":"share-disconnect"}"#;

fn assert_nobody_is_at(port: u16) {
    assert!(
        TcpStream::connect_timeout(&at_this_device(port).into(), Duration::from_secs(2)).is_err()
    );
}

fn assert_nobody_answers_at(port: u16) {
    let mut sender = HostHere::that_asks(&[at_this_device(port)]);
    assert_eq!(
        sender.ask(r#"{"type":"share-discover","waitMs":300}"#),
        fields_in(r#"{"ok":true,"peers":[]}"#)
    );
}

#[test]
fn a_connection_is_told_before_what_came_over_it() {
    let studio = studio();
    let mut sender = HostHere::that_asks(&[]);

    let answer = sender.connect(studio.port);
    sender.send(b"at once");

    assert_eq!(
        answer,
        fields_in(&format!(
            r#"{{"ok":true,"addr":"127.0.0.1:{}"}}"#,
            studio.port
        ))
    );
    studio.host.peer();
    assert_eq!(studio.host.content(), b"at once");
}

#[test]
fn a_host_that_receives_does_not_connect() {
    let mut studio = studio();
    let further = receiving("attic", "");

    assert_eq!(studio.host.connect(further.port)["error"], "\"busy\"");

    further.host.says_nothing();
    studio.takes_the_next_connection();
}

#[test]
fn a_further_device_waits_until_the_connection_before_it_ended() {
    let (studio, mut sender) = connected();
    let mut further = HostHere::that_asks(&[]);
    assert_eq!(further.connect(studio.port)["ok"], "true");
    assert_eq!(further.send(b"from the third")["ok"], "true");
    studio.host.says_nothing();
    thread::sleep(A_MOMENT);

    sender.ends_its_connection_for(DISCONNECT);

    studio.host.closed_by_a_side();
    studio.host.peer();
    assert_eq!(studio.host.content(), b"from the third");
}

#[test]
fn the_same_bytes_arrive_in_their_order_and_in_both_directions() {
    let (mut studio, mut sender) = connected();
    let long: Vec<u8> = (0..=u8::MAX).cycle().take(LONGEST_CONTENT).collect();

    assert_eq!(sender.send(&long)["ok"], "true");
    assert_eq!(sender.send(b"second")["ok"], "true");
    assert!(studio.host.content() == long);
    assert_eq!(studio.host.content(), b"second");

    assert_eq!(studio.host.send(b"back")["ok"], "true");
    assert_eq!(sender.content(), b"back");
}

#[test]
fn what_cannot_be_sent_is_refused_and_crosses_nothing() {
    let (studio, mut sender) = connected();
    let mut alone = HostHere::that_asks(&[]);

    assert_eq!(alone.send(b"x")["error"], "\"not-connected\"");
    assert_eq!(
        sender.ask(r#"{"type":"share-send","data":"***"}"#)["error"],
        "\"bad-request\""
    );
    assert_eq!(
        sender.send(&vec![7; LONGEST_CONTENT + 1]),
        fields_in(
            r#"{"ok":false,"error":"io","message":"프레임이 너무 커요: 716801바이트 (최대 716800)"}"#
        )
    );

    assert_eq!(sender.send(b"whole")["ok"], "true");
    assert_eq!(studio.host.content(), b"whole");
}

#[test]
fn each_side_is_told_that_the_sending_one_ended_the_connection() {
    let (studio, mut sender) = connected();

    sender.ends_its_connection_for(DISCONNECT);

    studio.host.closed_by_a_side();
    assert_eq!(sender.send(b"x")["error"], "\"not-connected\"");
    assert_eq!(sender.connect(studio.port)["ok"], "true");
    studio.host.peer();
}

#[test]
fn each_side_is_told_that_the_receiving_one_ended_the_connection() {
    let (mut studio, sender) = connected();

    studio.host.ends_its_connection_for(DISCONNECT);

    sender.closed_by_a_side();
    assert_eq!(studio.host.send(b"x")["error"], "\"not-connected\"");
    studio.takes_the_next_connection();
}

#[test]
fn a_frame_that_is_too_long_ends_the_connection() {
    let studio = studio();
    let mut program = studio.is_reached_by_a_program();
    program.write_all(&716_801_u32.to_be_bytes()).unwrap();

    studio.host.closed_by_a_break();

    assert_eq!(program.read(&mut [0; 1]).unwrap_or_default(), 0);
    studio.takes_the_next_connection();
}

#[test]
fn a_connection_that_breaks_is_told_with_the_cause() {
    let studio = studio();
    let mut cut = studio.is_reached_by_a_program();
    cut.write_all(&[0, 0, 0, 10, 1, 2, 3]).unwrap();
    drop(cut);
    studio.host.closed_by_a_break();

    let reset = studio.is_reached_by_a_program();
    SockRef::from(&reset)
        .set_linger(Some(Duration::ZERO))
        .unwrap();
    drop(reset);
    studio.host.closed_by_a_break();

    studio.takes_the_next_connection();
}

#[test]
fn the_host_of_a_browser_that_ends_leaves_the_network() {
    let studio = studio();
    let (port, port_of_the_questions) = (studio.port, studio.host.port_of_the_questions);
    assert_eq!(studio.host.end(), []);
    assert_nobody_is_at(port);
    assert_nobody_answers_at(port_of_the_questions);

    let (studio, sender) = connected();
    let (port, port_of_the_questions) = (studio.port, studio.host.port_of_the_questions);
    assert_eq!(
        studio.host.end(),
        [fields_in(r#"{"event":"share-closed","ok":true}"#)]
    );
    sender.closed_by_a_side();
    assert_nobody_is_at(port);
    assert_nobody_answers_at(port_of_the_questions);

    let (studio, sender) = connected();
    assert_eq!(
        sender.end(),
        [fields_in(r#"{"event":"share-closed","ok":true}"#)]
    );
    studio.host.closed_by_a_side();
}

#[test]
fn a_host_that_is_told_to_stop_leaves_the_network() {
    let mut studio = studio();
    assert_eq!(studio.host.ask(CLOSE), fields_in(r#"{"ok":true}"#));
    assert_nobody_is_at(studio.port);
    assert_nobody_answers_at(studio.host.port_of_the_questions);

    let (mut studio, sender) = connected();
    studio.host.ends_its_connection_for(CLOSE);
    sender.closed_by_a_side();
    assert_nobody_is_at(studio.port);
    assert_nobody_answers_at(studio.host.port_of_the_questions);

    let (studio, mut sender) = connected();
    sender.ends_its_connection_for(CLOSE);
    studio.host.closed_by_a_side();
}

#[test]
fn a_host_that_did_nothing_has_nothing_to_end() {
    let mut host = HostHere::that_asks(&[at_this_device(free_port())]);
    for request in [CLOSE, DISCONNECT, CLOSE] {
        assert_eq!(host.ask(request), fields_in(r#"{"ok":true}"#));
    }
}
