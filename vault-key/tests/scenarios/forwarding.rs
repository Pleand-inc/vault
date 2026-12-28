#![cfg(test)]

use crate::support::{
    entries_of, key_entry, key_entry_with_the_value, names_of, request, request_with_a_body, send,
    sender_to, service, value_of, Recorded, Reply, Service, World,
};
use std::env;
use std::fs;
use std::process::Command;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client;
use vault_key::protocol::{Answer, Ask, Why};
use vault_key::sender::Sender;
use vault_key::sigv4::{sha256_in_hex, signed_headers, Signer, Unsigned};
use zeroize::Zeroizing;

const LONGER_THAN_THE_PROCESS_TAKES_TO_SEE_THE_END_OF_THE_WINDOW: Duration =
    Duration::from_millis(200);
const FILE_FOR_THE_CERTIFICATE_OF_THE_SERVICE: &str = "FILE_OF_A_TEST_FOR_THE_CERTIFICATE";

fn ok(_request: &Recorded) -> Reply {
    Reply::of(200, "the answer of the service")
}

fn world_of(service: &Service, name_and_scheme: (&str, &str), path: &str) -> World {
    let (name, scheme) = name_and_scheme;
    let world = World::with_keys(&[key_entry(name, &service.address(path), scheme)]);
    world.start_agent_for(service);
    world
}

#[test]
fn a_request_is_sent_on_with_its_method_its_path_its_query_its_header_and_its_body() {
    let service = service(|_| Reply {
        headers: vec![(String::from("request-id"), String::from("7"))],
        ..Reply::of(200, "the answer of the service")
    });
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request_with_a_body(
            "POST /v1/messages?beta=true",
            &[
                ("host", &run.address),
                ("x-api-key", &run.token),
                ("anthropic-version", "2023-06-01"),
            ],
            b"the body of the command",
        ),
    )
    .unwrap();

    let received = service.received();
    assert_eq!(received.method, "POST");
    assert_eq!(received.target, "/v1/messages?beta=true");
    assert_eq!(received.header("anthropic-version"), "2023-06-01");
    assert_eq!(received.header("host"), service.host());
    assert_eq!(received.body, b"the body of the command");
    assert_eq!(received.header("content-length"), "23");
    assert_eq!(got.status, 200);
    assert!(got
        .headers
        .contains(&(String::from("request-id"), String::from("7"))));
    assert_eq!(got.text(), "the answer of the service");
}

#[test]
fn each_header_that_holds_for_one_connection_alone_stays_behind() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let of_one_connection = [
        "connection",
        "expect",
        "keep-alive",
        "proxy-authenticate",
        "proxy-authorization",
        "proxy-connection",
        "te",
        "trailer",
        "upgrade",
    ];
    let mut headers = vec![("host", run.address.as_str()), ("x-api-key", &run.token)];
    headers.extend(
        of_one_connection
            .iter()
            .map(|name| (*name, "of-the-command")),
    );

    send(&run.address, &request("GET", "/v1/models", &headers)).unwrap();

    let received = service.received();
    assert!(!received.holds("of-the-command"), "{received:?}");
    assert_eq!(received.header("connection"), "close");
    assert_eq!(received.header("content-length"), "0");
}

#[test]
fn an_answer_without_a_body_is_given_back_with_its_headers() {
    let service = service(|_| Reply {
        headers: vec![(String::from("etag"), String::from("\"abc\""))],
        ..Reply::of(204, "")
    });
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "DELETE",
            "/v1/files/1",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 204);
    assert_eq!(got.header("etag"), "\"abc\"");
    assert_eq!(got.header("content-length"), "0");
    assert_eq!(got.header("connection"), "close");
    assert_eq!(got.body, b"");
}

