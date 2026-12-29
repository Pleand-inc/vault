#![cfg(test)]

use crate::computer::{Computer, Release};
use crate::host_process::{HostProcess, ORIGIN};
use crate::installation::{new_bundle_with, texts_under, Bundle};
use crate::known_outcomes::KnownOutcomes;
use crate::servers::{Answer, Request, Server};
use crate::support::{said_by, World};
use std::fs;
use std::mem;
use std::process::Command;
use vault_update::keys::PrivateKey;
use vault_update::manifest::platform_of_this_program;

const CHECK: &[&str] = &["update", "check"];
const INSTALL: &[&str] = &["update", "install", "--yes"];
const LENGTH_OF_A_TIME: usize = "2026-12-24T03:04:05Z".len();
const TOKEN_OF_THE_REQUESTS_OF_GO: &str = "build:1";
const NEW_PROGRAM_OF_THE_RUNS_OF_GO: &str = "#!/bin/sh\necho 1.1.9\n";
const WHERE_TO_RUN_AN_UPDATE: &str =
    "설치 파일이나 scripts/install.sh 로 vault 를 다시 설치한 뒤 실행하세요";
const WHERE_GO_SAID_TO_RUN_IT: &str = "scripts/install.sh 로 설치한 vault 에서 실행하세요";
const OF_GO: KnownOutcomes = KnownOutcomes {
    file: include_str!("../fixtures/updates-by-go.json"),
};

struct Runs {
    computer: Computer,
    server: Server,
    outcomes: Vec<Vec<String>>,
}

fn is_a_time(text: &str) -> bool {
    text.len() == LENGTH_OF_A_TIME
        && text.bytes().enumerate().all(|(place, byte)| match place {
            4 | 7 => byte == b'-',
            10 => byte == b'T',
            13 | 16 => byte == b':',
            19 => byte == b'Z',
            _ => byte.is_ascii_digit(),
        })
}

fn without_times(text: &str) -> String {
    let ends_a_word = |each: char| each.is_whitespace() || each == '"';
    text.split_inclusive(ends_a_word)
        .map(|word| {
            let without_its_end = word.trim_end_matches(ends_a_word);
            if is_a_time(without_its_end) {
                word.replace(without_its_end, "<time>")
            } else {
                word.to_owned()
            }
        })
        .collect()
}

fn without_the_ends_of_folders(text: &str) -> String {
    const START: &str = "vault-update-apply-";
    let mut parts = text.split(START);
    let mut masked = parts.next().unwrap().to_owned();
    for part in parts {
        masked.push_str(START);
        masked.push_str(part.trim_start_matches(|each: char| each.is_ascii_alphanumeric()));
    }
    masked
}

impl Runs {
    fn new() -> Self {
        let server = Server::that_answers(|_| Answer::of(404));
        Self {
            computer: Computer::with_the_source(&server),
            server,
            outcomes: Vec::new(),
        }
    }

    fn masked(&self, text: &str) -> String {
        let program = self.computer.program.canonicalize().unwrap();
        let platform = platform_of_this_program();
        let text = text
            .replace(program.to_str().unwrap(), "<program>")
            .replace(self.computer.world.folder.to_str().unwrap(), "<folder>")
            .replace(&self.server.host(), "<server>")
            .replace(&platform, "<platform>")
            .replace(&platform.replace('-', "/"), "<platform>")
            .replace(WHERE_TO_RUN_AN_UPDATE, WHERE_GO_SAID_TO_RUN_IT);
        without_the_ends_of_folders(&without_times(&text))
    }

    fn run(&mut self, run: impl Fn(&Computer) -> String) {
        drop(mem::replace(&mut self.computer.world, World::new()));
        let said = run(&self.computer);
        let requests: Vec<String> = self.server.requests().iter().map(told).collect();
        let outcome = self
            .masked(&said)
            .lines()
            .map(String::from)
            .chain(requests.iter().map(|request| self.masked(request)))
            .collect();
        self.outcomes.push(outcome);
    }

    fn say(&mut self, arguments: &[&str]) {
        self.run(|computer| {
            let mut command = computer.command_without_a_terminal(arguments);
            let said =
                everything_said_by(command.env("VAULT_UPDATE_TOKEN", TOKEN_OF_THE_REQUESTS_OF_GO));
            format!("{arguments:?}\n{said}")
        });
    }

    fn assert_the_outcomes_of_go(&self, test: &str) {
        OF_GO.assert_that_they_are(test, &self.outcomes);
    }
}

fn everything_said_by(command: &mut Command) -> String {
    let said = said_by(command);
    format!("{}\n{}\n{}", said.status, said.output, said.error)
}

fn told(request: &Request) -> String {
    let headers: Vec<String> = [
        "user-agent",
        "accept",
        "authorization",
        "x-github-api-version",
        "cf-access-client-id",
        "cf-access-client-secret",
    ]
    .iter()
    .filter_map(|name| Some(format!("{name}: {}", request.header(name)?)))
    .collect();
    format!("{} {headers:?}", request.first_line)
}

