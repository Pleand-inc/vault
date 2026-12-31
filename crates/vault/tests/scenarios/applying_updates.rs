#![cfg(test)]

use crate::computer::{Computer, Release};
use crate::installation::{
    new_bundle, new_bundle_with, texts_under, Installation, THE_NEW_PROGRAM,
};
use crate::support::{names_in, said_by, wait_for, Said};
use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::Path;
use std::process::Command;
use std::thread;
use vault_update::keys::PrivateKey;

const NOT_SIGNED_WITH_THE_KEY: &str = "latest.json 의 서명이 이 빌드의 공개키와 맞지 않습니다";

pub fn installation_and_release(version: &str) -> (Installation, Release) {
    let computer = Computer::with_a_build_without_a_source();
    let release = computer.release_with(version, &new_bundle().bytes());
    (Installation::on(computer), release)
}

fn applying(installation: &Installation, [file, latest_json]: &[String; 2]) -> Command {
    installation
        .computer
        .command(&["update", "--apply", file, latest_json])
}

fn applied(installation: &Installation, release: &Release) -> Said {
    said_by(&mut applying(installation, &installation.files_of(release)))
}

fn assert_that_it_was_refused(installation: &Installation, said: &Said, reason: &str) {
    assert_eq!((said.status, said.output.as_str()), (1, ""));
    let [copies] = installation.copies().try_into().unwrap();
    assert_eq!(
        said.error,
        format!("vault: {reason}\n  기록: {}/apply.log\n", copies.display())
    );
    assert_eq!(
        installation.record().last().unwrap(),
        &format!("실패: {reason}")
    );
    installation.assert_that_nothing_was_installed();
}

#[test]
fn a_file_that_was_exchanged_after_the_download_is_refused() {
    let (installation, release) = installation_and_release("1.1.9");
    let name = release.asset().name.clone();
    let mut file = release.file.clone();
    file[20] ^= 1;

    let said = applied(&installation, &Release { file, ..release });

    let reason = format!("{name} 의 SHA-256 이 서명된 매니페스트와 다릅니다");
    assert_that_it_was_refused(&installation, &said, &reason);
}

#[test]
fn a_manifest_that_was_exchanged_after_the_download_is_refused() {
    let (installation, release) = installation_and_release("1.1.9");
    let latest_json = release
        .manifest
        .signed(&PrivateKey::new().unwrap())
        .unwrap()
        .into_bytes();

    let said = applied(
        &installation,
        &Release {
            latest_json,
            ..release
        },
    );

    assert_that_it_was_refused(&installation, &said, NOT_SIGNED_WITH_THE_KEY);
}

#[test]
fn an_older_version_is_not_installed() {
    let (installation, release) = installation_and_release("1.0.45");

    let said = applied(&installation, &release);

    assert_that_it_was_refused(
        &installation,
        &said,
        "설치된 버전(1.1.7)보다 오래된 1.0.45 은 설치하지 않습니다",
    );
}

fn record_of_the_proof_in(copies: &Path) -> Option<String> {
    let folder = fs::read_dir(copies).ok()?.next()?.ok()?;
    let record = fs::read_to_string(folder.path().join("apply.log")).ok()?;
    record
        .contains("서명과 SHA-256 을 확인했습니다")
        .then_some(record)
}

#[test]
fn files_that_are_exchanged_after_they_were_copied_are_not_installed() {
    let (installation, release) = installation_and_release("1.1.9");
    let folder = &installation.world().folder;
    let of_another = new_bundle().and("extension/of-another.js", "another");
    let another = installation
        .computer
        .release_with("1.1.10", &of_another.bytes());
    let files = [
        ("file", release.file, another.file),
        ("latest", release.latest_json, another.latest_json),
    ]
    .map(|(name, first, then)| {
        let pipe = folder.join(name);
        let made = Command::new("/usr/bin/mkfifo").arg(&pipe).status().unwrap();
        assert!(made.success());
        let words = pipe.to_str().unwrap().to_owned();
        let copies = folder.join("copies");
        thread::spawn(move || {
            fs::write(&pipe, first).unwrap();
            wait_for(|| record_of_the_proof_in(&copies), String::new);
            fs::write(&pipe, then)
        });
        words
    });

    let said = said_by(&mut applying(&installation, &files));

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    installation.assert_that_the_new_version_was_installed();
}

