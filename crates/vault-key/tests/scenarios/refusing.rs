#![cfg(test)]

use crate::support::{
    answer_on, key_entry, request, send, service, service_that_may_drop,
    service_whose_first_connection_gets_no_answer, Recorded, Reply, Service, World,
};
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::net::{Shutdown, TcpStream};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client;
use vault_key::sender::Sender;

const TIME_FOR_THE_PROCESS_TO_LOOK: Duration = Duration::from_millis(200);

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn world_of(service: &Service, name_and_scheme: (&str, &str), path: &str) -> World {
    let (name, scheme) = name_and_scheme;
    let world = World::with_keys(&[key_entry(name, &service.address(path), scheme)]);
    world.start_agent_for(service);
    world
}

pub fn authorization_of_the_command(token: &str) -> String {
    format!(
        "AWS4-HMAC-SHA256 Credential={token}/20260101/auto/s3/aws4_request, SignedHeaders=host, Signature=00"
    )
}

#[test]
fn a_request_with_another_value_in_the_place_of_the_token_or_with_none_gets_403() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let another = format!("{}0", run.token);
    let without_the_token: [Vec<(&str, &str)>; 4] = [
        vec![("host", &run.address)],
        vec![("host", &run.address), ("x-api-key", &another)],
        vec![("host", &run.address), ("apikey", &run.token)],
        vec![
            ("host", &run.address),
            ("x-api-key", &run.token),
            ("x-api-key", &run.token),
        ],
    ];

    for headers in without_the_token {
        let got = send(&run.address, &request("GET", "/v1/models", &headers)).unwrap();

        assert_eq!(got.status, 403, "{headers:?}");
        assert!(got.text().contains("이 실행의 요청이 아닙니다"));
    }
    assert!(service.received_nothing());
}

#[test]
fn each_scheme_has_the_place_of_its_token() {
    let places = [
        ("apikey-and-bearer", "x-api-key"),
        ("sigv4", "x-api-key"),
        ("x-api-key", "authorization"),
    ];
    for (scheme, another_place) in places {
        let service = service(ok);
        let world = world_of(&service, ("a-key", scheme), "/v1/");
        let run = world.grant("a-key");

        let got = send(
            &run.address,
            &request(
                "GET",
                "/v1/models",
                &[("host", &run.address), (another_place, &run.token)],
            ),
        )
        .unwrap();

        assert_eq!(got.status, 403, "{scheme}");
        assert!(service.received_nothing());
    }
}

#[test]
fn a_signing_request_holds_its_token_as_the_whole_access_key_id_of_its_credential() {
    let service = service(ok);
    let world = world_of(&service, ("records", "sigv4"), "/records/");
    let run = world.grant("records");
    let of_another_form = [
        authorization_of_the_command(&format!("{}0", run.token)),
        format!("Bearer {}", run.token),
        format!("AWS4-HMAC-SHA256 Credential={}", run.token),
    ];

    for authorization in of_another_form {
        let got = send(
            &run.address,
            &request(
                "GET",
                "/records/abc",
                &[("host", &run.address), ("authorization", &authorization)],
            ),
        )
        .unwrap();

        assert_eq!(got.status, 403, "{authorization}");
    }
    assert!(service.received_nothing());
}

#[test]
fn a_request_with_another_host_or_with_none_gets_403() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let without_the_host: [Vec<(&str, &str)>; 3] = [
        vec![("host", "example.com"), ("x-api-key", &run.token)],
        vec![("x-api-key", &run.token)],
        vec![
            ("host", &run.address),
            ("host", "example.com"),
            ("x-api-key", &run.token),
        ],
    ];

    for headers in without_the_host {
        let got = send(&run.address, &request("GET", "/v1/models", &headers)).unwrap();

        assert_eq!(got.status, 403, "{headers:?}");
    }
    assert!(service.received_nothing());
}

