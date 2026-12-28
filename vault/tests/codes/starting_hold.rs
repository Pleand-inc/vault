#![cfg(test)]

use crate::code::base32_of;
use crate::home_of_the_user::{parts_without_a_helper, Home};
use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, base64_of, code_of, started_by_a_shell_after, text_of,
    write_entries_sealed_with, FIXTURE_OF_ANOTHER_VAULT, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
    VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use crate::written_program::write_a_program;
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use std::process::Command;
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use vault_key::agent;
use vault_key::client::State;
use vault_key::escapes::hex_of;
use vault_key::hold;
use vault_key::places::places;
use vault_key::vault_file::VaultKey;

const A_LOGIN_WITH_A_PASSKEY_AND_A_KEY: &str = r#"[{"id":"1","title":"first","url":"https://a.example/","username":"alice@example.com","password":"secret-1","passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"a.example","userHandle":"dXNlcg==","userName":"alice@example.com","privateKey":"cHJpdmF0ZSBrZXk=","addedAt":"2026-12-22T00:00:00.000Z"}},{"id":"2","title":"first","url":"https://localhost:1/","username":"","password":"the-value-of-first","kind":"key","scheme":"bearer"}]"#;
const USED: &str = "이미 쓴 코드입니다";

fn mac_enrolled_with_the_vault_of(home: &Home) -> Mac {
    let mac = Mac::whose_parts_are_those_of_vault_for(home);
    mac.write_an_enrollment(0, 0);
    mac
}

#[test]
fn a_right_code_runs_lock_and_then_hold_with_the_key_of_the_vault_on_its_input() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_ended_with(0, &output);
    for said in ["키를 열었습니다", "vault key state"] {
        assert!(text_of(&output.stdout).contains(said), "{said}");
    }
    assert_eq!(mac.started(), mac.lock_and_hold());
    assert_eq!(
        mac.key_given_to_hold(),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
    );
}

#[test]
fn a_right_code_opens_the_keys_of_the_user_when_they_are_closed_and_when_they_are_open() {
    let home = Home::with_a_vault();
    write_entries_sealed_with(
        &VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
        &home.vault_file,
        A_LOGIN_WITH_A_PASSKEY_AND_A_KEY,
    );
    let mac = mac_enrolled_with_the_vault_of(&home);

    for step in [STEP_100, STEP_100 + 1] {
        let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_ended_with(0, &output);
        end_of_the_window(&home);
        home.assert_a_run_starts_with_no_presence();
    }
}

#[test]
fn a_right_code_opens_the_keys_from_a_folder_that_cannot_be_read() {
    let home = Home::with_a_vault();
    let mac = mac_enrolled_with_the_vault_of(&home);
    let closed = mac.path_of("closed");
    fs::create_dir(&closed).unwrap();
    let open = mac.command(
        SECONDS_IN_THE_STEP_100,
        &["open", &code_of(SECRET, STEP_100)],
    );

    let output = started_by_a_shell_after("/bin/chmod 000 .", &open)
        .current_dir(&closed)
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    home.assert_a_run_starts_with_no_presence();
}

#[test]
fn a_right_code_opens_the_enrolled_vault_after_vault_file_use_named_another_one() {
    let home = Home::with_a_vault();
    let mac = mac_enrolled_with_the_vault_of(&home);
    let another = home.folder.join("another-vault.json");
    fs::copy(FIXTURE_OF_ANOTHER_VAULT, &another).unwrap();
    let named = Command::new(&mac.vault)
        .args(["file", "use"])
        .arg(&another)
        .env("HOME", &home.folder)
        .output()
        .unwrap();
    assert_ended_with(0, &named);
    assert_eq!(places(&home.folder, None).unwrap().vault_file, another);

    let output = mac
        .command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        )
        .env("HOME", &home.folder)
        .env_remove("VAULT_FILE")
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    let [_lock, hold] = mac.lock_and_hold();
    let sudo = mac.log_of("sudo.log");
    assert!(sudo.lines().any(|line| line.ends_with(&hold)), "{hold}");
    home.assert_a_run_starts_with_no_presence();
}