#[test]
fn the_copies_lie_in_a_new_folder_of_the_administrator() {
    let (installation, release) = installation_and_release("1.1.9");

    assert_eq!(applied(&installation, &release).status, 0);

    let [folder] = installation.copies().try_into().unwrap();
    let metadata = fs::symlink_metadata(&folder).unwrap();
    let administrator = &installation.computer.build.administrator;
    assert_eq!(metadata.uid(), administrator.user);
    assert_eq!(metadata.permissions().mode() & 0o7777, 0o700);
    assert_eq!(
        fs::read(folder.join(&release.asset().name)).unwrap(),
        release.file
    );
    assert_eq!(
        fs::read(folder.join("latest.json")).unwrap(),
        release.latest_json
    );
}

#[test]
fn the_record_holds_each_file_that_was_written_and_deleted() {
    let (installation, release) = installation_and_release("1.1.9");

    applied(&installation, &release);

    let [file, latest_json] = installation.files_of(&release);
    assert_eq!(
        installation.record(),
        [
            format!("vault 1.1.7 update --apply {file:?} {latest_json:?} (관리자: true)"),
            format!(
                "서명과 SHA-256 을 확인했습니다: 1.1.9 {}",
                release.asset().name
            ),
            format!("쓰기 {}", installation.computer.program.display()),
            "쓰기 extension/pages/popup.js".to_owned(),
            "지우기 extension/old".to_owned(),
            "쓰기 extension/manifest.json".to_owned(),
            "끝".to_owned(),
        ]
    );
}

#[test]
fn the_last_step_gets_nothing_of_the_environment_of_the_update() {
    let (installation, release) = installation_and_release_of_the_program(
        "#!/bin/sh\nif [ \"$1\" = part ]; then /usr/bin/env; exit 0; fi\necho 1.1.9\n",
    );
    let of_the_update = [
        "HOME",
        "SUDO_USER",
        "VAULT_BIN_DIR",
        "OF_THE_UPDATE",
        "PATH",
    ]
    .map(|variable| (variable, "/of-the-update"));

    let mut command = applying(&installation, &installation.files_of(&release));
    let said = said_by(command.envs(of_the_update));

    assert_eq!((said.status, said.error.as_str()), (0, ""), "{said:?}");
    let steps = installation.record().join("\n");
    assert!(steps.contains("PWD="), "{steps}");
    assert!(!steps.contains("/of-the-update"), "{steps}");
}

fn installation_and_release_of_the_program(program: &str) -> (Installation, Release) {
    let computer = Computer::with_a_build_without_a_source();
    let release = computer.release_with("1.1.9", &new_bundle_with(program).bytes());
    (Installation::on(computer), release)
}

#[test]
fn the_new_program_finishes_the_install_once_before_a_file_of_the_extension_is_written() {
    let (installation, release) = installation_and_release_of_the_program(
        "#!/bin/sh\necho \"told by $*\"\ncat \"${0%/*}/../vault/extension/manifest.json\"\n",
    );

    let said = applied(&installation, &release);

    let written = format!("쓰기 {}", installation.computer.program.display());
    let told = ["told by part install", "{\"version\":\"1.1.7\"}"];
    assert_eq!((said.status, said.error.as_str()), (0, ""));
    assert!(
        said.output.contains(&format!(
            "  {written}\n  {}\n  {}\n  확장: 파일 2개 쓰기",
            told[0], told[1]
        )),
        "{said:?}"
    );
    assert_eq!(
        installation.record()[2..6],
        [&written, told[0], told[1], "쓰기 extension/pages/popup.js"]
    );
}

#[test]
fn an_install_that_the_new_program_does_not_finish_ends_with_1_and_leaves_the_extension() {
    for (program, reason) in [
        (
            "#!/bin/sh\necho 'why it failed' >&2\nexit 1\n",
            "why it failed",
        ),
        ("#!/no/such/program\n", "시작하지 못해"),
    ] {
        let (installation, release) = installation_and_release_of_the_program(program);

        let said = applied(&installation, &release);

        assert_eq!((said.status, said.output.as_str()), (1, ""));
        for part in [
            reason,
            "설치 파일이나 scripts/install.sh 로 vault 를 다시 설치하세요",
        ] {
            assert!(said.error.contains(part), "{part} in {said:?}");
        }
        installation.assert_that_the_extension_is_as_it_was();
    }
}