#[test]
fn a_path_outside_the_address_of_the_key_or_one_that_climbs_out_of_it_gets_403() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let outside = [
        "/api/hello",
        "/v1",
        "/v10/models",
        "/v1/../api/hello",
        "/v1/%2e%2e/api/hello",
        "/v1/%2E%2E/api/hello",
        "/v1/./models",
        "/v1/%2e/models",
        "/v1/a%2f..%2fb",
        "/v1/a%5c..%5cb",
        "/v1/..",
    ];

    for path in outside {
        let got = send(
            &run.address,
            &request(
                "GET",
                path,
                &[("host", &run.address), ("x-api-key", &run.token)],
            ),
        )
        .unwrap();

        assert_eq!(got.status, 403, "{path}");
    }
    assert!(service.received_nothing());
}

#[test]
fn a_key_whose_address_ends_without_a_slash_serves_that_path_and_the_paths_under_it() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1");
    let run = world.grant("measuring-1");
    let statuses: Vec<u16> = ["/v1", "/v1/models", "/v1?a=..", "/v10"]
        .iter()
        .map(|path| {
            send(
                &run.address,
                &request(
                    "GET",
                    path,
                    &[("host", &run.address), ("x-api-key", &run.token)],
                ),
            )
            .unwrap()
            .status
        })
        .collect();

    assert_eq!(statuses, [200, 200, 200, 403]);
}

#[test]
fn a_key_whose_address_has_no_path_sends_a_request_on_with_the_path_of_the_command() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "");
    let run = world.grant("measuring-1");

    for path in ["/v1/messages", "/api/hello"] {
        let got = send(
            &run.address,
            &request(
                "GET",
                path,
                &[("host", &run.address), ("x-api-key", &run.token)],
            ),
        )
        .unwrap();

        assert_eq!(got.status, 200, "{path}");
        assert_eq!(service.received().target, path);
    }
}

#[test]
fn a_token_of_a_bearer_key_in_another_place_gets_403() {
    let service = service(ok);
    let world = world_of(&service, ("subscription-1", "bearer"), "/");
    let run = world.grant("subscription-1");
    let basic = format!("Basic {}", run.token);
    let in_another_place: [Vec<(&str, &str)>; 2] = [
        vec![("host", &run.address), ("x-api-key", &run.token)],
        vec![("host", &run.address), ("authorization", &basic)],
    ];

    for headers in in_another_place {
        let got = send(&run.address, &request("GET", "/v1/models", &headers)).unwrap();

        assert_eq!(got.status, 403, "{headers:?}");
    }
    assert!(service.received_nothing());
}

fn first_line_of_the_answer_to(address: &str, request: &[u8]) -> String {
    let mut connection = TcpStream::connect(address).unwrap();
    connection.write_all(request).unwrap();
    let mut line = String::new();
    BufReader::new(connection).read_line(&mut line).unwrap();
    line.trim_end().to_owned()
}

#[test]
fn the_first_line_of_each_answer_that_the_address_makes_itself_names_vault() {
    let dropping = service_that_may_drop(|_request| None);
    let world = World::with_keys(&[
        key_entry("measuring-1", &dropping.address("/v1/"), "x-api-key"),
        key_entry("records", &dropping.address("/records/"), "sigv4"),
    ]);
    world.start_agent_for(&dropping);
    let run = world.grant("measuring-1");
    let signing = world.grant("records");
    let another = format!("{}0", run.token);
    let over_64_mib = (64 * 1024 * 1024 + 1).to_string();
    let asked = |method, target, headers: &[(&str, &str)]| {
        let of_the_run = [&[("host", run.address.as_str())], headers].concat();
        first_line_of_the_answer_to(&run.address, &request(method, target, &of_the_run))
    };

    let first_lines = [
        asked("GET", "/v1/models", &[("x-api-key", &another)]),
        asked(
            "GET",
            "https://example.com/v1/models",
            &[("x-api-key", &run.token)],
        ),
        asked(
            "POST",
            "/v1/messages",
            &[("x-api-key", &run.token), ("transfer-encoding", "chunked")],
        ),
        asked("GET", "/v1/models", &[("x-api-key", &run.token)]),
        first_line_of_the_answer_to(
            &signing.address,
            &request(
                "PUT",
                "/records/abc",
                &[
                    ("host", &signing.address),
                    (
                        "authorization",
                        &authorization_of_the_command(&signing.token),
                    ),
                    ("content-length", &over_64_mib),
                ],
            ),
        ),
    ];

    assert_eq!(
        first_lines,
        [
            "HTTP/1.1 403 vault",
            "HTTP/1.1 400 vault",
            "HTTP/1.1 411 vault",
            "HTTP/1.1 502 vault",
            "HTTP/1.1 413 vault",
        ]
    );
}

