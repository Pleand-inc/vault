#![cfg(test)]

use crate::commands::{
    command_of_a_run_that_touches, command_of_vault_key, error_of, input_of, script_at_a_terminal,
    vault_key, Started,
};
use crate::home::Home;
use crate::process_of_the_keys::when;
use crate::world::{parts_of_8_characters, PASSWORD, RECOVERY_KEY};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs::{self, File};
use std::io::{Seek, Write};
use std::process::{Command, Output, Stdio};
use vault_key::enclave::Enclave;
use vault_key::escapes::hex_of;
use vault_key::presence;

const WRONG_RECOVERY_KEY: &str = "ZYXW-VTSR-QPNM-KJHG-FEDC-BA98-7654-3210";
const STARTS_WITHOUT_A_TERMINAL: &str = "use POSIX; POSIX::setsid() > 0 or die; exec @ARGV or die";

fn makes_a_key_with_its_helper(home: &Home) {
    let key = home.world.enclave().new_key().unwrap();
    home.starts_as_its_helper(&format!(
        r#"[ "$1" = make ] && printf '{{"key":"{}","publicKey":"{}"}}'"#,
        STANDARD.encode(key.handle),
        STANDARD.encode(key.public_key)
    ));
}

fn output_without_a_terminal(home: &Home, input: &File) -> Output {
    let enrolling = command_of_vault_key(home, &["enroll"]);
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

struct EnrolledAtATerminal {
    status: String,
    shown: String,
    errors: String,
}

fn enrolled_with_the_password_at_a_terminal(home: &Home) -> EnrolledAtATerminal {
    enrolled_at_a_terminal(home, ("마스터 비밀번호: ", PASSWORD))
}

fn enrolled_at_a_terminal(home: &Home, (prompt, typed): (&str, &str)) -> EnrolledAtATerminal {
    let [status, shown, errors] = ["status", "shown", "errors"].map(|name| home.folder.join(name));
    let text_shown = || String::from_utf8_lossy(&fs::read(&shown).unwrap()).into_owned();
    let script = format!(
        "stty -echo\n'{}' key enroll 2> '{}'\necho $? > '{}'",
        home.vault().display(),
        errors.display(),
        status.display()
    );

    let child = script_at_a_terminal(home, &script)
        .stdin(Stdio::piped())
        .stdout(File::create(&shown).unwrap())
        .spawn()
        .unwrap();
    let mut terminal = Started { child };
    when(|| text_shown().contains(prompt));
    let mut typing = terminal.child.stdin.take().unwrap();
    writeln!(typing, "{typed}").unwrap();
    when(|| terminal.child.try_wait().unwrap().is_some());

    EnrolledAtATerminal {
        status: fs::read_to_string(status).unwrap(),
        shown: text_shown(),
        errors: fs::read_to_string(errors).unwrap(),
    }
}

#[test]
fn the_password_typed_at_the_terminal_writes_the_presence_file_and_is_not_in_the_output() {
    let home = Home::with_a_vault();
    makes_a_key_with_its_helper(&home);

    let enrolled = enrolled_with_the_password_at_a_terminal(&home);

    assert_eq!(enrolled.status, "0\n", "{}", enrolled.errors);
    let file = presence::read(&home.world.places().presence_file)
        .unwrap()
        .unwrap();
    assert_eq!(file.vault_id, home.world.id);
    let key = presence::unwrap(&file, &home.world.enclave(), "a reason").unwrap();
    assert_eq!(key.bytes(), home.world.vault_key.as_slice());
    let written = format!("{}{}", enrolled.shown, enrolled.errors);
    for part in parts_of_8_characters(PASSWORD) {
        assert!(!written.contains(&part), "{written}");
    }
}

#[test]
fn an_enrollment_with_a_wrong_recovery_key_and_with_the_right_one_shows_no_part_of_either() {
    let home = Home::with_a_vault();
    home.world.add_a_passkey();
    home.world.take_the_master_password_out();
    makes_a_key_with_its_helper(&home);
    let secrets = [
        RECOVERY_KEY.to_owned(),
        RECOVERY_KEY.replace('-', ""),
        WRONG_RECOVERY_KEY.to_owned(),
        WRONG_RECOVERY_KEY.replace('-', ""),
        STANDARD.encode(home.world.vault_key),
        hex_of(&home.world.vault_key),
    ];

    let [with_the_wrong_one, with_the_right_one] = [WRONG_RECOVERY_KEY, RECOVERY_KEY]
        .map(|typed| enrolled_at_a_terminal(&home, ("복구 키: ", typed)));

    assert_eq!(with_the_wrong_one.status, "1\n");
    assert!(with_the_wrong_one
        .errors
        .contains("복구 키가 맞지 않습니다"));
    let errors = &with_the_right_one.errors;
    assert_eq!(with_the_right_one.status, "0\n", "{errors}");
    assert!(with_the_right_one.shown.contains("등록했습니다."));
    for enrolled in [&with_the_wrong_one, &with_the_right_one] {
        let written = format!("{}{}", enrolled.shown, enrolled.errors).to_lowercase();
        for part in secrets.iter().flat_map(|text| parts_of_8_characters(text)) {
            assert!(!written.contains(&part.to_lowercase()), "{written}");
        }
    }
}

#[test]
fn a_word_after_enroll_ends_it_with_2_and_writes_no_presence_file() {
    let home = Home::with_a_vault();
    makes_a_key_with_its_helper(&home);

    let output = vault_key(&home, &["enroll", "x"]);

    assert_eq!(output.status.code(), Some(2), "{}", error_of(&output));
    assert!(!home.world.places().presence_file.exists());
}

#[test]
fn an_enrollment_whose_presence_is_cancelled_ends_with_1_and_writes_no_presence_file() {
    let home = Home::with_a_vault();
    home.starts_as_its_helper("cat > /dev/null; exit 3");

    let enrolled = enrolled_with_the_password_at_a_terminal(&home);

    assert_eq!(enrolled.status, "1\n");
    assert_eq!(
        enrolled.errors.trim_end(),
        "등록하지 못했습니다. 인증을 받지 못했습니다."
    );
    assert!(!home.world.places().presence_file.exists());
}

#[test]
fn an_enrollment_that_fails_over_an_earlier_one_leaves_its_presence_file_and_the_runs_after_it() {
    let home = Home::with_a_vault();
    home.is_given_each_presence();
    let gives_each_presence = fs::read_to_string(home.helper()).unwrap();
    home.starts_as_its_helper(&format!(
        "if [ \"$1\" = make ]; then exit 1; fi\n{gives_each_presence}"
    ));
    let presence_file = home.world.places().presence_file;
    let before = fs::read(&presence_file).unwrap();
    let started = home.folder.join("started");

    let enrolled = enrolled_with_the_password_at_a_terminal(&home);
    let run = command_of_a_run_that_touches(&started, &home)
        .output()
        .unwrap();

    assert_eq!(enrolled.status, "1\n");
    assert!(
        enrolled.errors.starts_with("등록하지 못했습니다. "),
        "{}",
        enrolled.errors
    );
    assert_eq!(fs::read(&presence_file).unwrap(), before);
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(started.exists());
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
