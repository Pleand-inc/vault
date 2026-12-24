#![cfg(test)]

use super::support::{
    at_this_device, connected, fields_in, free_port, listen_as, receiving, studio, Fields,
    HostHere, ReceivingHost, A_MOMENT,
};
use std::net::{SocketAddr, SocketAddrV4, UdpSocket};
use std::thread;
use std::time::{Duration, Instant};

const QUESTION: &str = r#"{"magic":"vault-share/1","type":"query","nonce":"00ff"}"#;
const DISCOVER: &str = r#"{"type":"share-discover","waitMs":600}"#;
const CLOSE: &str = r#"{"type":"share-close"}"#;

fn socket_of_a_device() -> UdpSocket {
    let socket = UdpSocket::bind(at_this_device(0)).unwrap();
    socket.set_read_timeout(Some(A_MOMENT)).unwrap();
    socket
}

fn place_of(socket: &UdpSocket) -> SocketAddrV4 {
    at_this_device(socket.local_addr().unwrap().port())
}

fn packet_at(socket: &UdpSocket) -> Option<(String, SocketAddr)> {
    let mut bytes = [0; 2048];
    let (length, sender) = socket.recv_from(&mut bytes).ok()?;
    Some((String::from_utf8(bytes[..length].to_vec()).unwrap(), sender))
}

fn answer_at(place: SocketAddrV4, packet: &str) -> Option<String> {
    let socket = socket_of_a_device();
    socket.send_to(packet.as_bytes(), place).unwrap();
    packet_at(&socket).map(|(answer, _)| answer)
}

fn answer_of_studio(studio: &ReceivingHost) -> String {
    format!(
        r#"{{"magic":"vault-share/1","type":"here","nonce":"00ff","name":"studio","id":"id-a","port":{}}}"#,
        studio.port
    )
}

fn peer_text(host: &ReceivingHost, name: &str, id: &str) -> String {
    format!(
        r#"{{"name":"{name}",{id}"addr":"127.0.0.1","port":{}}}"#,
        host.port
    )
}

fn peers_in(answer: &Fields) -> &str {
    assert_eq!(answer["ok"], "true", "{answer:?}");
    &answer["peers"]
}

