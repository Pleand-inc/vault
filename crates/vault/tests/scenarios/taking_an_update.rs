#![cfg(test)]

use crate::applying_updates::installation_and_release;
use crate::computer::Release;
use crate::installation::{new_bundle, Installation};
use crate::support::{names_in, said_with, wait_for_the_end_of, Said};
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Read, Write};
use std::os::unix::fs::PermissionsExt;
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use vault_update::keys::PrivateKey;

const TAKE: &[&str] = &["part", "update"];
const LINE_OF_THE_BEGINNING: &str = "관리자 권한으로 설치를 시작했습니다.\n";
const NOT_THE_FILES_OF_AN_UPDATE: &str = "표준 입력으로 업데이트 파일을 받지 못했습니다";

pub struct Taking {
    program: Child,
    input: Option<ChildStdin>,
    told: BufReader<ChildStdout>,
}

impl Drop for Taking {
    fn drop(&mut self) {
        if self.program.try_wait().unwrap().is_none() {
            self.program.kill().unwrap();
            self.program.wait().unwrap();
        }
    }
}

impl Taking {
    pub fn begun_on(installation: &Installation) -> Self {
        let mut program = installation
            .computer
            .command(TAKE)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let mut told = BufReader::new(program.stdout.take().unwrap());
        let mut line = String::new();
        told.read_line(&mut line).unwrap();
        assert_eq!(line, LINE_OF_THE_BEGINNING);
        Self {
            input: program.stdin.take(),
            program,
            told,
        }
    }

    pub fn gets(&mut self, bytes: &[u8]) {
        self.input.as_mut().unwrap().write_all(bytes).unwrap();
    }

    pub fn gets_the_whole(&mut self, release: &Release) {
        self.gets(&both_of(release));
        self.input = None;
    }

    pub fn said_at_the_end(&mut self) -> Said {
        wait_for_the_end_of(&mut self.program);
        let (mut output, mut error) = (String::new(), String::new());
        self.told.read_to_string(&mut output).unwrap();
        let mut told = self.program.stderr.take().unwrap();
        told.read_to_string(&mut error).unwrap();
        Said {
            status: self.program.wait().unwrap().code().unwrap(),
            output,
            error,
        }
    }

    pub fn is_killed(&mut self) {
        self.program.kill().unwrap();
        self.program.wait().unwrap();
    }
}

fn beginning_with(latest_json: &[u8]) -> Vec<u8> {
    [format!("{}\n", latest_json.len()).as_bytes(), latest_json].concat()
}

pub fn both_of(release: &Release) -> Vec<u8> {
    [beginning_with(&release.latest_json), release.file.clone()].concat()
}

fn file_with(installation: &Installation, bytes: &[u8]) -> File {
    let place = installation.world().folder.join("standard-input");
    fs::write(&place, bytes).unwrap();
    File::open(place).unwrap()
}

fn taken_by(command: &mut Command, installation: &Installation, bytes: &[u8]) -> Said {
    said_with(file_with(installation, bytes), command)
}

pub fn taken(installation: &Installation, bytes: &[u8]) -> Said {
    taken_by(
        &mut installation.computer.command(TAKE),
        installation,
        bytes,
    )
}

#[test]
fn the_beginning_is_said_before_the_files_come_and_the_new_version_is_installed() {
    let (installation, release) = installation_and_release("1.1.9");
    let mut taking = Taking::begun_on(&installation);

    taking.gets_the_whole(&release);
    let said = taking.said_at_the_end();

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    installation.assert_that_the_new_version_was_installed();
    let [folder] = installation.copies().try_into().unwrap();
    let mode_of = |path| fs::metadata(path).unwrap().permissions().mode() & 0o7777;
    assert_eq!(mode_of(folder.clone()), 0o700);
    let copy = |name: &str| fs::read(folder.join(name)).unwrap();
    assert_eq!(copy(&release.asset().name), release.file);
    assert_eq!(copy("latest.json"), release.latest_json);
    assert_eq!(
        installation.record()[0],
        "vault 1.1.7 part update (관리자: true)"
    );
    let lock = installation.world().folder.join("installed/update.lock");
    assert_eq!(mode_of(lock), 0o600);
}

fn latest_json_of_another_key(release: &Release) -> Vec<u8> {
    release
        .manifest
        .signed(&PrivateKey::new().unwrap())
        .unwrap()
        .into_bytes()
}

