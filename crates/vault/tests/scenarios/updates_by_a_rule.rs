#![cfg(test)]

use crate::computer::Release;
use crate::host_process::{HostProcess, ORIGIN};
use crate::installation::{new_bundle, new_bundle_with, Installation, AGREES_LATER};
use crate::installing_updates::{
    in_a_terminal, installation_that_finds, installation_that_finds_a_bundle, APPLY, INSTALL,
    STARTED,
};
use crate::servers::Server;
use crate::support::{said_by, wait_for};
use crate::terminal::CTRL_C;
use std::fs::{self, File};
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::time::{Duration, Instant};

pub const LINE_ON_THE_QUESTION: &str = "관리자 확인 창이 뜨면 허용하세요.\n";
const LINE_OF_THE_BEGINNING: &str = "관리자 권한으로 설치를 시작했습니다.";
const LONG_ENOUGH: Duration = Duration::from_secs(60);

const LETS_THE_UPDATE_START: &str = r#"#!/bin/sh
printf '%s\n' "$*" >>"${0%/*}/sudo.txt"
shift
exec "$@"
"#;

pub const ASKS_FOR_A_PASSWORD: &str = r#"#!/bin/sh
printf '%s\n' "$*" >>"${0%/*}/sudo.txt"
echo "sudo: a password is required" >&2
exit 1
"#;

const KNOWS_NO_SUCH_USER: &str = r#"#!/bin/sh
printf '%s\n' "$*" >>"${0%/*}/sudo.txt"
echo "dana is not in the sudoers file."
exit 1
"#;

const DOES_NOT_ANSWER: &str = r#"#!/bin/sh
printf '%s\n' "$*" >>"${0%/*}/sudo.txt"
while test -e "$0"; do sleep 0.05; done
"#;

pub const PROGRAM_THAT_WAITS_IN_THE_LAST_STEP: &str = r#"#!/bin/sh
folder="${0%/*}/../.."
printf '%s\n' "$*" >>"$folder/words-of-the-new-program.txt"
if [ "$1" = part ]; then
until test -e "$folder/goes-on"; do test -e "$0" || exit 9; sleep 0.05; done
exit 0
fi
echo 1.1.9
"#;

impl Installation {
    pub fn is_in_the_last_step(&self) -> bool {
        self.words_of_the_new_program().contains("part install")
    }

    pub fn words_of_the_new_program(&self) -> String {
        let words = self.world().folder.join("words-of-the-new-program.txt");
        fs::read_to_string(words).unwrap_or_default()
    }

    pub fn let_the_last_step_go_on(&self) {
        fs::write(self.world().folder.join("goes-on"), "").unwrap();
    }

    fn wait_until_the_new_version_is_installed(&self) {
        wait_for(
            || self.record().last().filter(|last| *last == "끝").cloned(),
            || self.record().join("\n"),
        );
        self.assert_that_the_new_version_was_installed();
    }

    fn wait_until_the_question_was_answered(&self) {
        let ended = self.world().folder.join("ended.txt");
        wait_for(
            || fs::read_to_string(&ended).ok().filter(|end| end == "0\n"),
            || self.questions(),
        );
        self.assert_that_the_new_version_was_installed();
    }
}

fn mac_with_the_rule_that_finds(file: &[u8]) -> (Server, Installation, Release) {
    let (server, installation, release) = installation_that_finds(file);
    installation.has_the_sudo(LETS_THE_UPDATE_START);
    (server, installation, release)
}

fn mac_with_the_rule() -> (Server, Installation, Release) {
    mac_with_the_rule_that_finds(&new_bundle().bytes())
}

fn mac_with_the_rule_and_a_long_last_step() -> (Server, Installation, Release) {
    mac_with_the_rule_that_finds(&new_bundle_with(PROGRAM_THAT_WAITS_IN_THE_LAST_STEP).bytes())
}