fn release_with_another_file(release: &Release, file: Vec<u8>) -> Release {
    Release {
        manifest: release.manifest.clone(),
        latest_json: release.latest_json.clone(),
        file,
    }
}

#[test]
fn a_check_and_a_download() {
    let mut runs = Runs::new();
    let release = runs.computer.release("1.1.9");
    for version in ["1.1.9", "1.1.7", "1.0.45"] {
        let release = runs.computer.release(version);
        runs.server.now_answers(release.answers());
        for line in [CHECK, &["update", "install"], INSTALL] {
            runs.say(line);
        }
    }

    let of_another_key = release
        .manifest
        .signed(&PrivateKey::new().unwrap())
        .unwrap();
    for answer in [
        Answer::with(of_another_key),
        Answer::with("{}"),
        Answer::with(vec![b' '; 65_537]),
        Answer::of(401),
        Answer::of(403),
        Answer::of(403).and("cf-mitigated", "challenge"),
        Answer::of(404),
        Answer::of(500),
        Answer::that_sends_to("https://example.cloudflareaccess.com/login"),
        Answer::that_sends_to("https://elsewhere.example.com/latest.json"),
    ] {
        runs.server.now_answers(move |_| answer.clone());
        runs.say(CHECK);
    }

    let mut manifest = release.manifest.clone();
    let (_platform, asset) = manifest.assets.pop_first().unwrap();
    manifest.assets.insert("plan9-mips".to_owned(), asset);
    let latest_json = manifest.signed(&runs.computer.key).unwrap();
    runs.server
        .now_answers(move |_| Answer::with(latest_json.clone()));
    runs.say(INSTALL);

    let mut other = release.file.clone();
    other[3] ^= 1;
    let longer = [release.file.as_slice(), b"!"].concat();
    for file in [other, release.file[1..].to_vec(), longer] {
        runs.server
            .now_answers(release_with_another_file(&release, file).answers());
        runs.say(INSTALL);
    }
    runs.server
        .now_answers(release.answers_with(Answer::of(404)));
    runs.say(INSTALL);

    runs.assert_the_outcomes_of_go("a check and a download");
}

#[test]
fn the_two_messages_of_an_update() {
    let mut runs = Runs::new();
    let talk = |computer: &Computer| {
        let mut command = computer.command(&[ORIGIN]);
        let mut host =
            HostProcess::started_by(command.env("VAULT_UPDATE_TOKEN", TOKEN_OF_THE_REQUESTS_OF_GO));
        [
            r#"{"type":"update-status","id":1}"#,
            r#"{"type":"update-status","id":2}"#,
            r#"{"type":"update-status","id":3,"refresh":true}"#,
            r#"{"type":"update-apply","id":4}"#,
            r#"{"type":"update-status","id":5}"#,
        ]
        .map(|request| host.ask_for_the_text(request))
        .join("\n")
    };
    for version in ["1.1.9", "1.1.7"] {
        let release = runs.computer.release(version);
        runs.server.now_answers(release.answers());
        runs.run(talk);
    }
    runs.server.now_answers(|_| Answer::of(500));
    runs.run(talk);

    runs.assert_the_outcomes_of_go("the two messages of an update");
}

#[test]
fn a_source_that_is_set_and_shown() {
    let mut runs = Runs::new();
    let address = runs.server.address();
    let with_a_source =
        r#"{"vaultFile":"~/v.json","updateSource":"github:a/b","updateToken":"t:1"}"#;
    for (configuration, arguments) in [
        ("", &["update", "source"][..]),
        (
            "",
            &["update", "source", "https://updates.example.com/vault"],
        ),
        ("", &["update", "source", "github:example/vault"]),
        ("", &["update", "source", "github:example"]),
        ("", &["update", "source", "http://updates.example.com/"]),
        ("", &["update", "source", "default"]),
        ("", &["update", "source", &address]),
        ("", &["update", "source", "--token"]),
        (
            "",
            &[
                "update",
                "source",
                "https://updates.example.com/",
                "--token",
            ],
        ),
        (with_a_source, &["update", "source"]),
        (with_a_source, &["update", "source", "default"]),
    ] {
        runs.run(|computer| {
            if !configuration.is_empty() {
                computer.world.write_the_configuration(configuration);
            }
            let said = everything_said_by(&mut computer.command_without_a_terminal(arguments));
            let file = fs::read_to_string(computer.world.configuration_file());
            format!("{arguments:?}\n{said}\n{}", file.unwrap_or_default())
        });
    }

    runs.assert_the_outcomes_of_go("a source that is set and shown");
}

