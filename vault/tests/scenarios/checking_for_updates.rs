#![cfg(test)]

use crate::computer::{Computer, LATEST_JSON};
use crate::servers::{silent_listener, Answer, Server};
use crate::support::Said;
use std::time::{Duration, Instant};
use vault_update::keys::PrivateKey;

const CHECK: &[&str] = &["update", "check"];
const INSTALL: &[&str] = &["update", "install", "--yes"];
const BUILD_OF_A_DEVELOPER: &str = "개발 빌드(dev)라 자동 업데이트를 하지 않습니다.";
const NO_SOURCE: &str =
    "이 빌드에는 업데이트 출처가 없습니다. 출처를 정하려면: vault update source <출처>";

pub fn error_of(said: &Said) -> &str {
    assert_eq!((said.status, said.error.as_str()), (1, ""), "{said:?}");
    said.output
        .lines()
        .find_map(|line| line.strip_prefix("오류: "))
        .unwrap()
}

fn is_a_time(text: &str) -> bool {
    text.len() == "2026-12-24T03:04:05Z".len() && text.starts_with("20") && text.ends_with('Z')
}

#[test]
fn a_check_names_the_latest_version_and_whether_it_is_newer() {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    for (version, line) in [
        ("1.1.9", "최신 버전: 1.1.9 (업데이트 있음)"),
        ("1.1.7", "최신 버전: 1.1.7"),
        ("1.0.45", "최신 버전: 1.0.45"),
    ] {
        server.now_answers(computer.release(version).answers());

        let said = computer.said(CHECK);

        assert_eq!((said.status, said.error.as_str()), (0, ""));
        let lines: Vec<&str> = said.output.lines().collect();
        let source = format!("출처: {}", server.address());
        assert_eq!(lines[..3], ["현재 버전: 1.1.7", line, &source]);
        assert!(is_a_time(lines[3].strip_prefix("확인: ").unwrap()));
        assert_eq!(lines.len(), 4);
        assert_eq!(server.paths(), [LATEST_JSON]);
    }
}

fn without_the_time_of_the_check(said: &Said) -> Vec<&str> {
    said.output
        .lines()
        .filter(|line| !line.starts_with("확인: "))
        .collect()
}

#[test]
fn an_option_of_another_command_counts_for_nothing_at_an_update() {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    server.now_answers(computer.release("1.1.7").answers());
    let folder = computer.world.folder.join("hosts");
    let there = folder.to_str().unwrap();

    for (command, options, line) in [
        (CHECK, &["--yes", "--dir", there][..], "최신 버전: 1.1.7"),
        (INSTALL, &["--url", "x"], "이미 최신 버전입니다."),
    ] {
        let said = computer.said(&[command, options].concat());

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{command:?}");
        let lines = without_the_time_of_the_check(&said);
        assert!(lines.contains(&line), "{lines:?}");
        assert_eq!(
            lines,
            without_the_time_of_the_check(&computer.said(command))
        );
    }
    assert!(!folder.exists());
}

#[test]
fn a_source_that_does_not_answer_ends_the_check_within_ten_seconds() {
    let listener = silent_listener();
    let host = listener.local_addr().unwrap().to_string();
    let mut computer = Computer::with_a_build_without_a_source();
    computer.build.default_source = Some(format!("https://{host}/"));
    let start = Instant::now();

    let said = computer.said(CHECK);

    assert!(start.elapsed() < Duration::from_secs(10));
    assert_eq!(
        error_of(&said),
        format!("{host} 에서 응답이 없습니다 (시간 초과)")
    );
    assert!(said.output.contains("\n최신 버전: (모름)\n"));
}

#[test]
fn a_build_of_a_developer_asks_no_source() {
    let server = Server::that_answers(|_| Answer::of(404));
    let mut computer = Computer::with_the_source(&server);
    computer.build.version = String::from("dev");

    for line in [CHECK, &["update", "install"]] {
        let said = computer.said(line);

        assert!(error_of(&said).starts_with(BUILD_OF_A_DEVELOPER));
    }
    let mut host = computer.host();
    let status = host.ask_for_the_text(r#"{"type":"update-status","refresh":true}"#);
    assert!(status.starts_with(r#"{"ok":true,"update":{"#), "{status}");
    assert!(
        status.contains(&format!(r#""error":"{BUILD_OF_A_DEVELOPER}"#)),
        "{status}"
    );
    let started = host.ask_for_the_text(r#"{"type":"update-apply"}"#);
    assert!(
        started.starts_with(&format!(
            r#"{{"ok":false,"error":"update","message":"{BUILD_OF_A_DEVELOPER}"#
        )),
        "{started}"
    );
    assert_eq!(server.paths(), [""; 0]);
}

#[test]
fn a_build_without_a_source_looks_for_no_update_until_a_person_sets_one() {
    let mut computer = Computer::with_a_build_without_a_source();
    for line in [CHECK, &["update", "install"]] {
        assert_eq!(error_of(&computer.said(line)), NO_SOURCE);
    }
    let mut host = computer.host();
    assert_eq!(
        host.ask_for_the_text(r#"{"type":"update-status","refresh":true}"#),
        format!(
            r#"{{"ok":true,"update":{{"current":"1.1.7","latest":"","available":false,"checkedAt":"","source":"","error":"{NO_SOURCE}"}}}}"#
        )
    );
    assert_eq!(
        host.ask_for_the_text(r#"{"type":"update-apply"}"#),
        format!(r#"{{"ok":false,"error":"update","message":"{NO_SOURCE}"}}"#)
    );
    drop(host);

    let server = Server::that_answers(computer.release("1.1.9").answers());
    computer.trust(&server);
    computer.set_the_source(&server);

    assert_eq!(computer.said(CHECK).status, 0);
    assert_eq!(server.paths(), [LATEST_JSON]);
}

#[test]
fn a_value_of_a_build_that_is_no_source_is_told() {
    let mut computer = Computer::with_a_build_without_a_source();
    computer.build.default_source = Some(String::from("http://updates.example.com/"));

    let said = computer.said(CHECK);

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    assert_eq!(
        said.error,
        "vault: 업데이트 출처는 github:소유자/저장소 또는 https://…/ 꼴이어야 합니다: \"http://updates.example.com/\"\n"
    );
}

#[test]
fn nothing_is_downloaded_for_a_manifest_that_is_not_taken() {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    let release = computer.release("1.1.9");
    let of_another_key = release.manifest.signed(&PrivateKey::new().unwrap());
    let of_another_form = r#"{"version":"1.1.9","publishedAt":"2026-12-24T00:00:00Z","assets":{"darwin-arm64":{"name":"../vault","sha256":"","size":1}}}"#;
    let mut too_long = release.latest_json.clone();
    too_long.resize(65_537, b' ');
    for (latest_json, sentence) in [
        (
            of_another_key.unwrap().into_bytes(),
            "latest.json 의 서명이 이 빌드의 공개키와 맞지 않습니다",
        ),
        (computer.signed(of_another_form), "../vault"),
        (too_long, "latest.json 이 너무 큽니다"),
    ] {
        server.now_answers(move |_| Answer::with(latest_json.clone()));

        let said = computer.said(INSTALL);

        assert!(error_of(&said).contains(sentence), "{said:?}");
        assert_eq!(server.paths(), [LATEST_JSON]);
        assert_eq!(computer.downloads().len(), 0);
    }
}
