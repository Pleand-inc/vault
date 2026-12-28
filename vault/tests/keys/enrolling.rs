#![cfg(test)]

use crate::support::{
    command_of_the_part, copy_of_vault_key_in, error_of, input_of, parts_of_8_characters,
    script_at_a_terminal, when, Holding, Home, PASSWORD, RECOVERY_KEY,
};
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs::{self, File};
use std::io::{Seek, Write};
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};
use vault_key::enclave::Enclave;
use vault_key::presence;

const STARTS_WITHOUT_A_TERMINAL: &str = "use POSIX; POSIX::setsid() > 0 or die; exec @ARGV or die";

fn program_whose_helper_makes_a_key(home: &Home) -> PathBuf {
    let key = home.world.enclave().new_key().unwrap();
    write_a_program(
        &home.folder.join("vault-key-presence"),
        &format!(
            r#"[ "$1" = make ] && printf '{{"key":"{}","publicKey":"{}"}}'"#,
            STANDARD.encode(key.handle),
            STANDARD.encode(key.public_key)
        ),
    );
    copy_of_vault_key_in(&home.folder)
}

fn output_without_a_terminal(home: &Home, input: &File) -> Output {
    let enrolling = command_of_the_part(home, &["enroll"]);
    Command::new("perl")
        .args(["-e", STARTS_WITHOUT_A_TERMINAL])
        .arg(enrolling.get_program())
        .args(enrolling.get_args())
        .envs(
            enrolling
                .get_envs()
                .filter_map(|(name, value)| Some((name, value?))),
        )
        .stdin(input.try_clone().unwrap())
        .output()
        .unwrap()
}

#[test]
fn the_password_typed_at_the_terminal_writes_the_presence_file_and_is_not_in_the_output() {
    let home = Home::with_a_vault();
    let program = program_whose_helper_makes_a_key(&home);
    let status = home.folder.join("status");
    let shown = home.folder.join("shown");
    let text_shown = || String::from_utf8_lossy(&fs::read(&shown).unwrap()).into_owned();
    let script = format!(
        "stty -echo\n'{}' part enroll\necho $? > '{}'",
        program.display(),
        status.display()
    );

    let child = script_at_a_terminal(&home, &script)
        .stdin(Stdio::piped())
        .stdout(File::create(&shown).unwrap())
        .spawn()
        .unwrap();
    let mut terminal = Holding { child };
    when(|| text_shown().contains("마스터 비밀번호: "));
    let mut typing = terminal.child.stdin.take().unwrap();
    writeln!(typing, "{PASSWORD}").unwrap();
    when(|| terminal.child.try_wait().unwrap().is_some());

    let text_shown = text_shown();
    assert_eq!(fs::read_to_string(status).unwrap(), "0\n", "{text_shown}");
    let file = presence::read(&home.world.places().presence_file)
        .unwrap()
        .unwrap();
    assert_eq!(file.vault_id, home.world.id);
    let key = presence::unwrap(&file, &home.world.enclave(), "a reason").unwrap();
    assert_eq!(key.bytes(), home.world.vault_key.as_slice());
    for part in parts_of_8_characters(PASSWORD) {
        assert!(!text_shown.contains(&part), "{text_shown}");
    }
}

#[test]
fn without_a_terminal_it_ends_with_2_and_reads_nothing_of_its_input() {
    for (has_a_master_password, typed) in [(true, PASSWORD), (false, RECOVERY_KEY)] {
        let home = Home::with_a_vault();
        if !has_a_master_password {
            home.world.add_a_passkey();
            home.world.take_the_master_password_out();
        }
        let mut input = input_of(&home, &format!("{typed}\n"));

        let output = output_without_a_terminal(&home, &input);

        assert_eq!(output.status.code(), Some(2), "{}", error_of(&output));
        assert!(error_of(&output).contains("터미널에서 직접 실행하세요"));
        assert_eq!(input.stream_position().unwrap(), 0);
        assert!(!home.world.places().presence_file.exists());
    }
}
