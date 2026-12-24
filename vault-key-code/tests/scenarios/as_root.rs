#![cfg(test)]

use crate::support::{
    code_of, text_of, World, PASSWORD, SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use std::fs;

#[test]
fn each_command_started_by_an_ordinary_user_ends_with_1_says_to_use_sudo_and_reads_no_file() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    fs::write(world.rule_file(), "a rule").unwrap();
    let enrollment_before = fs::read(world.places().enrollment_file).unwrap();
    world.type_at_the_terminal(&[PASSWORD, &code_of(SECRET, STEP_100)]);
    let vault_file = world.vault_file.display().to_string();
    let code = code_of(SECRET, STEP_100);

    for words in [
        vec!["enroll", vault_file.as_str()],
        vec!["open", &code],
        vec!["forget"],
    ] {
        let output = world
            .command(SECONDS_IN_THE_STEP_100, &words)
            .env_remove("VAULT_KEY_CODE_USER")
            .env("SUDO_UID", world.me.to_string())
            .output()
            .unwrap();

        assert_eq!(output.status.code(), Some(1), "{words:?}");
        assert!(text_of(&output.stderr).contains("sudo"), "{words:?}");
    }
    assert!(!world.terminal_was_opened());
    assert_eq!(
        fs::read(world.places().enrollment_file).unwrap(),
        enrollment_before
    );
    assert_eq!(fs::read_to_string(world.rule_file()).unwrap(), "a rule");
    assert_eq!(world.started(), Vec::<String>::new());
}