fn applied_to_folders_of_the_environment(computer: &Computer, release: &Release) -> String {
    let folder = &computer.world.folder;
    let temporary = folder.join("temporary");
    fs::create_dir(&temporary).unwrap();
    for (path, text) in [("other/manifest.json", "old"), ("other/old.js", "old")] {
        let file = folder.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, text).unwrap();
    }
    for (name, bytes) in [("file", &release.file), ("json", &release.latest_json)] {
        fs::write(folder.join(name), bytes).unwrap();
    }
    let [file, json] = ["file", "json"].map(|name| folder.join(name));
    let words = [
        "update",
        "--apply",
        file.to_str().unwrap(),
        json.to_str().unwrap(),
    ];
    let said = everything_said_by(
        computer
            .command_without_a_terminal(&words)
            .env("TMPDIR", &temporary)
            .env("VAULT_BIN_DIR", folder.join("bin"))
            .env("VAULT_EXT_DIR", folder.join("other")),
    );
    let records: Vec<String> = fs::read_dir(&temporary)
        .unwrap()
        .map(|entry| fs::read_to_string(entry.unwrap().path().join("apply.log")).unwrap())
        .flat_map(|record| {
            record
                .lines()
                .map(|line| line.split_once(' ').unwrap().1.to_owned())
                .collect::<Vec<String>>()
        })
        .collect();
    format!(
        "{said}\n{}\n{:#?}\n{:?}",
        records.join("\n"),
        texts_under(&folder.join("other")),
        fs::read_to_string(folder.join("bin/vault")).ok()
    )
}

#[test]
fn an_update_that_is_applied() {
    let mut runs = Runs::new();
    let new_bundle = || new_bundle_with(NEW_PROGRAM_OF_THE_RUNS_OF_GO);
    let good = new_bundle().bytes();
    let release_with = |version: &str, file: &[u8]| runs.computer.release_with(version, file);
    let mut releases: Vec<Release> = ["1.1.9", "1.1.7", "1.0.45"]
        .iter()
        .map(|version| release_with(version, &good))
        .collect();
    for bundle in [
        new_bundle().and_a_link("extension/link"),
        new_bundle().and("README.md", "text"),
        new_bundle().and(r"extension\a", "text"),
        Bundle::new().and("vault", "text"),
        Bundle::new().and("extension/manifest.json", "{}"),
    ] {
        releases.push(release_with("1.1.9", &bundle.bytes()));
    }
    let first = &releases[0];
    let mut exchanged = good.clone();
    exchanged[20] ^= 1;
    let of_another_file = release_with_another_file(first, exchanged);
    let of_a_longer_file = release_with_another_file(first, [good.as_slice(), b"!"].concat());
    let of_another_key = Release {
        manifest: first.manifest.clone(),
        latest_json: first
            .manifest
            .signed(&PrivateKey::new().unwrap())
            .unwrap()
            .into_bytes(),
        file: good,
    };
    releases.extend([of_another_file, of_a_longer_file, of_another_key]);

    for release in releases {
        runs.run(|computer| applied_to_folders_of_the_environment(computer, &release));
    }
    for count in 1..=3 {
        let files = &["a", "b", "c"][..count];
        runs.say(&[&["update", "--apply"], files].concat());
    }

    runs.assert_the_outcomes_of_go("an update that is applied");
}

#[test]
fn a_release_of_github() {
    let mut runs = Runs::new();
    runs.computer.build.api_of_github = runs.server.address().trim_end_matches('/').to_owned();
    let release = runs.computer.release("1.1.9");
    let address = runs.server.address();
    let name = release.asset().name.clone();
    let on_github = format!(
        r#"{{"tag_name":"v1.1.9","assets":[{{"name":"latest.json","url":"{address}latest.json","size":{}}},{{"name":"{name}","url":"{address}{name}","size":{}}}]}}"#,
        release.latest_json.len(),
        release.file.len()
    );
    let mut answer = release.answers();
    let answering = move |request: &Request| {
        if request.path.ends_with("/releases/latest") {
            Answer::with(on_github.clone())
        } else {
            answer(request)
        }
    };
    let with_a_token = |arguments: &'static [&'static str], token: &'static str| {
        move |computer: &Computer| {
            computer
                .world
                .write_the_configuration(r#"{"updateSource":"github:example/vault"}"#);
            let mut command = computer.command_without_a_terminal(arguments);
            command
                .env("VAULT_UPDATE_TOKEN", token)
                .env("TZ", "Asia/Seoul");
            everything_said_by(&mut command)
        }
    };

    runs.server.now_answers(answering);
    runs.run(with_a_token(INSTALL, ""));
    runs.run(with_a_token(INSTALL, "token-of-a-person"));
    for answer in [
        Answer::of(401),
        Answer::of(403)
            .and("x-ratelimit-remaining", "0")
            .and("x-ratelimit-reset", "1798092000"),
        Answer::of(403).and("x-ratelimit-remaining", "12"),
        Answer::of(404),
        Answer::of(500),
        Answer::with(r#"{"tag_name":"v1.1.9","assets":[]}"#),
    ] {
        runs.server.now_answers(move |_| answer.clone());
        runs.run(with_a_token(CHECK, ""));
        runs.run(with_a_token(CHECK, "token-of-a-person"));
    }

    runs.assert_the_outcomes_of_go("a release of github");
}
