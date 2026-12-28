#![cfg(test)]

use crate::support::{
    assert_tells_to_type, code_of, text_of, World, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET,
    STEP_100,
};
use std::fs;
use std::process::{Child, Output, Stdio};
use std::thread;
use std::time::{Duration, Instant};

const MOST_SECONDS_OF_A_REFUSAL: u64 = 20;

fn output_while_nobody_writes_to_its_input(mut child: Child) -> Output {
    let input = child.stdin.take().unwrap();
    let deadline = Instant::now() + Duration::from_secs(MOST_SECONDS_OF_A_REFUSAL);
    while child.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(Duration::from_millis(20));
    }
    let ended = child.try_wait().unwrap().is_some();
    drop(input);
    let output = child.wait_with_output().unwrap();
    assert!(ended, "it waited for its standard input");
    output
}

#[test]
fn each_command_started_by_an_ordinary_user_ends_with_1_names_its_vault_otp_and_reads_nothing() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    fs::write(world.rule_file(), "a rule").unwrap();
    let enrollment_before = fs::read(world.places().enrollment_file).unwrap();
    world.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100)]);
    let vault_file = world.vault_file.display().to_string();
    let code = code_of(SECRET, STEP_100);

    for (words, command) in [
        (vec!["enroll", vault_file.as_str()], "vault otp enroll"),
        (vec!["open", &code], "vault otp open <6자리 코드>"),
        (vec!["forget"], "vault otp forget"),
    ] {
        let child = world
            .command(SECONDS_IN_THE_STEP_100, &words)
            .env_remove("VAULT_KEY_CODE_USER")
            .env("SUDO_UID", world.me.to_string())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let output = output_while_nobody_writes_to_its_input(child);

        assert_eq!(output.status.code(), Some(1), "{words:?}");
        assert_tells_to_type(&world, &output.stderr, command);
        assert!(text_of(&output.stderr).contains("vault-key-code 는 root 로만 일합니다"));
    }
    assert!(!world.terminal_was_opened());
    assert_eq!(
        fs::read(world.places().enrollment_file).unwrap(),
        enrollment_before
    );
    assert_eq!(fs::read_to_string(world.rule_file()).unwrap(), "a rule");
    assert_eq!(world.started(), Vec::<String>::new());
}