fn process_that_opened_the_keys_of(home: &Home, opened_at: SystemTime) -> JoinHandle<()> {
    let places = home.places();
    let listener = agent::listener_at(&places.socket).unwrap().unwrap();
    let parts_at_the_opening = parts_without_a_helper(home.places(), move || opened_at);
    let key = VaultKey::from_bytes(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT).unwrap();
    let open = hold::opened_by(&key, &parts_at_the_opening).unwrap();
    thread::spawn(move || {
        let parts = parts_without_a_helper(places, SystemTime::now);
        agent::hold(&listener, open, &parts).unwrap();
    })
}

fn end_of_the_window(home: &Home) -> SystemTime {
    let State::Open {
        window: Some(window),
        ..
    } = home.state_of_the_keys()
    else {
        panic!("the keys are not open");
    };
    UNIX_EPOCH + Duration::from_secs(window.unix_time)
}

#[test]
fn a_right_code_ends_a_process_of_400_minutes_and_opens_the_keys_for_more_than_470_minutes() {
    let home = Home::with_a_vault();
    let mac = mac_enrolled_with_the_vault_of(&home);
    let now = SystemTime::now();
    let before = process_that_opened_the_keys_of(&home, now - Duration::from_mins(400));
    let in_470_minutes = now + Duration::from_mins(470);
    assert!(end_of_the_window(&home) < in_470_minutes);

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_ended_with(0, &output);
    before.join().unwrap();
    assert!(end_of_the_window(&home) > in_470_minutes);
    home.assert_a_run_starts_with_no_presence();
}

#[test]
fn when_the_vault_file_is_gone_open_gives_the_message_of_hold_and_the_code_stays_used() {
    let home = Home::with_a_vault();
    let mac = mac_enrolled_with_the_vault_of(&home);
    fs::remove_file(&home.vault_file).unwrap();
    let code = code_of(SECRET, STEP_100);

    let first = mac.open_at(SECONDS_IN_THE_STEP_100, &code);
    let second = mac.open_at(SECONDS_IN_THE_STEP_100, &code);

    assert_refused_with(
        "키를 쥘 vault 프로세스가 키를 열지 못했습니다: 키를 열지 못했습니다. 금고 파일을 읽지 못했습니다",
        &first,
    );
    assert!(!home.has_a_process_that_holds_the_keys());
    assert_refused_with(USED, &second);
}

#[test]
fn when_lock_fails_open_gives_its_reason_starts_no_hold_and_the_code_stays_used() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    mac.makes_it_refuse("lock");
    let code = code_of(SECRET, STEP_100);

    let first = mac.open_at(SECONDS_IN_THE_STEP_100, &code);
    let second = mac.open_at(SECONDS_IN_THE_STEP_100, &code);

    assert_refused_with(
        "열려 있던 키를 vault key lock 으로 닫지 못했습니다: lock refused",
        &first,
    );
    assert_eq!(mac.started(), ["part lock"]);
    assert_refused_with(USED, &second);
}

#[test]
fn open_still_waits_for_a_hold_that_answers_or_ends_after_30_seconds() {
    let status_after_the_silence_of = |mac: &Mac| {
        mac.write_an_enrollment(0, 0);
        fs::write(mac.path_of("seconds-before-the-answer-of-hold"), "31").unwrap();
        let started_at = Instant::now();
        let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));
        assert!(started_at.elapsed() > Duration::from_secs(30));
        output.status.code()
    };
    let answering = Mac::new();
    let refusing = Mac::new();
    refusing.makes_it_refuse("hold");

    let statuses = thread::scope(|scope| {
        [&answering, &refusing]
            .map(|mac| scope.spawn(|| status_after_the_silence_of(mac)))
            .map(|status| status.join().unwrap())
    });

    assert_eq!(statuses, [Some(0), Some(1)]);
}

#[test]
fn an_enrollment_that_an_earlier_install_wrote_opens_the_keys() {
    let home = Home::with_a_vault();
    let mac = Mac::whose_parts_are_those_of_vault_for(&home);
    fs::create_dir(mac.enrollment_folder()).unwrap();
    fs::write(mac.lock(), "").unwrap();
    fs::write(
        mac.enrollment_file(),
        format!(
            r#"{{"user":501,"vaultFile":"{}","vaultId":"the id of the vault","vaultKey":{VAULT_KEY_OF_A_WRITTEN_ENROLLMENT:?},"secret":{SECRET:?},"lastStep":0,"wrongCodes":0}}"#,
            home.vault_file.display()
        ),
    )
    .unwrap();

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_ended_with(0, &output);
    end_of_the_window(&home);
}

