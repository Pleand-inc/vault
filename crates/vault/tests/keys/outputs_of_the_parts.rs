#![cfg(test)]

use crate::asking_device::{asking_device, presence_of_the_tests};
use crate::asking_of_a_run::Mac;
use crate::commands::{command_of_the_part, error_of, output_of_the_part, text_of, vault_key};
use crate::device_that_answers::{answer_with_the_login_at, LINE_WITH_THE_LOGIN, PAGE};
use crate::home::Home;
use crate::process_of_the_keys::when;
use crate::standing::write_the_settings;
use crate::starting_a_hold::{line_of, KEY_OF_ANOTHER_VAULT};
use crate::world::{parts_of_8_characters, value_of, PASSWORD, RECOVERY_KEY};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io::Write;
use std::process::{Child, ChildStdin, Output, Stdio};
use vault_key::enclave::HelperProgram;
use vault_key::enroll::enroll;
use vault_key::escapes::hex_of;
use vault_key::sealed::seal;

fn assert_holds_no_part_of_a_secret(home: &Home, outputs: &[Output]) {
    let secrets = [
        STANDARD.encode(home.world.vault_key),
        hex_of(&home.world.vault_key),
        line_of(&KEY_OF_ANOTHER_VAULT),
        value_of("first"),
        PASSWORD.to_owned(),
        RECOVERY_KEY.to_owned(),
    ];
    for output in outputs {
        let written = format!("{}{}", text_of(&output.stdout), error_of(output));
        for part in secrets.iter().flat_map(|text| parts_of_8_characters(text)) {
            assert!(!written.contains(&part), "{written}");
        }
    }
}

fn started_with(home: &Home, words: &[&str], input: &str) -> (Child, ChildStdin) {
    let mut part = command_of_the_part(home, words)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let mut stdin = part.stdin.take().unwrap();
    stdin.write_all(input.as_bytes()).unwrap();
    (part, stdin)
}

fn output_of_the_part_with(home: &Home, words: &[&str], input: &str) -> Output {
    let (part, stdin) = started_with(home, words, input);
    drop(stdin);
    part.wait_with_output().unwrap()
}

fn output_of_an_asking_that_is_given_its_login(mac: &Mac) -> Output {
    let page = format!("{{\"page\":\"{PAGE}\"}}\n");
    let (asking, _stays_open) = started_with(&mac.home, &["login", "ask"], &page);
    mac.server.until_an_approval_of(&[PAGE]);
    mac.server
        .with(|kept| kept.answer_with(&answer_with_the_login_at(PAGE)));
    asking.wait_with_output().unwrap()
}

