#![cfg(test)]

use crate::computer::{Computer, Release, LATEST_JSON};
use crate::host_process::{HostProcess, ORIGIN};
use crate::installation::{new_bundle, Installation, AGREES_LATER, DECLINES};
use crate::servers::{Answer, Server};
use crate::support::{names_in, said_by, wait_for, Said};
use crate::terminal::Terminal;
use crate::updates_by_a_rule::{ASKS_FOR_A_PASSWORD, LINE_ON_THE_QUESTION};
use std::fs::{self, Permissions};
use std::os::unix::fs::{symlink, PermissionsExt};
use std::os::unix::process::CommandExt;
use std::process::Command;
use std::time::{Duration, Instant};

pub const INSTALL: &[&str] = &["update", "install", "--yes"];
pub const APPLY: &str = r#"{"type":"update-apply"}"#;
const QUESTION: &str = "1.1.9 로 업데이트할까요? (y/N) ";
pub const STARTED: &str = "설치를 시작했습니다. 끝나면 vault version 이 1.1.9 를 보여줍니다.\n";

pub fn installation_that_finds(file: &[u8]) -> (Server, Installation, Release) {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    let release = computer.release_with("1.1.9", file);
    server.now_answers(release.answers());
    (server, Installation::on(computer), release)
}

pub fn installation_that_finds_a_bundle() -> (Server, Installation, Release) {
    installation_that_finds(&new_bundle().bytes())
}

pub fn in_a_terminal(installation: &Installation, arguments: &[&str]) -> Terminal {
    let computer = &installation.computer;
    let build = computer.world.folder.join("build.json");
    let variable = format!(
        "{}={}",
        crate::computer::VARIABLE_OF_THE_BUILD,
        build.to_str().unwrap()
    );
    fs::write(&build, serde_json::to_string(&computer.build).unwrap()).unwrap();
    let program = computer.program.to_str().unwrap();
    let words = ["/usr/bin/env", &variable, program];
    Terminal::of(&computer.world, &[&words, arguments].concat())
}

#[test]
fn a_check_in_a_terminal_asks_and_installs_nothing() {
    let (server, installation, _release) = installation_that_finds_a_bundle();
    let mut terminal = in_a_terminal(&installation, &["update", "check"]);

    terminal.ends_with(0);

    assert!(!terminal.screen().contains("(y/N)"));
    assert_eq!(server.paths(), [LATEST_JSON]);
    assert_eq!(installation.questions(), "");
    installation.assert_that_nothing_was_installed();
}

#[test]
fn another_answer_than_yes_downloads_nothing() {
    let (server, installation, _release) = installation_that_finds_a_bundle();
    for answer in ["n", ""] {
        let mut terminal = in_a_terminal(&installation, &["update", "install"]);
        terminal.answer(QUESTION, answer);
        terminal.expect("취소했습니다.");
        terminal.ends_with(130);
    }

    let computer = &installation.computer;
    let said = said_by(&mut computer.command_without_a_terminal(&["update", "install"]));
    assert_eq!(said.status, 2);
    assert_eq!(
        said.error,
        "vault: 터미널이 없어 설치 여부를 물을 수 없습니다. 묻지 않고 설치하려면: vault update install --yes\n"
    );

    server.now_answers(installation.computer.release("1.1.7").answers());
    let mut terminal = in_a_terminal(&installation, &["update", "install"]);
    terminal.expect("이미 최신 버전입니다.");
    terminal.ends_with(0);
    assert!(!terminal.screen().contains("(y/N)"));

    assert!(server.paths().iter().all(|path| path == LATEST_JSON));
    assert_eq!(installation.questions(), "");
}

