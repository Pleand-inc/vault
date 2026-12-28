#![cfg(test)]

use crate::home_of_the_user::{parts_without_a_helper, Home};
use crate::support::{
    base64_of, code_of, set_mode, text_of, write_the_entries_of_the_vault_in, World,
    FIXTURE_OF_THE_VAULT, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
    VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use crate::written_program::write_a_program;
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use vault_key::agent;
use vault_key::client::{self, State};
use vault_key::escapes::hex_of;
use vault_key::hold;
use vault_key::vault_file::VaultKey;
use vault_key_code::code::base32_of;

const A_LOGIN_WITH_A_PASSKEY_AND_A_KEY: &str = r#"[{"id":"1","title":"first","url":"https://a.example/","username":"alice@example.com","password":"secret-1","passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"a.example","userHandle":"dXNlcg==","userName":"alice@example.com","privateKey":"cHJpdmF0ZSBrZXk=","addedAt":"2026-12-22T00:00:00.000Z"}},{"id":"2","title":"first","url":"https://localhost:1/","username":"","password":"the-value-of-first","kind":"key","scheme":"bearer"}]"#;

#[test]
fn a_right_code_runs_lock_and_then_hold_with_the_key_of_the_vault_on_its_input() {
    let world = World::new();
    world.write_an_enrollment(0, 0);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert!(text_of(&output.stdout).contains("키를 열었습니다"));
    assert!(text_of(&output.stdout).contains("vault key state"));
    assert_eq!(
        world.started(),
        [
            format!("part lock {}", world.vault_file.display()),
            format!("part hold {}", world.vault_file.display()),
        ]
    );
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
    );
}

#[test]
fn the_built_program_opens_the_keys_of_the_user_when_they_are_closed_and_when_they_are_open() {
    let home = Home::with_a_vault();
    let world = World::with_the_built_program_for(&home);
    world.write_an_enrollment(0, 0);

    for step in [STEP_100, STEP_100 + 1] {
        let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, step));

        assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
        assert!(home.keys_are_open());
        assert_eq!(home.status_of_a_run().unwrap(), 0);
    }
}

#[test]
fn a_code_opens_a_key_of_an_enrolled_vault_that_holds_a_login_with_a_passkey() {
    let home = Home::with_a_vault();
    fs::copy(FIXTURE_OF_THE_VAULT, &home.vault_file).unwrap();
    write_the_entries_of_the_vault_in(
        home.vault_file.to_str().unwrap(),
        A_LOGIN_WITH_A_PASSKEY_AND_A_KEY,
    );
    let world = World::with_the_built_program_for(&home);
    let enrolled = world.enroll_at(SECONDS_IN_THE_STEP_100);
    assert_eq!(
        enrolled.status.code(),
        Some(0),
        "{}",
        text_of(&enrolled.stderr)
    );
    assert!(!home.has_a_process_that_holds_the_keys());

    let opened = world.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

    assert_eq!(opened.status.code(), Some(0), "{}", text_of(&opened.stderr));
    assert_eq!(home.status_of_a_run().unwrap(), 0);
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
    let Ok(State::Open {
        window: Some(window),
        ..
    }) = client::state(&home.places().socket)
    else {
        panic!("the keys are not open");
    };
    UNIX_EPOCH + Duration::from_secs(window.unix_time)
}

#[test]
fn a_right_code_ends_a_process_of_400_minutes_and_opens_the_keys_for_more_than_470_minutes() {
    let home = Home::with_a_vault();
    let world = World::with_the_built_program_for(&home);
    world.write_an_enrollment(0, 0);
    let now = SystemTime::now();
    let before = process_that_opened_the_keys_of(&home, now - Duration::from_mins(400));
    let in_470_minutes = now + Duration::from_mins(470);
    assert!(end_of_the_window(&home) < in_470_minutes);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    before.join().unwrap();
    assert!(end_of_the_window(&home) > in_470_minutes);
    assert_eq!(home.status_of_a_run().unwrap(), 0);
}

#[test]
fn when_the_vault_file_is_gone_open_gives_the_message_of_hold_and_the_code_stays_used() {
    let home = Home::with_a_vault();
    let world = World::with_the_built_program_for(&home);
    world.write_an_enrollment(0, 0);
    fs::remove_file(&home.vault_file).unwrap();
    let code = code_of(SECRET, STEP_100);

    let first = world.open_at(SECONDS_IN_THE_STEP_100, &code);
    let second = world.open_at(SECONDS_IN_THE_STEP_100, &code);

    assert_eq!(first.status.code(), Some(1));
    assert!(
        text_of(&first.stderr).contains(
            "vault-key-code part hold 가 키를 열지 못했습니다: 키를 열지 못했습니다. 금고 파일을 읽지 못했습니다"
        ),
        "{}",
        text_of(&first.stderr)
    );
    assert!(!home.has_a_process_that_holds_the_keys());
    assert_eq!(second.status.code(), Some(1));
    assert!(text_of(&second.stderr).contains("이미 쓴 코드입니다"));
}

#[test]
fn when_lock_fails_open_gives_its_reason_starts_no_hold_and_the_code_stays_used() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    write_a_program(&world.program, "echo 'lock refused' >&2\nexit 1");
    let code = code_of(SECRET, STEP_100);

    let first = world.open_at(SECONDS_IN_THE_STEP_100, &code);
    let second = world.open_at(SECONDS_IN_THE_STEP_100, &code);

    assert_eq!(first.status.code(), Some(1));
    assert!(text_of(&first.stderr)
        .contains("열려 있던 키를 vault key lock 으로 닫지 못했습니다: lock refused"));
    assert_eq!(world.log_of("sudo.log").matches("args:").count(), 1);
    assert_eq!(second.status.code(), Some(1));
    assert!(text_of(&second.stderr).contains("이미 쓴 코드입니다"));
}