#[test]
fn the_answer_to_head_is_given_back_without_waiting_for_a_body() {
    let time_the_service_keeps_the_connection = Duration::from_secs(3);
    let service = service(move |_| Reply {
        status: 200,
        headers: vec![(String::from("content-length"), String::from("5"))],
        parts: Vec::new(),
        pause: time_the_service_keeps_the_connection,
    });
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let asked_at = Instant::now();

    let got = send(
        &run.address,
        &request(
            "HEAD",
            "/v1/files/1",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert!(asked_at.elapsed() < time_the_service_keeps_the_connection);
    assert_eq!(got.status, 200);
    assert_eq!(got.header("content-length"), "5");
    assert_eq!(got.body, b"");
}

#[test]
fn an_answer_with_a_body_has_its_length_once() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.header("content-length"), got.body.len().to_string());
}

#[test]
fn a_head_of_32_kib_is_sent_on() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");
    let long = "a".repeat(32 * 1024);

    let got = send(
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
    )
    .unwrap();

    assert_eq!(got.status, 200);
    assert!(service
        .received()
        .headers
        .contains(&(String::from("x-long"), long)));
}

#[test]
fn the_first_part_of_an_answer_reaches_the_command_before_the_service_sent_the_last() {
    let service = service(|_| Reply {
        status: 200,
        headers: Vec::new(),
        parts: vec![b"one ".to_vec(), b"two ".to_vec(), b"three".to_vec()],
        pause: Duration::from_millis(300),
    });
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "POST",
            "/v1/messages",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    let last_part_sent_at = service
        .last_parts_sent_at
        .recv_timeout(Duration::from_secs(5))
        .unwrap();
    assert_eq!(got.text(), "one two three");
    assert!(got.first_part_at < last_part_sent_at);
}

#[test]
fn a_service_that_gives_no_answer_gives_502_and_leaves_the_keys_open() {
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        "https://localhost:1/v1/",
        "x-api-key",
    )]);
    world.start_agent(Sender::with_roots(Vec::new()).unwrap());
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();
    let second = world.grant("measuring-1");

    assert_eq!(got.status, 502);
    assert!(got.text().contains("서비스의 응답을 받지 못했습니다"));
    assert_ne!(second.address, run.address);
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_key_in_one_header_is_attached_in_x_api_key() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[
                ("host", &run.address),
                ("x-api-key", &run.token),
                ("authorization", "Bearer of-the-command"),
                ("x-copy", &format!("a copy of {}", run.token)),
            ],
        ),
    )
    .unwrap();

    let received = service.received();
    assert_eq!(received.header("x-api-key"), value_of("measuring-1"));
    assert_eq!(received.header("authorization"), "");
    assert!(!received.holds(&run.token), "{received:?}");
}

#[test]
fn a_key_in_two_headers_is_attached_in_apikey_and_after_bearer() {
    let service = service(ok);
    let world = world_of(&service, ("works", "apikey-and-bearer"), "/rest/v1/");
    let run = world.grant("works");

    send(
        &run.address,
        &request(
            "GET",
            "/rest/v1/works?select=*",
            &[
                ("host", &run.address),
                ("apikey", &run.token),
                ("authorization", &format!("Bearer {}", run.token)),
            ],
        ),
    )
    .unwrap();

    let received = service.received();
    assert_eq!(received.header("apikey"), value_of("works"));
    assert_eq!(
        received.header("authorization"),
        format!("Bearer {}", value_of("works"))
    );
    assert!(!received.holds(&run.token), "{received:?}");
}

#[test]
fn a_key_after_bearer_is_attached_in_authorization_with_the_other_headers_of_the_command() {
    let service = service(ok);
    let world = world_of(&service, ("subscription-1", "bearer"), "/");
    let run = world.grant("subscription-1");

    send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[
                ("host", &run.address),
                ("authorization", &format!("Bearer {}", run.token)),
                ("anthropic-beta", "oauth-2025-04-20"),
            ],
        ),
    )
    .unwrap();

    let received = service.received();
    assert_eq!(
        received.header("authorization"),
        format!("Bearer {}", value_of("subscription-1"))
    );
    assert_eq!(received.header("anthropic-beta"), "oauth-2025-04-20");
    assert!(!received.holds(&run.token), "{received:?}");
}