#[test]
fn when_the_step_cannot_be_written_open_starts_nothing() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let in_the_way = mac.enrollment_folder().join("enrollment.json.new");
    fs::create_dir(in_the_way).unwrap();

    let output = mac.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_refused_with("등록 파일을 쓰지 못했습니다", &output);
    assert!(mac.has_started_no_part());
}

#[test]
fn programs_of_the_vault_in_other_folders_and_beside_vault_are_not_started() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let another_started = mac.path_of("another-program-started");
    let put_others = |folder: &Path, names: &[&str]| {
        for name in names {
            write_a_program(
                &folder.join(name),
                &format!("touch '{}'", another_started.display()),
            );
        }
    };
    let first_in_the_path = mac.path_of("first-in-the-path");
    fs::create_dir(&first_in_the_path).unwrap();
    put_others(
        &first_in_the_path,
        &["vault", "vault-key-code", "vault-key"],
    );
    for folder in [mac.vault.parent().unwrap(), &mac.code_folder] {
        put_others(folder, &["vault-key-code", "vault-key"]);
    }

    let output = mac
        .command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        )
        .env(
            "PATH",
            format!("{}:/usr/bin:/bin", first_in_the_path.display()),
        )
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    assert_eq!(mac.started(), mac.lock_and_hold());
    assert!(!another_started.exists());
}

fn variables_beside_those_of_a_shell(log: &str) -> Vec<&str> {
    log.lines()
        .filter_map(|line| line.strip_prefix("env: "))
        .filter_map(|variable| variable.split_once('='))
        .map(|(name, _)| name)
        .filter(|name| !["PWD", "OLDPWD", "SHLVL", "_", "__CF_USER_TEXT_ENCODING"].contains(name))
        .collect()
}

#[test]
fn sudo_starts_lock_and_hold_as_the_enrolled_user_and_nothing_given_holds_a_secret() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    let input = mac.path_of("input-of-open");
    fs::write(&input, "a line of the test\n").unwrap();

    let output = mac
        .command(SECONDS_IN_THE_STEP_100, &["open", &code])
        .env("VAULT_FILE", "/another/vault.json")
        .env(
            "SUDO_COMMAND",
            format!("{} part code open {code}", mac.vault.display()),
        )
        .stdin(File::open(input).unwrap())
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    assert_eq!(mac.log_of("input-of-lock"), "");
    assert_eq!(
        mac.key_given_to_hold(),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
    );
    let sudo = mac.log_of("sudo.log");
    let words: Vec<&str> = sudo
        .lines()
        .filter_map(|line| line.strip_prefix("args: "))
        .collect();
    assert_eq!(
        words,
        mac.lock_and_hold()
            .map(|part| format!("-n -H -u #501 {} {part}", mac.vault.display()))
    );
    let variables = variables_beside_those_of_a_shell(&sudo);
    assert!(variables.is_empty(), "{variables:?}");
    for given in [sudo, mac.log_of("environment-of-the-parts")] {
        for secret in [
            base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            base32_of(SECRET),
            base64_of(SECRET),
            hex_of(SECRET),
            text_of(SECRET),
            code.clone(),
        ] {
            assert!(!given.contains(&secret), "{secret} was given");
        }
    }
}

#[test]
fn a_program_that_reads_what_open_writes_reaches_the_end_while_hold_goes_on() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 0);
    fs::write(mac.path_of("seconds-of-hold"), "60").unwrap();

    let mut open = mac
        .command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        )
        .spawn()
        .unwrap();
    let mut written = String::new();
    let mut output = open.stdout.take().unwrap();
    output.read_to_string(&mut written).unwrap();
    let mut errors = open.stderr.take().unwrap();
    errors.read_to_string(&mut written).unwrap();
    let status = open.wait().unwrap();
    let hold = mac.log_of("hold.pid");
    let kill = |words: &[&str]| Command::new("/bin/kill").args(words).status().unwrap();
    let hold_goes_on = kill(&["-0", hold.trim()]).success();
    kill(&[hold.trim()]);

    assert_eq!(status.code(), Some(0), "{written}");
    assert!(hold_goes_on);
}