#[test]
fn the_same_version_is_installed_and_a_build_without_one_takes_each() {
    for (installed, version) in [("1.1.7", "1.1.7"), ("dev", "1.1.9")] {
        let (mut installation, release) = installation_and_release(version);
        installation.computer.build.version = installed.to_owned();

        let said = applied(&installation, &release);

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{installed}");
        installation.assert_that_the_new_version_was_installed();
    }
}

#[test]
fn a_user_installs_into_no_place_of_the_system() {
    let (mut installation, release) = installation_and_release("1.1.9");
    installation.computer.build.administrator.user = 0;

    let said = applied(&installation, &release);

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    assert_eq!(
        said.error,
        "vault: 관리자 권한이 아닙니다. vault update install 이 관리자 확인 창으로 이 단계를 띄웁니다 (테스트로 실행하려면 VAULT_BIN_DIR 와 VAULT_EXT_DIR 를 지정)\n"
    );
    assert_eq!(installation.copies().len(), 0);
    installation.assert_that_nothing_was_installed();
}

fn apply_with_folders_of_the_environment(installation: &Installation, release: &Release) -> Said {
    let folder = &installation.world().folder;
    let temporary = folder.join("temporary");
    fs::create_dir_all(&temporary).unwrap();
    said_by(
        applying(installation, &installation.files_of(release))
            .env("TMPDIR", temporary)
            .env("VAULT_BIN_DIR", folder.join("other/bin"))
            .env("VAULT_EXT_DIR", folder.join("other/extension")),
    )
}

#[test]
fn an_administrator_installs_into_the_two_places_and_no_other_folders() {
    let (installation, release) = installation_and_release("1.1.9");

    let said = apply_with_folders_of_the_environment(&installation, &release);

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    installation.assert_that_the_new_version_was_installed();
    let folder = &installation.world().folder;
    assert!(!folder.join("other").exists());
    assert_eq!(names_in(&folder.join("temporary")), [""; 0]);
}

#[test]
fn a_user_installs_into_folders_of_the_environment() {
    let (mut installation, release) = installation_and_release("1.1.9");
    installation.computer.build.administrator.user = 0;

    let said = apply_with_folders_of_the_environment(&installation, &release);

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    installation.assert_that_nothing_was_installed();
    let other = installation.world().folder.join("other");
    assert_eq!(
        fs::read_to_string(other.join("bin/vault")).unwrap(),
        THE_NEW_PROGRAM
    );
    assert_eq!(
        texts_under(&other.join("extension"))
            .into_keys()
            .collect::<Vec<_>>(),
        ["manifest.json", "pages/popup.js"]
    );
    assert_eq!(names_in(&other), ["bin", "extension"]);
}

fn pack_with_tar(folder: &Path) -> Vec<u8> {
    let packed = folder.join("packed.tar.gz");
    let status = Command::new("/usr/bin/tar")
        .env("COPYFILE_DISABLE", "1")
        .arg("-czf")
        .arg(&packed)
        .arg("-C")
        .arg(folder)
        .args(["vault", "extension"])
        .status()
        .unwrap();
    assert!(status.success());
    fs::read(packed).unwrap()
}

#[test]
fn a_bundle_of_tar_of_macos_is_installed() {
    let computer = Computer::with_a_build_without_a_source();
    let folder = computer.world.folder.join("bundle");
    for (path, text) in [
        ("vault", THE_NEW_PROGRAM),
        ("extension/manifest.json", "{\"version\":\"1.1.9\"}"),
        ("extension/pages/popup.js", "new popup"),
    ] {
        let file = folder.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, text).unwrap();
    }
    let attribute = Command::new("/usr/bin/xattr")
        .args(["-w", "example.of-a-test", "value"])
        .arg(folder.join("vault"))
        .status()
        .unwrap();
    assert!(attribute.success());
    let release = computer.release_with("1.1.9", &pack_with_tar(&folder));
    let installation = Installation::on(computer);

    let said = applied(&installation, &release);

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    installation.assert_that_the_new_version_was_installed();
}