#[test]
fn a_host_receives_under_the_name_of_the_request_or_that_of_the_device() {
    for (request, name) in [
        (listen_as("studio", "id-a"), Some("\"studio\"")),
        (r#"{"type":"share-listen"}"#.to_owned(), None),
    ] {
        let mut host = HostHere::that_receives_at(free_port());
        let answer = host.ask(&request);

        assert_eq!(answer["ok"], "true", "{answer:?}");
        assert!(answer["port"].parse::<u16>().unwrap() > 0);
        assert!(name.is_none_or(|name| answer["name"] == name));
        assert!(!answer["name"].contains('.') && answer["name"].len() > 2);
        let addresses = answer.get("addrs").map_or("[]", String::as_str);
        assert!(!addresses.contains("\"127."), "{addresses}");
    }
}

#[test]
fn each_question_is_answered_until_the_host_stops() {
    let mut studio = studio();
    let answer = Some(answer_of_studio(&studio));
    let place = studio.place();
    assert_eq!(answer_at(place, QUESTION), answer);

    let stream = studio.is_reached_by_a_program();
    assert_eq!(answer_at(place, QUESTION), answer);
    drop(stream);
    studio.host.closed_by_a_side();
    assert_eq!(answer_at(place, QUESTION), answer);

    assert_eq!(studio.host.ask(CLOSE)["ok"], "true");
    assert_eq!(answer_at(place, QUESTION), None);
}

#[test]
fn a_host_that_receives_refuses_to_receive_twice_and_goes_on() {
    let mut studio = studio();

    let answer = studio.host.ask(&listen_as("again", ""));

    assert_eq!(answer["error"], "\"busy\"");
    assert_eq!(
        answer_at(studio.place(), QUESTION),
        Some(answer_of_studio(&studio))
    );
    studio.takes_the_next_connection();
}

#[test]
fn a_host_that_holds_a_connection_refuses_to_receive_and_keeps_it() {
    let (studio, mut sender) = connected();

    assert_eq!(sender.ask(&listen_as("again", ""))["error"], "\"busy\"");

    assert_eq!(sender.send(b"after")["ok"], "true");
    assert_eq!(studio.host.content(), b"after");
}

#[test]
fn a_second_host_of_a_device_receives_as_soon_as_the_first_one_stopped() {
    let mut studio = studio();
    let mut second = HostHere::that_receives_at(studio.host.port_of_the_questions);

    let refused = second.ask(&listen_as("second", ""));
    assert_eq!(refused["error"], "\"listen\"");
    assert!(refused["message"].contains(&format!(
        "발견 포트 {} 를 열 수 없어요 (다른 창이 이미 받기 중?): ",
        studio.host.port_of_the_questions
    )));

    assert_eq!(studio.host.ask(CLOSE)["ok"], "true");
    assert_eq!(second.ask(&listen_as("second", ""))["ok"], "true");
}

#[test]
fn each_device_that_receives_is_found_once_in_the_order_of_the_names() {
    let studio = studio();
    let attic = receiving("attic", "");
    let mut sender = HostHere::that_asks(&[studio.place(), attic.place(), studio.place()]);

    let answer = sender.ask(DISCOVER);

    assert_eq!(
        peers_in(&answer),
        format!(
            "[{},{}]",
            peer_text(&attic, "attic", ""),
            peer_text(&studio, "studio", r#""id":"id-a","#)
        )
    );
    for device in [studio, attic] {
        assert_eq!(sender.connect(device.port)["ok"], "true");
        device.host.peer();
        sender.ends_its_connection_for(r#"{"type":"share-disconnect"}"#);
    }
}

#[test]
fn the_same_question_goes_once_to_each_place() {
    let devices = [socket_of_a_device(), socket_of_a_device()];
    let mut sender = HostHere::that_asks(&devices.each_ref().map(place_of));

    sender.ask(r#"{"type":"share-discover","waitMs":1}"#);

    let questions = devices
        .each_ref()
        .map(|device| packet_at(device).unwrap().0);
    let fields = fields_in(&questions[0]);
    assert_eq!(questions[0], questions[1]);
    assert_eq!(
        questions[0],
        format!(
            r#"{{"magic":"vault-share/1","type":"query","nonce":{}}}"#,
            fields["nonce"]
        )
    );
    assert_eq!(fields["nonce"].len(), 18);
    for device in &devices {
        assert_eq!(packet_at(device), None);
    }
}

#[test]
fn a_place_that_takes_no_question_does_not_end_the_search() {
    let studio = studio();
    let refuses_to_send = at_this_device(0);
    let nobody_receives = at_this_device(free_port());
    let mut sender = HostHere::that_asks(&[refuses_to_send, nobody_receives, studio.place()]);

    let answer = sender.ask(DISCOVER);

    assert_eq!(
        peers_in(&answer),
        format!("[{}]", peer_text(&studio, "studio", r#""id":"id-a","#))
    );
}

#[test]
fn where_nobody_receives_the_list_is_empty_after_the_time() {
    let mut sender = HostHere::that_asks(&[at_this_device(free_port())]);
    let start = Instant::now();

    let answer = sender.ask(r#"{"type":"share-discover","waitMs":300}"#);

    assert_eq!(answer, fields_in(r#"{"ok":true,"peers":[]}"#));
    let waited = start.elapsed();
    assert!(waited >= Duration::from_millis(290), "{waited:?}");
    assert!(waited < Duration::from_millis(1400), "{waited:?}");
}

#[test]
fn a_time_that_counts_for_none_is_the_usual_one() {
    let searches = [
        "",
        r#","waitMs":0"#,
        r#","waitMs":-1"#,
        r#","waitMs":20000"#,
    ]
    .map(|wait| {
        thread::spawn(move || {
            let mut sender = HostHere::that_asks(&[]);
            let start = Instant::now();
            sender.ask(&format!(r#"{{"type":"share-discover"{wait}}}"#));
            start.elapsed()
        })
    });
    for search in searches {
        let waited = search.join().unwrap();
        assert!(waited >= Duration::from_millis(1490), "{waited:?}");
        assert!(waited < Duration::from_secs(5), "{waited:?}");
    }
}

#[test]
fn the_search_for_one_device_ends_when_it_answers() {
    let studio = studio();
    let attic = receiving("attic", "id-b");
    let mut sender = HostHere::that_asks(&[attic.place(), studio.place()]);
    let start = Instant::now();

    let answer = sender.ask(r#"{"type":"share-discover","waitMs":10000,"deviceId":"id-a"}"#);

    assert_eq!(
        peers_in(&answer),
        format!("[{}]", peer_text(&studio, "studio", r#""id":"id-a","#))
    );
    assert!(start.elapsed() < Duration::from_secs(2));
}

#[test]
fn a_device_that_does_not_answer_leaves_the_others_in_the_list() {
    let attic = receiving("attic", "id-b");
    let mut sender = HostHere::that_asks(&[attic.place()]);
    let start = Instant::now();

    let answer = sender.ask(r#"{"type":"share-discover","waitMs":300,"deviceId":"id-a"}"#);

    assert_eq!(
        peers_in(&answer),
        format!("[{}]", peer_text(&attic, "attic", r#""id":"id-b","#))
    );
    assert!(start.elapsed() >= Duration::from_millis(290));
}

#[test]
fn a_host_that_receives_answers_no_packet_but_a_question() {
    let studio = studio();
    let socket = socket_of_a_device();
    for packet in [
        "no JSON",
        "null",
        r#"{"magic":"another/1","type":"query","nonce":"00ff"}"#,
        r#"{"magic":"vault-share/1","type":"here","nonce":"00ff","name":"x","port":1}"#,
        r#"{"magic":"vault-share/1","type":"here","nonce":"00ff","name":"x"}"#,
        r#"{"magic":"vault-share/1","type":"later","nonce":"00ff"}"#,
    ] {
        socket.send_to(packet.as_bytes(), studio.place()).unwrap();
    }

    socket.send_to(QUESTION.as_bytes(), studio.place()).unwrap();

    assert_eq!(
        packet_at(&socket).map(|(answer, _)| answer),
        Some(answer_of_studio(&studio))
    );
    assert_eq!(packet_at(&socket), None);
}

#[test]
fn a_host_that_looks_takes_no_packet_but_an_answer_to_its_question() {
    let studio = studio();
    let device = socket_of_a_device();
    device
        .set_read_timeout(Some(Duration::from_secs(20)))
        .unwrap();
    let mut sender = HostHere::that_asks(&[place_of(&device), studio.place()]);
    let answering = thread::spawn(move || {
        let (question, asks) = packet_at(&device).unwrap();
        let nonce = fields_in(&question)["nonce"].clone();
        for packet in [
            "no JSON".to_owned(),
            format!(r#"{{"magic":"another/1","type":"here","nonce":{nonce},"name":"a","port":1}}"#),
            r#"{"magic":"vault-share/1","type":"here","nonce":"00ff","name":"b","port":1}"#
                .to_owned(),
            format!(r#"{{"magic":"vault-share/1","type":"here","nonce":{nonce},"name":"c"}}"#),
            format!(
                r#"{{"magic":"vault-share/1","type":"here","nonce":{nonce},"name":"d","port":0}}"#
            ),
            format!(
                r#"{{"magic":"vault-share/1","type":"query","nonce":{nonce},"name":"e","port":1}}"#
            ),
        ] {
            device.send_to(packet.as_bytes(), asks).unwrap();
        }
    });

    let answer = sender.ask(DISCOVER);

    answering.join().unwrap();
    assert_eq!(
        peers_in(&answer),
        format!("[{}]", peer_text(&studio, "studio", r#""id":"id-a","#))
    );
}
