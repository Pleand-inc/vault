#![cfg(test)]

use crate::checking_for_updates::error_of;
use crate::computer::{Computer, LATEST_JSON};
use crate::servers::{port_at_which_nothing_listens, Answer, Proxy, Request, Server};
use crate::support::said_by;

const CHECK: &[&str] = &["update", "--check"];
const TOKEN: &str = "name:secret-of-the-token";

fn token_in(request: &Request) -> Option<String> {
    let identifier = request.header("cf-access-client-id");
    let secret = request.header("cf-access-client-secret");
    assert_eq!(identifier.is_some(), secret.is_some());
    assert_eq!(request.header("authorization"), None);
    identifier
        .zip(secret)
        .map(|(identifier, secret)| format!("{identifier}:{secret}"))
}

fn tokens_that(server: &Server) -> Vec<Option<String>> {
    server.requests().iter().map(token_in).collect()
}

fn set_the_token(computer: &Computer, token: &str) {
    let configuration = std::fs::read_to_string(computer.world.configuration_file())
        .unwrap_or_else(|_missing| String::from("{\"vaultFile\":\"~/vault.json\"}"));
    let (settings, _end) = configuration.trim_end().rsplit_once('}').unwrap();
    computer
        .world
        .write_the_configuration(&format!("{settings},\"updateToken\":\"{token}\"}}"));
}

fn check_with(computer: &Computer, variables: &[(&str, &str)]) {
    let said = said_by(computer.command(CHECK).envs(variables.iter().copied()));
    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
}

fn server_with_a_release() -> (Server, Computer) {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    server.now_answers(computer.release("1.1.9").answers());
    (server, computer)
}

#[test]
fn the_source_of_a_person_is_asked_and_the_default_one_is_not() {
    let (of_the_build, mut computer) = server_with_a_release();
    let of_the_person = Server::that_answers(computer.release("1.1.10").answers());
    computer.trust(&of_the_person);
    computer.set_the_source(&of_the_person);

    let said = computer.said(CHECK);

    assert!(said.output.contains("최신 버전: 1.1.10 "), "{said:?}");
    assert_eq!(of_the_person.paths(), [LATEST_JSON]);
    assert_eq!(of_the_build.paths(), [""; 0]);

    assert_eq!(computer.said(&["update-source", "default"]).status, 0);
    check_with(&computer, &[]);
    assert_eq!(of_the_person.paths(), [""; 0]);
    assert_eq!(of_the_build.paths(), [LATEST_JSON]);
}

#[test]
fn the_token_of_the_build_goes_to_its_default_source_alone() {
    let (of_the_build, mut computer) = server_with_a_release();
    computer.build.access_token = Some(String::from("build:1"));
    for end in ["/", ""] {
        computer.build.default_source = Some(format!("https://{}{end}", of_the_build.host()));
        check_with(&computer, &[]);
        assert_eq!(tokens_that(&of_the_build), [Some("build:1".to_owned())]);
    }

    let of_the_person = Server::that_answers(computer.release("1.1.9").answers());
    computer.trust(&of_the_person);
    computer.set_the_source(&of_the_person);
    check_with(&computer, &[]);
    set_the_token(&computer, "person:2");
    check_with(&computer, &[]);
    assert_eq!(
        tokens_that(&of_the_person),
        [None, Some("person:2".to_owned())]
    );
}

#[test]
fn the_token_of_a_build_without_a_default_source_goes_nowhere() {
    let (server, mut computer) = server_with_a_release();
    computer.build.access_token = Some(String::from("build:1"));
    computer.build.default_source = None;
    computer.set_the_source(&server);

    check_with(&computer, &[]);

    assert_eq!(tokens_that(&server), [None]);
}

#[test]
fn a_request_carries_the_nearest_token_alone() {
    let (server, mut computer) = server_with_a_release();
    computer.build.access_token = Some(String::from("build:1"));

    check_with(&computer, &[]);
    set_the_token(&computer, "file:2");
    check_with(&computer, &[]);
    check_with(&computer, &[("VAULT_UPDATE_TOKEN", "environment:3")]);

    assert_eq!(
        tokens_that(&server),
        ["build:1", "file:2", "environment:3"].map(|token| Some(token.to_owned()))
    );
}

#[test]
fn a_token_of_another_form_is_not_sent_to_a_folder() {
    let (server, computer) = server_with_a_release();

    check_with(&computer, &[("VAULT_UPDATE_TOKEN", "name")]);

    let requests = server.requests();
    assert_eq!(requests.len(), 1);
    assert_eq!(token_in(&requests[0]), None);
    assert!(requests[0]
        .headers
        .values()
        .all(|value| !value.contains("name")));
}

