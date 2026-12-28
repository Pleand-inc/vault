#![cfg(test)]

use crate::checking_for_updates::error_of;
use crate::computer::{Computer, Release};
#[cfg(target_os = "macos")]
use crate::installation::{new_bundle, Installation};
use crate::servers::{Answer, Request, Server};
use crate::support::{said_by, Said};
use std::collections::BTreeMap;

const CHECK: &[&str] = &["update", "check"];
const INSTALL: &[&str] = &["update", "install", "--yes"];
const PATH_OF_THE_LATEST: &str = "/repos/example/vault/releases/latest";
const TOKEN: &str = "github-token-of-a-person";
const TOKEN_OF_A_FOLDER: &str = "name:secret";
const READINGS_BEFORE_THE_FILE_IS_ASKED_FOR: usize = 2;

fn computer_that_reads_from(api: &Server) -> Computer {
    let mut computer = Computer::with_a_build_without_a_source();
    computer.build.default_source = Some(String::from("github:example/vault"));
    computer.build.api_of_github = format!("https://localhost:{}", api.port);
    computer.trust(api);
    computer
}

struct OnGithub {
    tag: &'static str,
    files: Vec<(String, String, usize)>,
}

impl OnGithub {
    fn text(&self) -> String {
        let files: Vec<String> = self
            .files
            .iter()
            .map(|(name, url, size)| format!(r#"{{"name":"{name}","url":"{url}","size":{size}}}"#))
            .collect();
        format!(
            r#"{{"tag_name":"{}","assets":[{}]}}"#,
            self.tag,
            files.join(",")
        )
    }
}

fn published(api: &Server, tag: &'static str, release: &Release) -> BTreeMap<String, Answer> {
    let path = |name: &str| format!("/assets/{tag}/{name}");
    let of_a_file = |name: &str, bytes: &[u8]| {
        let url = format!("https://localhost:{}{}", api.port, path(name));
        (name.to_owned(), url, bytes.len())
    };
    let name = release.asset().name.as_str();
    let on_github = OnGithub {
        tag,
        files: vec![
            of_a_file("latest.json", &release.latest_json),
            of_a_file(name, &release.file),
        ],
    };
    BTreeMap::from([
        (
            PATH_OF_THE_LATEST.to_owned(),
            Answer::with(on_github.text()),
        ),
        (
            path("latest.json"),
            Answer::with(release.latest_json.clone()),
        ),
        (path(name), Answer::with(release.file.clone())),
    ])
}

fn answer_from(answers: &BTreeMap<String, Answer>, request: &Request) -> Answer {
    answers
        .get(&request.path)
        .cloned()
        .unwrap_or_else(|| Answer::of(404))
}

fn assert_the_download_of(release: &Release, said: &Said) {
    let line = format!(
        "\n내려받고 서명과 SHA-256 을 확인했습니다: {}\n",
        release.asset().name
    );
    assert!(said.output.contains(&line), "{said:?}");
}

#[test]
fn the_file_comes_from_the_release_that_was_read() {
    let api = Server::that_answers(|_| Answer::of(404));
    let computer = computer_that_reads_from(&api);
    let release = computer.release("1.1.9");
    let mut answers = published(&api, "v1.1.9", &release);
    let later = published(&api, "v1.1.10", &computer.release("1.1.10"));
    let mut readings = 0;
    api.now_answers(move |request| {
        let answer = answer_from(&answers, request);
        if request.path.ends_with("/latest.json") {
            readings += 1;
            if readings == READINGS_BEFORE_THE_FILE_IS_ASKED_FOR {
                answers.extend(later.clone());
            }
        }
        answer
    });

    let said = computer.said(INSTALL);

    assert_the_download_of(&release, &said);
    let latest = "/assets/v1.1.9/latest.json".to_owned();
    let file = format!("/assets/v1.1.9/{}", release.asset().name);
    assert_eq!(
        api.paths(),
        [
            PATH_OF_THE_LATEST.to_owned(),
            latest.clone(),
            PATH_OF_THE_LATEST.to_owned(),
            latest,
            file
        ]
    );
}

#[test]
fn a_token_goes_to_the_api_and_not_to_the_host_of_the_download() {
    let api = Server::that_answers(|_| Answer::of(404));
    let mut computer = computer_that_reads_from(&api);
    let release = computer.release("1.1.9");
    let file = release.file.clone();
    let of_the_downloads = Server::that_answers(move |_| Answer::with(file.clone()));
    computer.trust(&of_the_downloads);
    let mut answers = published(&api, "v1.1.9", &release);
    answers.insert(
        format!("/assets/v1.1.9/{}", release.asset().name),
        Answer::that_sends_to(&(of_the_downloads.address() + "file?signed=1")),
    );
    api.now_answers(move |request| answer_from(&answers, request));

    let said = said_by(computer.command(INSTALL).env("VAULT_UPDATE_TOKEN", TOKEN));

    assert_the_download_of(&release, &said);
    let to_the_api = api.requests();
    assert_eq!(to_the_api.len(), 5);
    let bearer = format!("Bearer {TOKEN}");
    for request in to_the_api {
        assert_eq!(
            request.header("authorization"),
            Some(bearer.as_str()),
            "{request:?}"
        );
    }
    let elsewhere = of_the_downloads.requests();
    assert_eq!(elsewhere.len(), 1);
    assert_eq!(elsewhere[0].path, "/file?signed=1");
    assert!(elsewhere[0]
        .headers
        .values()
        .all(|value| !value.contains(TOKEN)));
}

#[cfg(target_os = "macos")]
#[test]
fn a_release_is_installed_from_github_without_the_token_of_a_folder() {
    let api = Server::that_answers(|_| Answer::of(404));
    let computer = computer_that_reads_from(&api);
    let release = computer.release_with("1.1.9", &new_bundle().bytes());
    let answers = published(&api, "v1.1.9", &release);
    api.now_answers(move |request| answer_from(&answers, request));
    computer
        .world
        .write_the_configuration(&format!(r#"{{"updateToken":"{TOKEN_OF_A_FOLDER}"}}"#));
    let installation = Installation::on(computer);

    let checked = installation.computer.said(CHECK);
    let installed = installation.computer.said(INSTALL);

    assert!(
        checked.output.contains("최신 버전: 1.1.9 (업데이트 있음)"),
        "{checked:?}"
    );
    assert_eq!((installed.status, installed.error.as_str()), (0, ""));
    installation.assert_that_the_new_version_was_installed();
    let requests = api.requests();
    assert_eq!(requests.len(), 7);
    for request in requests {
        for header in [
            "authorization",
            "cf-access-client-id",
            "cf-access-client-secret",
        ] {
            assert_eq!(request.header(header), None, "{request:?}");
        }
    }
}

#[test]
fn a_file_at_an_address_of_another_host_is_not_asked_for() {
    let another = Server::that_answers(|_| Answer::with("a file"));
    let api = Server::that_answers(|_| Answer::of(404));
    let mut computer = computer_that_reads_from(&api);
    computer.trust(&another);
    let release = computer.release("1.1.9");
    let mut answers = published(&api, "v1.1.9", &release);
    let address = another.address() + "file";
    let name = release.asset().name.clone();
    let on_github = OnGithub {
        tag: "v1.1.9",
        files: vec![
            (
                String::from("latest.json"),
                format!("https://localhost:{}/assets/v1.1.9/latest.json", api.port),
                release.latest_json.len(),
            ),
            (name.clone(), address.clone(), release.file.len()),
        ],
    };
    answers.insert(
        PATH_OF_THE_LATEST.to_owned(),
        Answer::with(on_github.text()),
    );
    api.now_answers(move |request| answer_from(&answers, request));

    let said = computer.said(INSTALL);

    assert_eq!(said.status, 1);
    assert_eq!(
        said.error,
        format!("vault: {name} 의 주소가 GitHub API 가 아닙니다: {address}\n")
    );
    assert_eq!(another.paths(), [""; 0]);
    assert_eq!(computer.downloads().len(), 0);
}

#[test]
fn the_error_of_github_says_what_a_person_can_do() {
    let api = Server::that_answers(|_| Answer::of(404));
    let computer = computer_that_reads_from(&api);
    let error_with = |answer: Answer, token: &str| {
        api.now_answers(move |_| answer.clone());
        let said = said_by(computer.command(CHECK).env("VAULT_UPDATE_TOKEN", token));
        error_of(&said).to_owned()
    };
    let without_a_manifest = OnGithub {
        tag: "v1.1.9",
        files: Vec::new(),
    };

    assert_eq!(
        error_with(Answer::of(401), TOKEN),
        "GitHub 토큰이 올바르지 않거나 만료되었습니다. vault update source --token 으로 다시 넣으세요"
    );
    for token in ["", TOKEN_OF_A_FOLDER] {
        assert_eq!(
            error_with(Answer::of(404), token),
            "github:example/vault 의 릴리스를 찾지 못했습니다. 비공개 저장소라면 읽기 토큰이 필요합니다: vault update source --token"
        );
    }
    assert_eq!(
        error_with(Answer::of(404), TOKEN),
        "github:example/vault 에 릴리스가 아직 없거나, 토큰에 이 저장소 읽기 권한이 없습니다"
    );
    assert_eq!(
        error_with(Answer::with(without_a_manifest.text()), ""),
        "github:example/vault 의 최신 릴리스(v1.1.9)에 latest.json 이 없습니다"
    );
    assert_eq!(
        error_with(Answer::of(403).and("x-ratelimit-remaining", "12"), ""),
        "GitHub 이 github:example/vault 읽기를 거부했습니다 (HTTP 403). 토큰의 권한을 확인하세요"
    );
}

#[cfg(target_os = "macos")]
#[test]
fn a_limit_is_told_with_its_end_in_the_time_zone_of_the_computer() {
    const SIX_O_CLOCK_UTC: &str = "1798092000";
    let api = Server::that_answers(|_| {
        Answer::of(403)
            .and("x-ratelimit-remaining", "0")
            .and("x-ratelimit-reset", SIX_O_CLOCK_UTC)
    });
    let computer = computer_that_reads_from(&api);
    for (token, end) in [
        (
            "",
            ". 토큰을 넣으면 한도가 늘어납니다: vault update source --token",
        ),
        (TOKEN, ""),
    ] {
        let mut command = computer.command(CHECK);
        command
            .env("TZ", "Asia/Seoul")
            .env("VAULT_UPDATE_TOKEN", token);

        assert_eq!(
            error_of(&said_by(&mut command)),
            format!("GitHub API 사용 한도를 넘었습니다 (15:00 에 풀림){end}")
        );
    }
}
