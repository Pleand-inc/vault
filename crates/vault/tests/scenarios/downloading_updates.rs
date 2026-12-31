#![cfg(test)]

use crate::computer::{Computer, Release, LATEST_JSON};
use crate::servers::{silent_listener, Answer, Server};
use crate::support::fields_in;
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::path::PathBuf;
use std::time::{Duration, Instant, SystemTime};
use vault_update::manifest::platform_of_this_program;

const INSTALL: &[&str] = &["update", "install", "--yes"];
const APPLY: &str = r#"{"type":"update-apply"}"#;

fn computer_with_a_release() -> (Server, Computer, Release) {
    let server = Server::that_answers(|_| Answer::of(404));
    let computer = Computer::with_the_source(&server);
    let release = computer.release("1.1.9");
    server.now_answers(release.answers());
    (server, computer, release)
}

fn reason_for_both(computer: &Computer) -> String {
    let said = computer.said(INSTALL);
    assert_eq!(said.status, 1, "{said:?}");
    let reason = said
        .error
        .strip_prefix("vault: ")
        .and_then(|reason| reason.strip_suffix('\n'))
        .unwrap();

    let answer = fields_in(&computer.host().ask_for_the_text(APPLY));
    assert_eq!(
        answer,
        BTreeMap::from([
            ("ok".to_owned(), "false".to_owned()),
            ("error".to_owned(), "\"update\"".to_owned()),
            ("message".to_owned(), serde_json::to_string(reason).unwrap()),
        ])
    );
    reason.to_owned()
}

#[test]
fn a_file_that_is_not_the_signed_one_is_not_kept() {
    let (server, computer, release) = computer_with_a_release();
    let name = &release.asset().name;
    let length = release.file.len();
    let mut changed = release.file.clone();
    changed[3] ^= 1;
    let shorter = &release.file[1..];
    let longer = [release.file.as_slice(), b"!"].concat();
    for (file, reason) in [
        (
            Answer::with(changed),
            format!("{name} 의 SHA-256 이 서명된 매니페스트와 다릅니다"),
        ),
        (
            Answer::with(shorter),
            format!(
                "{name} 의 크기가 서명된 매니페스트와 다릅니다 ({} ≠ {length}바이트)",
                length - 1
            ),
        ),
        (
            Answer {
                bytes_that_never_come: 10,
                ..Answer::with(longer)
            },
            format!("{name} 을 받다가 끊겼습니다: {name} 이 서명된 매니페스트의 크기보다 큽니다"),
        ),
    ] {
        server.now_answers(release.answers_with(file));

        assert_eq!(reason_for_both(&computer), reason);
        assert_eq!(computer.downloads().len(), 0);
    }
}

#[test]
fn a_platform_without_a_file_downloads_nothing() {
    let (server, computer, release) = computer_with_a_release();
    let mut manifest = release.manifest;
    let (_platform, asset) = manifest.assets.pop_first().unwrap();
    manifest.assets.insert("plan9-mips".to_owned(), asset);
    let latest_json = manifest.signed(&computer.key).unwrap();
    server.now_answers(move |_| Answer::with(latest_json.clone()));

    let reason = reason_for_both(&computer);

    assert!(reason.contains(&platform_of_this_program()), "{reason}");
    assert!(server.paths().iter().all(|path| path == LATEST_JSON));
    assert_eq!(computer.downloads().len(), 0);
}

#[test]
fn a_download_that_stops_in_the_middle_is_given_up() {
    let (server, mut computer, release) = computer_with_a_release();
    computer.build.times.of_a_download = Duration::from_secs(2);
    server.now_answers(release.answers_with(Answer {
        bytes_that_never_come: 5,
        ..Answer::with(&release.file[5..])
    }));
    let start = Instant::now();

    let reason = reason_for_both(&computer);

    let name = &release.asset().name;
    let sentence = format!("{name} 을 받다가 끊겼습니다: ");
    assert!(reason.starts_with(&sentence), "{reason}");
    let both = start.elapsed();
    assert!((4..30).contains(&both.as_secs()), "{both:?}");
    assert_eq!(computer.downloads().len(), 0);
}

fn folder_of_a_download(computer: &Computer, minutes: u64) -> PathBuf {
    let folder = computer
        .folder_of_the_downloads()
        .join(format!("of-{minutes}-minutes-ago"));
    fs::create_dir_all(&folder).unwrap();
    fs::write(folder.join("vault.tar.gz"), "a file").unwrap();
    let moment = SystemTime::now() - Duration::from_mins(minutes);
    set_the_time_of(&folder, moment);
    folder
}