#[test]
fn files_that_are_not_the_signed_ones_are_refused_and_leave_no_copy() {
    let (installation, release) = installation_and_release("1.1.9");
    let older = installation
        .computer
        .release_with("1.0.45", &new_bundle().bytes());
    let mut exchanged = release.file.clone();
    exchanged[20] ^= 1;
    let with_the_file =
        |file: &[u8]| [beginning_with(&release.latest_json).as_slice(), file].concat();
    let of_another_key = latest_json_of_another_key(&release);
    for (input, reason) in [
        (
            with_the_file(&exchanged),
            "SHA-256 이 서명된 매니페스트와 다릅니다",
        ),
        (
            [beginning_with(&of_another_key), release.file.clone()].concat(),
            "서명이 이 빌드의 공개키와 맞지 않습니다",
        ),
        (both_of(&older), "보다 오래된 1.0.45 은 설치하지 않습니다"),
        (
            with_the_file(&release.file[1..]),
            "크기가 서명된 매니페스트와 다릅니다",
        ),
        (
            with_the_file(&[release.file.as_slice(), b"!"].concat()),
            "너무 큽니다",
        ),
    ] {
        let said = taken(&installation, &input);

        assert_eq!(said.status, 1, "{said:?}");
        assert_eq!(said.output, LINE_OF_THE_BEGINNING);
        assert!(said.error.contains(reason), "{reason} in {said:?}");
        assert!(installation.record().last().unwrap().contains(reason));
        let [folder] = installation.copies().try_into().unwrap();
        assert_eq!(names_in(&folder), ["apply.log", "latest.json"], "{reason}");
        fs::remove_dir_all(folder).unwrap();
        installation.assert_that_nothing_was_installed();
    }
}

#[test]
fn an_input_that_does_not_end_is_refused_without_its_end() {
    let (installation, release) = installation_and_release("1.1.9");
    for input in [
        b"123456789".to_vec(),
        beginning_with(&latest_json_of_another_key(&release)),
        [both_of(&release).as_slice(), b"it goes on"].concat(),
    ] {
        let mut taking = Taking::begun_on(&installation);
        taking.gets(&input);

        let said = taking.said_at_the_end();

        assert_eq!(said.status, 1, "{said:?}");
        installation.assert_that_nothing_was_installed();
    }
}

#[test]
fn folders_of_the_environment_are_left_empty() {
    let (installation, release) = installation_and_release("1.1.9");
    let folders = ["VAULT_BIN_DIR", "VAULT_EXT_DIR", "TMPDIR"].map(|variable| {
        let folder = installation.world().folder.join(variable);
        fs::create_dir(&folder).unwrap();
        (variable, folder)
    });

    let mut command = installation.computer.command(TAKE);
    command.envs(folders.clone());
    let said = taken_by(&mut command, &installation, &both_of(&release));

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    installation.assert_that_the_new_version_was_installed();
    for (variable, folder) in folders {
        assert_eq!(names_in(&folder), [""; 0], "{variable}");
    }
}

#[test]
fn a_standard_input_of_another_form_is_told_and_installs_nothing() {
    let (installation, _release) = installation_and_release("1.1.9");
    for input in ["", "{}\n", "65537\n{}", "9999\n{}"] {
        let said = taken(&installation, input.as_bytes());

        assert_eq!(said.status, 1, "{said:?}");
        assert!(
            said.error.contains(NOT_THE_FILES_OF_AN_UPDATE),
            "{input:?}: {said:?}"
        );
    }
    installation.assert_that_nothing_was_installed();
}

#[test]
fn a_user_who_is_no_administrator_installs_nothing_also_with_folders_of_the_environment() {
    let (mut installation, release) = installation_and_release("1.1.9");
    installation.computer.build.administrator.user = 0;
    let folder = installation.world().folder.join("other");

    let mut command = installation.computer.command(TAKE);
    command
        .env("VAULT_BIN_DIR", folder.join("bin"))
        .env("VAULT_EXT_DIR", folder.join("extension"));
    let said = taken_by(&mut command, &installation, &both_of(&release));

    assert_eq!(said.status, 1);
    assert!(
        said.error.starts_with("vault: 관리자 권한이 아닙니다."),
        "{said:?}"
    );
    assert!(!folder.exists());
    assert_eq!(installation.copies().len(), 0);
    installation.assert_that_nothing_was_installed();
}

#[test]
fn a_word_after_it_ends_with_2_and_one_line() {
    let (installation, _release) = installation_and_release("1.1.9");
    for words in [&["now"][..], &["/tmp/latest.json", "/tmp/vault.tar.gz"]] {
        let said = installation.computer.said(&[TAKE, words].concat());

        assert_eq!((said.status, said.output.as_str()), (2, ""));
        assert_eq!(said.error, "update 뒤에는 아무것도 적지 않습니다.\n");
    }
}