#[test]
fn a_full_address_as_the_target_and_the_method_connect_get_400() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let for_a_proxy = [
        ("GET", "https://example.com/v1/messages"),
        ("CONNECT", "example.com:443"),
        ("connect", "/v1/models"),
    ];

    for (method, target) in for_a_proxy {
        let got = send(
            &run.address,
            &request(
                method,
                target,
                &[("host", &run.address), ("x-api-key", &run.token)],
            ),
        )
        .unwrap();

        assert_eq!(got.status, 400, "{method} {target}");
        assert!(got.text().contains("vault 는 프록시가 아닙니다."));
    }
    assert!(service.received_nothing());
}

#[test]
fn a_chunked_upload_of_a_signing_key_gets_400() {
    let service = service(ok);
    let world = world_of(&service, ("records", "sigv4"), "/records/");
    let run = world.grant("records");

    let got = send(
        &run.address,
        &request(
            "PUT",
            "/records/abc",
            &[
                ("host", &run.address),
                ("authorization", &authorization_of_the_command(&run.token)),
                ("content-encoding", "AWS-Chunked,gzip"),
            ],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 400);
    assert!(got.text().contains("aws-chunked"));
    assert!(service.received_nothing());
}

struct AfterABody {
    status: Option<u16>,
    the_service_received_nothing: bool,
}

fn what_follows_a_body_of(length: u64, name_and_scheme: (&str, &str)) -> AfterABody {
    let service = service(ok);
    let world = world_of(&service, name_and_scheme, "/records/");
    let run = world.grant(name_and_scheme.0);
    let authorization = authorization_of_the_command(&run.token);
    let token_header = match name_and_scheme.1 {
        "sigv4" => ("authorization", authorization.as_str()),
        _ => ("x-api-key", run.token.as_str()),
    };
    let head = request(
        "PUT",
        "/records/abc",
        &[
            ("host", &run.address),
            token_header,
            ("content-length", &length.to_string()),
        ],
    );
    let mut connection = TcpStream::connect(&run.address).unwrap();
    connection.write_all(&head).unwrap();
    connection.shutdown(Shutdown::Write).unwrap();
    let status = answer_on(connection).map(|got| got.status);
    AfterABody {
        status,
        the_service_received_nothing: service.received_nothing(),
    }
}

#[test]
fn a_body_of_a_signing_key_over_64_mib_gets_413_and_one_of_64_mib_does_not() {
    let most = 64 * 1024 * 1024;

    let over = what_follows_a_body_of(most + 1, ("records", "sigv4"));

    assert_eq!(over.status, Some(413));
    assert!(over.the_service_received_nothing);
    assert_eq!(
        what_follows_a_body_of(most, ("records", "sigv4")).status,
        None
    );
    assert_eq!(
        what_follows_a_body_of(most + 1, ("measuring-1", "x-api-key")).status,
        None
    );
}

#[test]
fn a_body_without_a_length_or_with_two_gets_411() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let without_one_length = [
        vec![("transfer-encoding", "chunked")],
        vec![("content-length", "many")],
        vec![("content-length", "0"), ("content-length", "4")],
    ];

    for headers_of_the_length in without_one_length {
        let mut headers = vec![("host", run.address.as_str()), ("x-api-key", &run.token)];
        headers.extend(headers_of_the_length.iter().copied());

        let got = send(&run.address, &request("POST", "/v1/messages", &headers)).unwrap();

        assert_eq!(got.status, 411, "{headers_of_the_length:?}");
    }
    assert!(service.received_nothing());
}

