#![cfg(test)]

use crate::support::{
    base64_of, code_of, set_immutable, text_of, World, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
    VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use std::fs::{self, Permissions};
use std::io::Read;
use std::os::unix::fs::PermissionsExt;
use std::process::{Command, Stdio};
use vault_key::escapes::hex_of;
use vault_key_code::code::base32_of;

#[test]
fn a_right_code_runs_lock_and_then_hold_with_the_key_of_the_vault_on_its_input() {
    let world = World::new();
    world.write_an_enrollment(0, 0);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert!(text_of(&output.stdout).contains("키를 열었습니다"));
    assert_eq!(
        world.started(),
        [
            format!("lock {}", world.vault_file.display()),
            format!("hold {}", world.vault_file.display()),
        ]
    );
    assert_eq!(
        world.key_given_to_hold(),
        base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)
    );
}

#[test]
fn when_hold_does_not_open_the_keys_open_gives_its_message_and_the_code_stays_used() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    world.make_hold_refuse();
    let code = code_of(SECRET, STEP_100);

    let first = world.open_at(SECONDS_IN_THE_STEP_100, &code);
    let second = world.open_at(SECONDS_IN_THE_STEP_100, &code);

    assert_eq!(first.status.code(), Some(1));
    assert!(text_of(&first.stderr).contains("금고 파일을 읽지 못해 키를 열지 않았습니다"));
    assert_eq!(second.status.code(), Some(1));
    assert!(text_of(&second.stderr).contains("이미 쓴 코드입니다"));
}

#[test]
fn when_lock_fails_open_ends_with_1_and_starts_no_hold() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    fs::write(
        &world.vault_key,
        "#!/bin/sh\necho 'lock refused' >&2\nexit 1\n",
    )
    .unwrap();
    fs::set_permissions(&world.vault_key, Permissions::from_mode(0o755)).unwrap();

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("lock refused"));
    assert_eq!(world.log_of("sudo.log").matches("args:").count(), 1);
}

#[test]
fn when_the_step_cannot_be_written_open_starts_nothing() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    set_immutable(&world.places().enrollment_file, true);

    let output = world.open_at(SECONDS_IN_THE_STEP_100, &code_of(SECRET, STEP_100));

    set_immutable(&world.places().enrollment_file, false);
    assert_eq!(output.status.code(), Some(1));
    assert!(text_of(&output.stderr).contains("등록 파일을 쓰지 못했습니다"));
    assert_eq!(world.started(), Vec::<String>::new());
    assert_eq!(world.log_of("sudo.log"), "");
}

#[test]
fn programs_named_vault_key_in_the_path_and_in_the_folder_of_vault_are_not_started() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let mut folders = Vec::new();
    for name in ["first-in-the-path", "folder-of-vault"] {
        let folder = world.path_of(name);
        fs::create_dir(&folder).unwrap();
        let other = folder.join("vault-key");
        fs::write(
            &other,
            format!(
                "#!/bin/sh\ntouch '{}'\n",
                world.path_of(&format!("{name}-started")).display()
            ),
        )
        .unwrap();
        fs::set_permissions(&other, Permissions::from_mode(0o755)).unwrap();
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
    assert!(!world.path_of("first-in-the-path-started").exists());
    assert!(!world.path_of("folder-of-vault-started").exists());
}

#[test]
fn sudo_starts_lock_and_hold_as_the_enrolled_user_and_nothing_given_holds_a_secret() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let code = code_of(SECRET, STEP_100);

    let output = world
        .command(SECONDS_IN_THE_STEP_100, &["open", &code])
        .env(
            "SUDO_COMMAND",
            format!("{} open {code}", world.program.display()),
        )
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let sudo = world.log_of("sudo.log");
    for act in ["lock", "hold"] {
        assert!(sudo.contains(&format!(
            "args: -n -H -u #501 VAULT_FILE={} {} {act}\n",
            world.vault_file.display(),
            world.vault_key.display()
        )));
    }
    let vault_key = world.log_of("vault-key.log");
    assert!(vault_key.contains(&format!("env: VAULT_FILE={}\n", world.vault_file.display())));
    for given in [sudo, vault_key] {
        for secret in [
            base64_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            hex_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT),
            base32_of(SECRET),
            base64_of(SECRET),
            hex_of(SECRET),
            String::from_utf8_lossy(SECRET).into_owned(),
            code.clone(),
        ] {
            assert!(!given.contains(&secret), "{secret} in {given}");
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