fn let_the_keys_of_the_fixture_wait(home: &Home) {
    let device = asking_device();
    let key = format!(
        r#"{{"key":"{}","publicKey":"{}"}}"#,
        device.private_key, device.encryption_public_key
    );
    fs::write(
        home.places().of_the_first_account.waiting_keys_file,
        format!(r#"{{"encryption":{key},"signature":{key}}}"#),
    )
    .unwrap();
}

fn outputs_of_the_process_that_opens_the_keys_for_a_run_and_of_its_lock(
    home: &Home,
) -> [Output; 2] {
    assert_eq!(vault_key(home, &["lock"]).status.code(), Some(0));
    when(|| !home.has_a_process_that_holds_the_keys());
    let mut holding = command_of_the_part(home, &["agent"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    when(|| home.has_a_process_that_holds_the_keys());
    let run = vault_key(
        home,
        &["run", "first", "ADDRESS", "TOKEN", "--", "/usr/bin/true"],
    );
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(holding.try_wait().unwrap().is_none());
    let locked = output_of_the_part(home, &["lock"]);
    [holding.wait_with_output().unwrap(), locked]
}

fn outputs_of_a_hold_and_of_its_lock(home: &Home) -> [Output; 2] {
    let vault_file = home.places().vault_file.display().to_string();
    let line = line_of(&home.world.vault_key);
    let (holding, _stays_open) = started_with(home, &["hold", &vault_file], &line);
    when(|| home.keys_are_open());
    let locked = output_of_the_part(home, &["lock"]);
    [holding.wait_with_output().unwrap(), locked]
}

fn outputs_of_holds_that_fail(home: &Home) -> [Output; 3] {
    let line = line_of(&home.world.vault_key);
    let with_another_key = home.output_of_a_hold_with(&line_of(&KEY_OF_ANOTHER_VAULT));
    let with_a_shortened_key = home.output_of_a_hold_with(&line.replace('=', ""));
    write_the_settings(home, r#"{"keyMinutes":0}"#);
    let without_a_window = home.output_of_a_hold_with(&line);
    [with_another_key, with_a_shortened_key, without_a_window]
}

#[test]
fn no_part_that_does_its_work_prints_a_part_of_a_secret() {
    let mac = Mac::new();
    let home = &mac.home;
    let helper = HelperProgram {
        program: presence_of_the_tests(),
        words: Vec::new(),
    };
    enroll(&home.places(), &helper, &|_prompt| Ok(PASSWORD.to_owned())).unwrap();
    let device = asking_device();

    let login = output_of_an_asking_that_is_given_its_login(&mac);
    let of_the_device = |act: &str, input: &str| {
        let output = output_of_the_part_with(home, &["asking-device", act], input);
        assert_eq!(output.status.code(), Some(0), "{act}: {output:?}");
        output
    };
    let status = of_the_device("status", "");
    let keys = of_the_device("keys", "");
    let_the_keys_of_the_fixture_wait(home);
    let connected = of_the_device(
        "connect",
        &format!(
            r#"{{"server":"https://vault.company.example","person":"{}","device":"{}","questionKey":"{}"}}"#,
            device.person, device.device, device.question_key
        ),
    );
    let copy = seal(
        &home.world.vault_key,
        value_of("first").as_bytes(),
        "a copy",
    );
    let followed = of_the_device(
        "settings",
        &format!(
            r#"{{"device":"{}","settings":{}}}"#,
            device.device,
            serde_json::to_string(&copy.unwrap()).unwrap()
        ),
    );
    let forgotten = of_the_device("forget", &format!(r#"{{"device":"{}"}}"#, device.device));
    assert!(!home.connection_file().exists());
    let of_a_presence = outputs_of_the_process_that_opens_the_keys_for_a_run_and_of_its_lock(home);
    let of_a_hold = outputs_of_a_hold_and_of_its_lock(home);

    assert_eq!(login.status.code(), Some(0));
    assert!(text_of(&login.stdout).contains(LINE_WITH_THE_LOGIN));
    assert!(text_of(&status.stdout).contains(&device.device));
    assert!(text_of(&keys.stdout).contains("ublicKey"));
    for output in of_a_presence.iter().chain(&of_a_hold) {
        assert_eq!(output.status.code(), Some(0), "{output:?}");
    }
    assert_holds_no_part_of_a_secret(home, &[login, status, keys]);
    assert_holds_no_part_of_a_secret(home, &[connected, followed, forgotten]);
    assert_holds_no_part_of_a_secret(home, &of_a_presence);
    assert_holds_no_part_of_a_secret(home, &of_a_hold);
}

#[test]
fn no_part_that_fails_prints_a_part_of_a_secret() {
    let mac = Mac::new();
    let home = &mac.home;
    let no_json = format!("{} {}", value_of("first"), PASSWORD);

    let of_the_holds = outputs_of_holds_that_fail(home);
    let of_no_json = output_of_the_part_with(home, &["asking-device", "connect"], &no_json);
    let library = home.folder.join("Library");
    fs::remove_dir_all(&library).unwrap();
    fs::write(&library, "").unwrap();
    let without_its_folder = output_of_the_part(home, &["agent"]);
    fs::remove_file(&library).unwrap();

    for output in of_the_holds
        .iter()
        .chain([&of_no_json, &without_its_folder])
    {
        assert!(!output.status.success(), "{output:?}");
        assert_ne!(output.stderr, b"", "{output:?}");
    }
    assert_holds_no_part_of_a_secret(home, &of_the_holds);
    assert_holds_no_part_of_a_secret(home, &[of_no_json, without_its_folder]);
}