#[test]
fn a_mac_with_the_rule_installs_without_a_question() {
    let (_server, installation, _release) = mac_with_the_rule();
    let of_a_user = installation.put_a_program(
        "path/sudo",
        "#!/bin/sh\necho started >\"${0%/*}/other.txt\"\nexit 1\n",
    );
    let folder = of_a_user.parent().unwrap();

    let mut command = installation.computer.command(INSTALL);
    let said = said_by(command.env("PATH", format!("{}:/usr/bin:/bin", folder.display())));

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    let program = installation.computer.program.display();
    assert_eq!(
        installation.starts_of_sudo(),
        format!("-n {program} part update\n")
    );
    assert!(!folder.join("other.txt").exists());
    assert_eq!(installation.questions(), "");
    let [copies] = installation.copies().try_into().unwrap();
    for shown in [
        "vault 1.1.9: 서명과 SHA-256 을 확인했습니다.",
        &format!("  기록: {}/apply.log\n", copies.display()),
    ] {
        assert!(said.output.contains(shown), "{shown} in {said:?}");
    }
    for not_shown in ["관리자 확인 창", LINE_OF_THE_BEGINNING] {
        assert!(!said.output.contains(not_shown), "{said:?}");
    }
    installation.assert_that_the_new_version_was_installed();
}

fn output_at_the_question(installation: &Installation) -> (PathBuf, String) {
    let output = installation.world().folder.join("output.txt");
    let mut command = installation.computer.command(INSTALL);
    let mut program = command
        .stdout(File::create(&output).unwrap())
        .spawn()
        .unwrap();
    wait_for(
        || (!installation.questions().is_empty()).then_some(()),
        || fs::read_to_string(&output).unwrap(),
    );
    let shown = fs::read_to_string(&output).unwrap();
    installation.answer_the_question();
    assert!(program.wait().unwrap().success());
    (output, shown)
}

#[test]
fn a_mac_without_the_rule_asks_once_and_says_so_before() {
    for sudo in [
        ASKS_FOR_A_PASSWORD,
        KNOWS_NO_SUCH_USER,
        "#!/no/such/shell\n",
    ] {
        let (_server, installation, _release) = installation_that_finds_a_bundle();
        installation.has_the_sudo(sudo);
        installation.is_asked_by(AGREES_LATER);

        let (output, shown_at_the_question) = output_at_the_question(&installation);

        assert!(
            shown_at_the_question.ends_with(LINE_ON_THE_QUESTION),
            "{shown_at_the_question}"
        );
        let output = fs::read_to_string(output).unwrap();
        for of_sudo in ["sudo: a password", "sudoers file"] {
            assert!(!output.contains(of_sudo), "{output}");
        }
        assert_eq!(installation.questions().lines().count(), 1);
        installation.assert_that_the_new_version_was_installed();
    }
}