#[test]
fn the_token_of_a_bearer_key_in_a_second_header_is_not_sent_on() {
    let service = service(ok);
    let world = world_of(&service, ("subscription-1", "bearer"), "/");
    let run = world.grant("subscription-1");

    send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[
                ("host", &run.address),
                ("authorization", &format!("Bearer {}", run.token)),
                ("x-api-key", &run.token),
            ],
        ),
    )
    .unwrap();

    let received = service.received();
    assert_eq!(
        received.header("authorization"),
        format!("Bearer {}", value_of("subscription-1"))
    );
    assert_eq!(received.header("x-api-key"), "");
    assert!(!received.holds(&run.token), "{received:?}");
}

fn authorization_of_the_command(token: &str) -> String {
    format!(
        "AWS4-HMAC-SHA256 Credential={token}/20260101/auto/s3/aws4_request, SignedHeaders=host, Signature=00"
    )
}

#[test]
fn a_key_that_signs_gives_the_signature_of_its_value_over_the_body_and_the_headers_of_the_service()
{
    let service = service(ok);
    let world = world_of(&service, ("records", "sigv4"), "/records/");
    let run = world.grant("records");
    let body = br#"{"a":1}"#;

    send(
        &run.address,
        &request_with_a_body(
            "PUT /records/abc?x-id=PutObject",
            &[
                ("host", &run.address),
                ("authorization", &authorization_of_the_command(&run.token)),
                ("content-type", "application/json"),
                ("x-amz-meta-run", "3"),
                ("x-amz-date", "20260101T000000Z"),
                ("x-amz-content-sha256", "UNSIGNED-PAYLOAD"),
            ],
            body,
        ),
    )
    .unwrap();

    let received = service.received();
    let expected = signed_headers(
        &Unsigned {
            method: String::from("PUT"),
            host: service.host(),
            path: String::from("/records/abc"),
            query: String::from("x-id=PutObject"),
            headers: vec![
                (
                    String::from("content-type"),
                    String::from("application/json"),
                ),
                (String::from("x-amz-meta-run"), String::from("3")),
            ],
            body: body.to_vec(),
        },
        &Signer {
            access_key_id: String::from("access-key-id-of-records"),
            secret: Zeroizing::new(value_of("records")),
            region: String::from("auto"),
        },
        world.now(),
    )
    .unwrap();
    let authorization = received.header("authorization");
    assert!(expected.contains(&(String::from("authorization"), authorization.clone())));
    assert!(authorization.contains("Credential=access-key-id-of-records/"));
    assert!(authorization.contains("/auto/s3/aws4_request"));
    assert!(authorization.contains(
        "SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date;x-amz-meta-run,"
    ));
    assert_eq!(received.header("x-amz-content-sha256"), sha256_in_hex(body));
    assert_eq!(received.header("x-amz-meta-run"), "3");
    assert_eq!(received.body, body);
    assert!(!received.holds(&run.token), "{received:?}");
}

#[test]
fn a_request_after_the_window_ended_gets_403_and_asks_no_presence() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    world.set_minutes_after_the_start(481);
    thread::sleep(LONGER_THAN_THE_PROCESS_TAKES_TO_SEE_THE_END_OF_THE_WINDOW);
    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 403);
    assert!(got.text().contains("키가 닫혔습니다"));
    assert!(service.received_nothing());
    assert_eq!(world.prompts().len(), 1);
}

#[test]
fn a_request_in_the_last_minute_of_the_window_is_sent_on() {
    let service = service(ok);
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    world.set_minutes_after_the_start(479);
    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 200);
}

fn value_that_a_run_sends(world: &World, service: &Service) -> Result<String, Why> {
    let run = world.grant_of(&names_of(&["measuring-1"]))?;
    send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();
    Ok(service.received().header("x-api-key"))
}