#[test]
fn a_redirect_of_a_folder_is_not_followed() {
    let (server, computer) = server_with_a_release();
    let elsewhere = Server::that_answers(|_| Answer::with("{}"));
    let release = computer.release("1.1.9");
    set_the_token(&computer, TOKEN);

    let to = elsewhere.address() + "file";
    let away = to.clone();
    server.now_answers(move |_| Answer::that_sends_to(&away));
    let said = computer.said(CHECK);
    assert_eq!(
        error_of(&said),
        format!(
            "{}latest.json: HTTP 302 (다른 주소로 넘김: {to}) — 업데이트 출처는 넘기지 않고 파일을 바로 주는 주소여야 합니다",
            server.address()
        )
    );

    server.now_answers(release.answers_with(Answer::that_sends_to(&to)));
    let said = computer.said(&["update", "--yes"]);
    assert_eq!(said.status, 1);
    assert!(said.error.contains(&to), "{said:?}");
    assert_eq!(computer.downloads().len(), 0);
    assert_eq!(elsewhere.paths(), [""; 0]);
}

#[test]
fn a_folder_with_a_certificate_that_the_computer_does_not_trust_gets_no_request() {
    let server = Server::that_answers(|_| Answer::with("{}"));
    let another = Server::that_answers(|_| Answer::of(404));
    let mut computer = Computer::with_the_source(&another);
    computer.build.default_source = Some(server.address());
    set_the_token(&computer, TOKEN);

    let said = computer.said(CHECK);

    let start = format!("{} 에 연결하지 못했습니다: ", server.host());
    assert!(error_of(&said).starts_with(&start), "{said:?}");
    assert_eq!(server.paths(), [""; 0]);
}

#[test]
fn the_error_of_a_folder_says_what_a_person_can_do() {
    let server = Server::that_answers(|_| Answer::of(404));
    let mut computer = Computer::with_the_source(&server);
    let folder = server.address();
    let refused = format!("업데이트 저장소({folder})가 접근을 막았습니다. 인증 토큰이 없거나 틀렸거나 만료되었습니다. 설치 파일로 새 버전을 한 번 설치하거나, 관리자에게 받은 토큰을 넣으세요: vault update-source --token");
    for (answer, sentence) in [
        (Answer::of(401), refused.clone()),
        (Answer::of(403), refused.clone()),
        (
            Answer::that_sends_to("https://example.cloudflareaccess.com/cdn-cgi/access/login"),
            refused,
        ),
        (
            Answer::of(403).and("cf-mitigated", "challenge"),
            format!("업데이트 저장소({folder})의 Cloudflare 봇 확인에 막혔습니다. 잠시 뒤 다시 확인하세요. 계속되면 관리자에게 알려 주세요 (그 주소의 봇 차단 설정)"),
        ),
        (
            Answer::of(500),
            format!("{folder}latest.json: HTTP 500"),
        ),
    ] {
        server.now_answers(move |_| answer.clone());

        assert_eq!(error_of(&computer.said(CHECK)), sentence);
    }

    let host = format!("127.0.0.1:{}", port_at_which_nothing_listens());
    computer.build.default_source = Some(format!("https://{host}/"));
    let said = computer.said(CHECK);
    let start = format!("{host} 에 연결하지 못했습니다: ");
    assert!(error_of(&said).starts_with(&start), "{said:?}");
}

#[test]
fn a_request_goes_through_the_proxy_that_sees_no_token() {
    let (server, computer) = server_with_a_release();
    let proxy = Proxy::new();
    let address = proxy.address();
    set_the_token(&computer, TOKEN);

    for variable in ["HTTPS_PROXY", "https_proxy"] {
        check_with(&computer, &[(variable, &address)]);

        let seen = proxy.received();
        let connects = format!("CONNECT {} HTTP/1.1\r\n", server.host());
        assert!(seen.starts_with(&connects), "{seen}");
        assert!(!seen.contains("secret-of-the-token"), "{seen}");
        assert_eq!(tokens_that(&server), [Some(TOKEN.to_owned())]);
    }
}

#[test]
fn a_request_goes_without_a_proxy_that_is_not_for_it() {
    let (server, computer) = server_with_a_release();
    let proxy = Proxy::new();
    let address = proxy.address();
    for variables in [
        [("HTTPS_PROXY", address.as_str()), ("NO_PROXY", "127.0.0.1")],
        [("HTTPS_PROXY", &address), ("no_proxy", "127.0.0.1")],
        [("ALL_PROXY", &address), ("HTTP_PROXY", &address)],
    ] {
        check_with(&computer, &variables);

        assert_eq!(proxy.received(), "", "{variables:?}");
        assert_eq!(server.paths(), [LATEST_JSON], "{variables:?}");
    }
}