#[test]
fn a_sudo_that_does_not_answer_gives_way_to_the_question() {
    let (_server, mut installation, _release) = installation_that_finds_a_bundle();
    installation.has_the_sudo(DOES_NOT_ANSWER);
    installation.computer.build.administrator.wait_for_sudo = Duration::from_secs(1);

    let said = installation.computer.said(INSTALL);

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    assert_eq!(installation.starts_of_sudo().lines().count(), 1);
    assert_eq!(installation.questions().lines().count(), 1);
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn a_download_that_is_not_the_signed_one_starts_no_side_of_the_administrator() {
    let (server, installation, release) = mac_with_the_rule();
    let mut file = release.file.clone();
    file[20] ^= 1;
    server.now_answers(Release { file, ..release }.answers());

    let said = installation.computer.said(INSTALL);

    assert_eq!(said.status, 1);
    assert!(said.error.contains("SHA-256"), "{said:?}");
    assert_eq!(installation.starts_of_sudo(), "");
    assert_eq!(installation.questions(), "");
    installation.assert_that_nothing_was_installed();
}

#[test]
fn an_installation_that_fails_after_it_began_asks_nothing_and_gives_its_reason() {
    const REASON: &str = "묶음에 일반 파일·폴더가 아닌 항목이 있습니다: extension/link";
    let bundle = new_bundle().and_a_link("extension/link").bytes();
    let (_server, mut installation, _release) = mac_with_the_rule_that_finds(&bundle);
    installation
        .computer
        .build
        .times
        .for_the_administrator_in_the_host = LONG_ENOUGH;

    let said = installation.computer.said(INSTALL);
    let answer = installation.computer.host().ask_for_the_text(APPLY);

    assert_eq!(said.status, 1);
    assert!(
        said.error
            .starts_with("vault: 관리자 권한 설치가 실패했습니다: "),
        "{said:?}"
    );
    assert!(said.error.contains(REASON), "{said:?}");
    assert!(!said.error.contains(LINE_OF_THE_BEGINNING), "{said:?}");
    assert!(
        answer.starts_with(r#"{"ok":false,"error":"update","message":""#),
        "{answer}"
    );
    assert!(answer.contains(REASON), "{answer}");
    assert_eq!(installation.questions(), "");
    installation.assert_that_nothing_was_installed();
}

#[test]
fn an_installation_that_takes_longer_than_the_wait_goes_on_without_the_command() {
    let (_server, mut installation, _release) = mac_with_the_rule_and_a_long_last_step();
    installation
        .computer
        .build
        .times
        .for_the_administrator_in_a_terminal = Duration::from_secs(5);

    let said = installation.computer.said(INSTALL);

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    assert!(said.output.ends_with(STARTED), "{said:?}");
    assert_eq!(installation.questions(), "");
    installation.let_the_last_step_go_on();
    installation.wait_until_the_new_version_is_installed();
}

#[test]
fn a_terminal_that_is_interrupted_leaves_the_installation_to_its_end() {
    let (_server, installation, _release) = mac_with_the_rule_and_a_long_last_step();
    let mut terminal = in_a_terminal(&installation, INSTALL);
    terminal.expect("다시 로드됩니다.");
    wait_for(
        || installation.is_in_the_last_step().then_some(()),
        || terminal.screen(),
    );

    terminal.press(CTRL_C);

    assert_ne!(terminal.status_at_the_end(), Some(0));
    installation.let_the_last_step_go_on();
    installation.wait_until_the_new_version_is_installed();
}

fn host_in_a_group_of_its_own(installation: &Installation) -> HostProcess {
    let mut command = installation.computer.command(&[ORIGIN]);
    HostProcess::started_by(command.process_group(0))
}

fn assert_that_it_was_launched(answer: &str) {
    assert!(answer.starts_with(r#"{"ok":true,"#), "{answer}");
    assert!(answer.contains(r#""stage":"launched""#), "{answer}");
}

#[test]
fn a_press_on_a_mac_with_the_rule_installs_without_a_question() {
    let (_server, mut installation, _release) = mac_with_the_rule();
    installation
        .computer
        .build
        .times
        .for_the_administrator_in_the_host = LONG_ENOUGH;

    let answer = installation.computer.host().ask_for_the_text(APPLY);

    assert_that_it_was_launched(&answer);
    assert_eq!(installation.questions(), "");
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn a_press_is_answered_while_an_update_by_the_rule_goes_on_and_outlives_the_host() {
    let (_server, installation, _release) = mac_with_the_rule_and_a_long_last_step();
    let mut host = host_in_a_group_of_its_own(&installation);
    let start = Instant::now();

    let answer = host.ask_for_the_text(APPLY);

    let waited = start.elapsed();
    assert!((3..8).contains(&waited.as_secs()), "{waited:?}");
    assert_that_it_was_launched(&answer);
    host.end_with_its_group();
    installation.let_the_last_step_go_on();
    installation.wait_until_the_new_version_is_installed();
    assert_eq!(installation.questions(), "");
}

#[test]
fn a_press_while_sudo_does_not_answer_brings_the_question_and_is_answered() {
    let (_server, installation, _release) = installation_that_finds_a_bundle();
    installation.has_the_sudo(DOES_NOT_ANSWER);
    installation.is_asked_by(AGREES_LATER);
    let mut host = host_in_a_group_of_its_own(&installation);
    let start = Instant::now();

    let answer = host.ask_for_the_text(APPLY);

    let waited = start.elapsed();
    assert!((6..14).contains(&waited.as_secs()), "{waited:?}");
    assert_that_it_was_launched(&answer);
    assert_eq!(installation.starts_of_sudo().lines().count(), 1);
    host.end_with_its_group();
    installation.answer_the_question();
    installation.wait_until_the_question_was_answered();
}