#[test]
fn a_key_that_was_changed_or_taken_out_after_the_presence_keeps_its_value_until_a_new_presence() {
    let changed = "another-value-0123456789";
    for value_in_the_later_vault in [Some(changed), None] {
        let service = service(ok);
        let address = service.address("/v1/");
        let world = World::with_keys(&[key_entry("measuring-1", &address, "x-api-key")]);
        let agent = world.start_agent_for(&service);
        assert_eq!(
            world.ask(&Ask::Open {
                name: String::from("measuring-1")
            }),
            Answer::Opened
        );

        let later_entries: Vec<String> = value_in_the_later_vault
            .iter()
            .map(|value| key_entry_with_the_value("measuring-1", &address, ("x-api-key", value)))
            .collect();
        world.write_vault(&entries_of(&later_entries));
        let within_the_window = value_that_a_run_sends(&world, &service);
        client::lock(&world.places().socket).unwrap();
        world.start_agent_after(agent, sender_to(&service));
        let after_a_new_presence = value_that_a_run_sends(&world, &service);

        assert_eq!(within_the_window, Ok(value_of("measuring-1")));
        assert_eq!(
            after_a_new_presence,
            value_in_the_later_vault
                .map(str::to_owned)
                .ok_or_else(|| Why::NoKey {
                    name: String::from("measuring-1")
                })
        );
        assert_eq!(world.prompts().len(), 2);
    }
}

#[test]
fn an_answer_that_redirects_is_given_back_as_it_is() {
    let another_host = service(ok);
    let location = another_host.address("/v1/models");
    let location_of_the_reply = location.clone();
    let service = service(move |_| Reply {
        headers: vec![(String::from("location"), location_of_the_reply.clone())],
        ..Reply::of(307, "")
    });
    let world = world_of(&service, ("measuring-1", "x-api-key"), "/v1/");
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 307);
    assert!(got.headers.contains(&(String::from("location"), location)));
    assert!(another_host.received_nothing());
}

fn passes_in_a_process_with(test: &str, variables: &[(&str, &str)]) -> bool {
    let output = Command::new(env::current_exe().unwrap())
        .args([test, "--exact"])
        .envs(variables.iter().copied())
        .output()
        .unwrap();
    output.status.success() && String::from_utf8_lossy(&output.stdout).contains("1 passed")
}

#[test]
fn a_proxy_in_the_environment_receives_no_connection() {
    let proxy = service(ok);
    let address = format!("http://127.0.0.1:{}", proxy.port);

    let passed = passes_in_a_process_with(
        "forwarding::a_key_in_one_header_is_attached_in_x_api_key",
        &[
            ("HTTPS_PROXY", &address),
            ("https_proxy", &address),
            ("ALL_PROXY", &address),
            ("all_proxy", &address),
        ],
    );

    assert!(passed);
    assert!(proxy.received_nothing());
}

#[test]
fn a_service_outside_the_roots_of_the_web_receives_no_value() {
    let service = service(ok);
    if let Ok(file) = env::var(FILE_FOR_THE_CERTIFICATE_OF_THE_SERVICE) {
        fs::write(file, &service.pem).unwrap();
    }
    let world = World::with_keys(&[key_entry(
        "measuring-1",
        &service.address("/v1/"),
        "x-api-key",
    )]);
    world.start_agent(Sender::of_the_web().unwrap());
    let run = world.grant("measuring-1");

    let got = send(
        &run.address,
        &request(
            "GET",
            "/v1/models",
            &[("host", &run.address), ("x-api-key", &run.token)],
        ),
    )
    .unwrap();

    assert_eq!(got.status, 502);
    assert!(service.received_nothing());
}

#[test]
fn a_certificate_file_in_the_environment_makes_no_service_trusted() {
    let world = World::new();
    let file = world.folder.join("certificate.pem");
    let name_of_the_file = file.to_string_lossy();

    let passed = passes_in_a_process_with(
        "forwarding::a_service_outside_the_roots_of_the_web_receives_no_value",
        &[
            (FILE_FOR_THE_CERTIFICATE_OF_THE_SERVICE, &name_of_the_file),
            ("SSL_CERT_FILE", &name_of_the_file),
        ],
    );

    assert!(passed);
    assert!(fs::read_to_string(file)
        .unwrap()
        .contains("BEGIN CERTIFICATE"));
}