#[test]
fn open_still_waits_for_a_hold_that_answers_or_ends_after_30_seconds() {
    let status_after_the_silence_of = |world: &World| {
        world.write_an_enrollment(0, 0);
        fs::write(world.path_of("seconds-before-the-answer-of-hold"), "31").unwrap();
        let started_at = Instant::now();
        let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));
        assert!(started_at.elapsed() > Duration::from_secs(30));
        output.status.code()
    };
    let answering = World::new();
    let refusing = World::new();
    refusing.make_hold_refuse();

    let statuses = thread::scope(|scope| {
        [&answering, &refusing]
            .map(|world| scope.spawn(|| status_after_the_silence_of(world)))
            .map(|status| status.join().unwrap())
    });

    assert_eq!(statuses, [Some(0), Some(1)]);
}

#[test]
fn an_enrollment_that_an_earlier_install_wrote_opens_the_keys() {
    let home = Home::with_a_vault();
    let world = World::with_the_built_program_for(&home);
    let places = world.places();
    fs::create_dir(&places.enrollment_folder).unwrap();
    fs::write(&places.lock, "").unwrap();
    fs::write(
        places.enrollment_file,
        format!(
            r#"{{"user":501,"vaultFile":"{}","vaultId":"the id of the vault","vaultKey":{VAULT_KEY_OF_A_WRITTEN_ENROLLMENT:?},"secret":{SECRET:?},"lastStep":0,"wrongCodes":0}}"#,
            home.vault_file.display()
        ),
    )
    .unwrap();

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert!(home.keys_are_open());
}

#[test]
fn when_the_step_cannot_be_written_open_starts_nothing() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    set_mode(&world.places().enrollment_file, 0o400);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("등록 파일을 쓰지 못했습니다"));
    assert_eq!(world.started(), Vec::<String>::new());
    assert_eq!(world.log_of("sudo.log"), "");
}

#[test]
fn programs_of_the_vault_in_other_folders_and_a_vault_key_beside_it_are_not_started() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let another_started = world.path_of("another-program-started");
    let put_another = |program: &Path| {
        write_a_program(program, &format!("touch '{}'", another_started.display()));
    };
    put_another(&world.code_folder.join("vault-key"));
    let mut folders = Vec::new();
    for name in ["first-in-the-path", "folder-of-vault"] {
        let folder = world.path_of(name);
        fs::create_dir(&folder).unwrap();
        for program in ["vault-key", "vault-key-code"] {
            put_another(&folder.join(program));
        }
        folders.push(folder.display().to_string());
    }
    let path = format!("{}:{}", folders.join(":"), std::env::var("PATH").unwrap());

    let output = world
        .command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        )
        .env("PATH", path)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.started().len(), 2);
    assert!(!another_started.exists());
}

#[test]
fn sudo_starts_lock_and_hold_as_the_enrolled_user_and_nothing_given_holds_a_secret() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);
    let input = world.path_of("input-of-open");
    fs::write(&input, "a line of the test\n").unwrap();

    let output = world
        .command(SECONDS_IN_THE_STEP_100, &["open", &code])
        .env(
            "SUDO_COMMAND",
            format!("{} open {code}", world.program.display()),
        )
        .stdin(File::open(input).unwrap())
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.log_of("input-of-lock"), "");
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
    );
    let sudo = world.log_of("sudo.log");
    for words in ["part lock", "part hold"] {
        assert!(sudo.contains(&format!(
            "args: -n -H -u #501 VAULT_FILE={} {} {words}\n",
            world.vault_file.display(),
            world.program.display()
        )));
    }
    let parts = world.log_of("parts.log");
    assert!(parts.contains(&format!("env: VAULT_FILE={}\n", world.vault_file.display())));
    for given in [sudo, parts] {
        for secret in [
            base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            base32_of(SECRET),
            base64_of(SECRET),
            hex_of(SECRET),
            String::from_utf8_lossy(SECRET).into_owned(),
            code.clone(),
        ] {
            assert!(!given.contains(&secret), "{secret} was given");
        }
    }
}

#[test]
fn a_program_that_reads_what_open_writes_reaches_the_end_while_hold_goes_on() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    fs::write(world.path_of("seconds-of-hold"), "60").unwrap();

    let mut open = world
        .command(
            SECONDS_IN_THE_STEP_100,
            &["open", &code_of(SECRET, STEP_100)],
        )
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut written = String::new();
    open.stdout
        .take()
        .unwrap()
        .read_to_string(&mut written)
        .unwrap();
    open.stderr
        .take()
        .unwrap()
        .read_to_string(&mut written)
        .unwrap();
    let status = open.wait().unwrap();
    let hold = fs::read_to_string(world.path_of("hold.pid")).unwrap();
    let hold_goes_on = Command::new("/bin/kill")
        .args(["-0", hold.trim()])
        .status()
        .unwrap()
        .success();
    Command::new("/bin/kill").arg(hold.trim()).status().unwrap();

    assert_eq!(status.code(), Some(0), "{written}");
    assert!(hold_goes_on);
}