#[test]
fn a_yes_installs_the_new_version() {
    let (server, installation, release) = installation_that_finds_a_bundle();

    let mut terminal = in_a_terminal(&installation, &["update", "install"]);
    terminal.answer(QUESTION, "y");
    terminal.ends_with(0);

    assert_eq!(
        server.paths(),
        [
            LATEST_JSON.to_owned(),
            LATEST_JSON.to_owned(),
            release.path_of_the_file()
        ]
    );
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn the_installed_program_is_started_as_an_administrator_with_the_two_files() {
    let (_server, installation, release) = installation_that_finds_a_bundle();

    let computer = &installation.computer;
    let said = said_by(&mut computer.command_without_a_terminal(INSTALL));

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    let [download] = installation.computer.downloads().try_into().unwrap();
    assert_eq!(
        installation.questions(),
        format!(
            "-e do shell script \"'{}' update --apply '{}' '{}'\" with prompt \"vault 1.1.9 업데이트를 설치합니다.\" with administrator privileges\n",
            installation.computer.program.display(),
            download.join(&release.asset().name).display(),
            download.join("latest.json").display()
        )
    );
    let [copies] = installation.copies().try_into().unwrap();
    let (_, of_the_installation) = said.output.split_once(LINE_ON_THE_QUESTION).unwrap();
    assert_eq!(
        of_the_installation,
        format!(
            "vault 1.1.9: 서명과 SHA-256 을 확인했습니다.\n  쓰기 {}\n  확장: 파일 2개 쓰기, 1개 지우기 (manifest.json 은 마지막에)\n  기록: {}/apply.log\n",
            installation.computer.program.display(),
            copies.display()
        )
    );
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn links_in_a_folder_that_others_can_change_name_the_installed_program_to_sudo_and_in_the_question()
{
    let (_server, mut installation, _release) = installation_that_finds_a_bundle();
    let folder = installation.world().folder.join("of the user");
    fs::create_dir(&folder).unwrap();
    fs::set_permissions(&folder, Permissions::from_mode(0o777)).unwrap();
    let [link, second_link] = ["vault", "second-link"].map(|name| folder.join(name));
    symlink(&installation.computer.program, &second_link).unwrap();
    symlink(second_link, &link).unwrap();
    installation.has_the_sudo(ASKS_FOR_A_PASSWORD);
    let program = std::mem::replace(&mut installation.computer.program, link);

    let said = installation.computer.said(INSTALL);

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    let program = program.display();
    assert_eq!(
        installation.starts_of_sudo(),
        format!("-n {program} part update\n")
    );
    let started = format!("\"'{program}' update --apply");
    assert!(installation.questions().contains(&started));
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn an_installation_that_fails_gives_its_reason() {
    let bundle = new_bundle().and_a_link("extension/link").bytes();
    let (_server, installation, _release) = installation_that_finds(&bundle);

    let said = installation.computer.said(INSTALL);

    assert_eq!(said.status, 1);
    assert!(
        said.error
            .starts_with("vault: 관리자 권한 설치가 실패했습니다: "),
        "{said:?}"
    );
    assert!(
        said.error
            .contains("묶음에 일반 파일·폴더가 아닌 항목이 있습니다: extension/link\n  기록: "),
        "{said:?}"
    );
    installation.assert_that_nothing_was_installed();
}

#[test]
fn a_question_that_stays_unanswered_goes_on_without_the_command() {
    let (_server, mut installation, release) = installation_that_finds_a_bundle();
    installation.is_asked_by(AGREES_LATER);
    installation
        .computer
        .build
        .times
        .for_the_administrator_in_a_terminal = Duration::from_secs(1);

    let said = installation.computer.said(INSTALL);

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    assert!(said.output.ends_with(STARTED), "{said:?}");
    let [download] = installation.computer.downloads().try_into().unwrap();
    let mode_of = |path| fs::metadata(path).unwrap().permissions().mode() & 0o7777;
    assert_eq!(mode_of(download.clone()), 0o700);
    for name in ["latest.json", &release.asset().name] {
        assert_eq!(mode_of(download.join(name)), 0o600, "{name}");
    }

    installation.answer_the_question();
    let ended = installation.world().folder.join("ended.txt");
    wait_for(
        || fs::read_to_string(&ended).ok().filter(|end| end == "0\n"),
        || installation.questions(),
    );
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn a_declined_question_installs_nothing() {
    let (_server, installation, _release) = installation_that_finds_a_bundle();
    installation.is_asked_by(DECLINES);

    let said = installation.computer.said(INSTALL);
    assert_eq!(said.status, 130);
    assert_eq!(said.error, "vault: 사용자가 취소했습니다\n");

    assert_eq!(
        installation.computer.host().ask_for_the_text(APPLY),
        r#"{"ok":false,"error":"update","message":"사용자가 취소했습니다"}"#
    );
    installation.assert_that_nothing_was_installed();
}

#[test]
fn a_program_that_others_can_change_is_not_started_as_an_administrator() {
    let (_server, installation, _release) = installation_that_finds_a_bundle();
    installation.has_the_sudo(ASKS_FOR_A_PASSWORD);
    let program = installation.computer.program.clone();
    let folder = program.parent().unwrap().to_owned();
    let folder_above = folder.parent().unwrap().to_owned();
    for (fault, mode) in [(&program, 0o775), (&folder, 0o777), (&folder_above, 0o775)] {
        fs::set_permissions(fault, Permissions::from_mode(mode)).unwrap();

        let said = installation.computer.said(INSTALL);

        assert_eq!(said.status, 1);
        assert_eq!(
            said.error,
            format!("vault: 관리자 권한으로 실행할 {} 이(가) root 소유가 아니거나 다른 사용자가 쓸 수 있습니다. 설치 파일이나 scripts/install.sh 로 vault 를 다시 설치한 뒤 실행하세요\n", fault.display())
        );
        fs::set_permissions(fault, Permissions::from_mode(0o755)).unwrap();
    }
    assert_eq!(installation.starts_of_sudo(), "");
    assert_eq!(installation.questions(), "");
}

#[test]
fn a_press_in_the_extension_is_answered_while_the_question_waits() {
    let (_server, installation, _release) = installation_that_finds_a_bundle();
    installation.is_asked_by(AGREES_LATER);
    let mut command = installation.computer.command(&[ORIGIN]);
    let mut host = HostProcess::started_by(command.process_group(0));
    let start = Instant::now();

    let answer = host.ask_for_the_text(APPLY);

    let waited = start.elapsed();
    assert!((3..8).contains(&waited.as_secs()), "{waited:?}");
    assert!(answer.starts_with(
        r#"{"ok":true,"update":{"current":"1.1.7","latest":"1.1.9","available":true,"#
    ));
    assert!(
        answer.ends_with(r#""error":"","stage":"launched"}}"#),
        "{answer}"
    );

    host.end_with_its_group();
    installation.answer_the_question();
    let ended = installation.world().folder.join("ended.txt");
    wait_for(
        || fs::read_to_string(&ended).ok().filter(|end| end == "0\n"),
        || installation.questions(),
    );
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn no_token_is_shown_or_kept_elsewhere() {
    const TOKEN_OF_THE_ENVIRONMENT: &str = "environment:secret-two";
    let (server, installation, release) = installation_that_finds_a_bundle();
    installation.is_asked_by(DECLINES);
    installation
        .world()
        .write_the_configuration(r#"{"updateToken":"file:secret-one"}"#);
    for is_refused in [true, false] {
        if is_refused {
            server.now_answers(|_| Answer::of(403));
        } else {
            server.now_answers(release.answers());
        }
        for line in [
            &["update", "check"][..],
            INSTALL,
            &["update", "source"],
            &["file", "where"],
        ] {
            let mut command = installation.computer.command(line);
            let said = said_by(command.env("VAULT_UPDATE_TOKEN", TOKEN_OF_THE_ENVIRONMENT));
            assert_that_no_token_is_in(&said);
        }
        let mut command = installation.computer.command(&[ORIGIN]);
        let mut host =
            HostProcess::started_by(command.env("VAULT_UPDATE_TOKEN", TOKEN_OF_THE_ENVIRONMENT));
        let answers = [r#"{"type":"update-status","refresh":true}"#, APPLY]
            .map(|request| host.ask_for_the_text(request));
        assert!(!answers.concat().contains("secret-"), "{answers:?}");
    }

    let holding = Command::new("/usr/bin/grep")
        .args(["-rl", "secret-"])
        .arg(&installation.world().folder)
        .output()
        .unwrap();
    assert_eq!(
        String::from_utf8(holding.stdout).unwrap().trim_end(),
        installation.world().configuration_file().to_str().unwrap()
    );
}

fn assert_that_no_token_is_in(said: &Said) {
    assert!(!said.output.contains("secret-"), "{said:?}");
    assert!(!said.error.contains("secret-"), "{said:?}");
}

#[test]
fn a_program_that_runs_goes_on_after_an_update() {
    let (_server, installation, _release) = installation_that_finds_a_bundle();
    let mut host = installation.computer.host();
    host.ask(r#"{"type":"ping"}"#);

    let said = installation.computer.said(INSTALL);

    assert_eq!(said.status, 0);
    assert_eq!(host.ask(r#"{"type":"ping"}"#)["build"], "\"1.1.7\"");
    installation.assert_that_the_new_version_was_installed();
    assert_eq!(
        names_in(&installation.world().folder.join("installed/bin")),
        ["vault"]
    );
}