#[test]
fn a_connection_that_was_opened_before_a_lock_is_cut_and_the_process_ends() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )]);
    let agent = world.start_agent_for(&service);
    let run = world.grant("measuring-1");
    let mut opened_before_the_lock = TcpStream::connect(&run.address).unwrap();
    thread::sleep(TIME_FOR_THE_PROCESS_TO_LOOK);

    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();
    let written = opened_before_the_lock.write_all(&request(
        "GET",
        "/v1/models",
        &[("host", &run.address), ("x-api-key", &run.token)],
    ));
    let answer = written
        .ok()
        .and_then(|()| answer_on(opened_before_the_lock));

    assert!(answer.is_none());
    assert!(service.received_nothing());
}

#[test]
fn a_request_that_its_service_has_not_answered_is_ended_by_a_lock_and_the_process_ends() {
    let service = service(ok);
    let silent = service_whose_first_connection_gets_no_answer(&service);
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        &silent.address("/v1/"),
        "x-api-key",
    )]);
    let agent = world.start_agent_for(&service);
    let run = world.grant("measuring-1");
    let request = request(
        "GET",
        "/v1/models",
        &[("host", &run.address), ("x-api-key", &run.token)],
    );
    let address = run.address.clone();
    let (answered, answer) = mpsc::channel();
    thread::spawn(move || answered.send(send(&address, &request)).unwrap());
    silent.until_it_holds_a_connection();
    thread::sleep(TIME_FOR_THE_PROCESS_TO_LOOK);

    client::lock(&world.places().socket).unwrap();
    let locked_at = Instant::now();
    while !agent.is_finished() && locked_at.elapsed() < Duration::from_secs(5) {
        thread::sleep(Duration::from_millis(10));
    }
    let process_has_ended = agent.is_finished();
    let answer = answer.recv_timeout(Duration::from_secs(5));

    assert!(process_has_ended);
    assert!(answer.unwrap().is_none());
}

#[test]
fn a_program_that_sends_its_ask_a_part_at_a_time_holds_a_lock_off_for_5_seconds_at_most() {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    world.start_agent(Sender::with_roots(Vec::new()).unwrap());
    let mut slow = world.connect();
    let socket = world.places().socket;
    let started = Instant::now();

    thread::spawn(move || {
        for part in ["{", "\"", "a", "s", "k"] {
            if slow.get_mut().write_all(part.as_bytes()).is_err() {
                break;
            }
            thread::sleep(Duration::from_secs(2));
        }
    });
    thread::sleep(TIME_FOR_THE_PROCESS_TO_LOOK);
    client::lock(&socket).unwrap();
    let waited = started.elapsed();

    assert!(waited >= Duration::from_secs(4), "{waited:?}");
    assert!(waited < Duration::from_secs(7), "{waited:?}");
}

#[test]
fn what_is_no_request_of_http_gets_400() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(&run.address, b"not a request\r\n\r\n").unwrap();

    assert_eq!(got.status, 400);
    assert!(service.received_nothing());
}

#[test]
fn a_head_over_64_kib_is_not_sent_on_and_the_record_of_the_process_says_why() {
    let service = service(ok);
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )]);
    let agent = world.start_agent_for(&service);
    let run = world.grant("measuring-1");
    let long = "a".repeat(64 * 1024);

    let answer_or_a_cut_connection = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[
                ("host", &run.address),
                ("x-api-key", &run.token),
                ("x-long", &long),
            ],
        ),
    );
    client::lock(&world.places().socket).unwrap();
    agent.join().unwrap();

    assert!(answer_or_a_cut_connection.is_none_or(|got| got.status == 400));
    assert!(service.received_nothing());
    assert!(fs::read_to_string(world.folder.join("log"))
        .unwrap()
        .contains("HTTP 머리말이 끝나기 전에 끊겼습니다"));
}