#[cfg(unix)]
fn set_the_time_of(folder: &PathBuf, moment: SystemTime) {
    File::open(folder).unwrap().set_modified(moment).unwrap();
}

#[cfg(windows)]
fn set_the_time_of(folder: &PathBuf, moment: SystemTime) {
    use std::os::windows::fs::OpenOptionsExt;
    const WRITES_THE_ATTRIBUTES: u32 = 0x0100;
    const OPENS_A_FOLDER: u32 = 0x0200_0000;
    File::options()
        .access_mode(WRITES_THE_ATTRIBUTES)
        .custom_flags(OPENS_A_FOLDER)
        .open(folder)
        .unwrap()
        .set_modified(moment)
        .unwrap();
}

#[test]
fn a_download_clears_away_the_ones_that_are_older_than_an_hour() {
    let (_server, computer, _release) = computer_with_a_release();
    let older = folder_of_a_download(&computer, 61);
    let younger = folder_of_a_download(&computer, 10);

    computer.said(INSTALL);

    assert!(!older.exists());
    assert!(younger.join("vault.tar.gz").is_file());
}

#[cfg(not(any(target_os = "macos", windows)))]
#[test]
fn a_system_without_an_install_of_updates_says_so() {
    let (_server, computer, _release) = computer_with_a_release();

    assert_eq!(
        reason_for_both(&computer),
        "이 운영체제에서는 자동 업데이트를 지원하지 않습니다"
    );
}

#[cfg(any(target_os = "macos", windows))]
#[test]
fn a_program_of_the_user_is_not_started_as_an_administrator() {
    let (_server, computer, _release) = computer_with_a_release();

    let reason = reason_for_both(&computer);

    let program = computer.program.canonicalize().unwrap();
    let program = program.to_str().unwrap().trim_start_matches(r"\\?\");
    let start = format!("관리자 권한으로 실행할 {program} 이(가) ");
    assert!(reason.starts_with(&start), "{reason}");
}

#[test]
fn a_host_installs_nothing_when_there_is_nothing_newer() {
    let (server, computer, _release) = computer_with_a_release();
    server.now_answers(computer.release("1.1.7").answers());

    assert_eq!(
        computer.host().ask_for_the_text(APPLY),
        r#"{"ok":false,"error":"update","message":"이미 최신 버전입니다 (1.1.7)"}"#
    );
}

#[test]
fn a_host_gives_the_reason_of_a_source_that_does_not_answer() {
    let listener = silent_listener();
    let mut computer = Computer::with_a_build_without_a_source();
    computer.build.default_source = Some(format!("https://{}/", listener.local_addr().unwrap()));
    computer.build.times.of_a_check = Duration::from_secs(1);
    let check = computer.said(INSTALL);
    let (_, reason) = check.output.split_once("오류: ").unwrap();

    let answer = fields_in(&computer.host().ask_for_the_text(APPLY));

    assert_eq!(answer["error"], "\"update\"");
    assert_eq!(
        answer["message"],
        serde_json::to_string(reason.trim_end()).unwrap()
    );
}

#[test]
fn a_manifest_of_a_later_release_is_taken() {
    let (server, computer, release) = computer_with_a_release();
    let asset = release.asset();
    let platform = platform_of_this_program();
    let asset = format!(
        r#"{{"name":"{}","sha256":"{}","size":{},"later":[1]}}"#,
        asset.name, asset.sha256, asset.size
    );
    let latest_json = computer.signed(&format!(
        r#"{{"version":"1.1.9","publishedAt":"2026-12-24T00:00:00Z","channel":"later","assets":{{"{platform}":{asset},"windows-arm64":{asset}}}}}"#
    ));
    let with_a_further_field =
        String::from_utf8(latest_json)
            .unwrap()
            .replacen('{', r#"{"keyId":"later","#, 1);
    let release = Release {
        latest_json: with_a_further_field.into_bytes(),
        ..release
    };
    server.now_answers(release.answers());

    let said = computer.said(INSTALL);

    assert!(
        said.output.contains("최신 버전: 1.1.9 (업데이트 있음)\n"),
        "{said:?}"
    );
    let downloaded = format!(
        "내려받고 서명과 SHA-256 을 확인했습니다: {}\n",
        release.asset().name
    );
    assert!(said.output.contains(&downloaded), "{said:?}");
}
