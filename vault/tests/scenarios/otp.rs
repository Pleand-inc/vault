#![cfg(test)]

use crate::mac_with_codes::{MacWithCodes, FORMS};
use crate::support::{refusal, Said};
use crate::terminal::CTRL_C;
use crate::written_program::write_a_program;
use std::env;
use std::fs;

const NO_TERMINAL: &str = "터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다";
const NOT_INSTALLED: &str = "코드로 키를 여는 프로그램이 설치되어 있지 않습니다";
const INSTALL: &str = "scripts/install.sh";
const ON_THE_DEFAULT_FILE: &str = r#"unset VAULT_FILE; "$0" otp "$@""#;

fn assert_holds_the_forms(text: &str, words: &[&str]) {
    for form in FORMS {
        assert!(text.contains(form), "{words:?}: {text}");
    }
}

fn assert_names_the_install(text: &str, words: &[&str]) {
    for part in [NOT_INSTALLED, INSTALL] {
        assert!(text.contains(part), "{words:?}: {text}");
    }
}

fn words_after_the_program(mac: &MacWithCodes, words: &[&str]) -> Vec<String> {
    let program = mac.vault_key_code().to_str().unwrap().to_owned();
    [program]
        .into_iter()
        .chain(words.iter().map(|word| (*word).to_owned()))
        .collect()
}

#[test]
fn enroll_gives_sudo_the_program_and_the_file_of_the_vault() {
    let mac = MacWithCodes::new();

    mac.runs_in_a_shell(
        r#"VAULT_FILE=/Volumes/safe/vault.json "$0" otp enroll"#,
        &[],
    )
    .ends_with(0);

    assert_eq!(
        mac.words_of_sudo(),
        Some(words_after_the_program(
            &mac,
            &["enroll", "/Volumes/safe/vault.json"]
        ))
    );
}

#[test]
fn open_gives_sudo_the_program_and_the_code_after_the_word_that_asks_nothing() {
    let mac = MacWithCodes::new();

    let said = mac.said_without_a_terminal(&["open", "123456"]);

    assert_eq!(
        said,
        Said {
            status: 0,
            output: String::new(),
            error: String::new(),
        }
    );
    let after_the_first = words_after_the_program(&mac, &["open", "123456"]);
    assert_eq!(
        mac.words_of_sudo(),
        Some([vec!["-n".to_owned()], after_the_first].concat())
    );
}

#[test]
fn forget_gives_sudo_the_program_alone() {
    let mac = MacWithCodes::new();

    mac.runs(&["forget"]).ends_with(0);

    assert_eq!(
        mac.words_of_sudo(),
        Some(words_after_the_program(&mac, &["forget"]))
    );
}

#[test]
fn enroll_names_a_configuration_file_that_it_cannot_read() {
    let mac = MacWithCodes::new();
    mac.world.write_the_configuration("{");

    let mut terminal = mac.runs_in_a_shell(ON_THE_DEFAULT_FILE, &["enroll"]);
    terminal.ends_with(1);

    let screen = terminal.screen();
    let file = mac.world.configuration_file();
    assert!(screen.contains("설정 파일을 읽을 수 없습니다"), "{screen}");
    assert!(screen.contains(file.to_str().unwrap()), "{screen}");
    assert_eq!(mac.words_of_sudo(), None);
}

#[test]
fn a_program_on_the_search_path_or_beside_vault_is_not_started() {
    let mut mac = MacWithCodes::new();
    let started = mac.world.folder.join("started");
    let folders = ["on the path", "beside vault"].map(|name| mac.world.folder.join(name));
    for folder in &folders {
        fs::create_dir(folder).unwrap();
        for name in ["sudo", "vault-key-code"] {
            write_a_program(
                &folder.join(name),
                &format!("echo \"$0\" >> '{}'", started.display()),
            );
        }
    }
    let [on_the_path, beside_vault] = folders;
    let program = beside_vault.join("vault");
    fs::copy(&mac.program, &program).unwrap();
    mac.program = program;
    let search_path = env::join_paths(
        [on_the_path]
            .into_iter()
            .chain(env::split_paths(&env::var_os("PATH").unwrap())),
    )
    .unwrap();

    let status = mac
        .command(&["open", "123456"])
        .env("PATH", search_path)
        .status()
        .unwrap();

    assert!(status.success());
    assert!(!started.exists());
    assert_eq!(
        mac.words_of_sudo().unwrap()[1],
        mac.vault_key_code().to_str().unwrap()
    );
}

#[test]
fn a_status_and_both_outputs_are_handed_on_unchanged() {
    let mac = MacWithCodes::whose_sudo_does("echo opened\necho warned >&2\nexit 7");

    assert_eq!(
        mac.said(&["open", "123456"]),
        Said {
            status: 7,
            output: "opened\n".to_owned(),
            error: "warned\n".to_owned(),
        }
    );
}

#[test]
fn a_line_of_the_standard_error_of_open_is_shown_while_what_wrote_it_runs() {
    let mac = MacWithCodes::whose_sudo_does("echo waits >&2\nread line </dev/tty\nexit 7");

    let mut terminal = mac.runs(&["open", "123456"]);

    terminal.answer("waits", "go on");
    terminal.ends_with(7);
}

#[test]
fn the_standard_input_and_the_terminal_are_handed_on() {
    let mac = MacWithCodes::whose_sudo_does(
        "read given\nread typed </dev/tty\necho \"given=$given typed=$typed\" > \"${0%/*}/lines\"",
    );
    fs::write(mac.world.folder.join("input.txt"), "from the input\n").unwrap();

    let mut terminal = mac.runs_in_a_shell(r#"echo ready; "$0" otp forget <input.txt"#, &[]);
    terminal.answer("ready", "from the terminal");
    terminal.ends_with(0);

    assert_eq!(
        mac.text_beside_sudo("lines"),
        "given=from the input typed=from the terminal\n"
    );
}

#[test]
fn a_signal_that_ends_what_was_started_gives_its_number_after_128() {
    let mac = MacWithCodes::whose_sudo_does("kill -2 $$");

    let mut terminal = mac.runs_in_a_shell(
        r#"/usr/bin/perl -e 'exit(system(@ARGV) == 130 << 8 ? 0 : 1)' "$0" otp forget"#,
        &[],
    );

    terminal.ends_with(0);
}

#[test]
fn an_interrupt_from_the_terminal_ends_vault_after_what_it_started() {
    let mac = MacWithCodes::whose_sudo_does(
        "trap 'echo restored; exit 7' INT\necho ready\nwhile :; do sleep 0.1; done",
    );

    let mut terminal = mac.runs(&["forget"]);
    terminal.expect("ready");
    terminal.press(CTRL_C);

    terminal.expect("restored");
    terminal.ends_with(7);
}

#[test]
fn words_that_no_act_takes_are_answered_with_the_forms() {
    let mac = MacWithCodes::new();
    for words in [
        &["show"][..],
        &["open"],
        &["open", "12345"],
        &["open", "12345a"],
        &["open", "1234567"],
        &["open", "123456", "7"],
    ] {
        let said = mac.said(words);

        assert_eq!((said.status, said.output.as_str()), (64, ""), "{words:?}");
        assert_holds_the_forms(&said.error, words);
        assert_eq!(mac.words_of_sudo(), None, "{words:?}");
    }
}

#[test]
fn a_word_or_an_option_after_enroll_or_forget_is_answered_with_the_forms() {
    let mac = MacWithCodes::new();
    for words in [
        &["enroll", "/Volumes/safe/vault.json"][..],
        &["enroll", "--yes"],
        &["enroll", "--unknown"],
        &["enroll", "--url"],
        &["forget", "now"],
        &["forget", "--yes"],
    ] {
        let mut terminal = mac.runs(words);
        terminal.ends_with(64);

        assert_holds_the_forms(&terminal.screen(), words);
        assert_eq!(mac.words_of_sudo(), None, "{words:?}");
    }
}

#[test]
fn enroll_and_forget_need_a_terminal() {
    let mac = MacWithCodes::new();
    for act in ["enroll", "forget"] {
        assert_eq!(
            mac.said_without_a_terminal(&[act]),
            refusal(2, NO_TERMINAL),
            "{act}"
        );
        assert_eq!(mac.words_of_sudo(), None, "{act}");
    }
}

#[test]
fn a_missing_program_of_the_codes_names_the_install() {
    let mac = MacWithCodes::new().without_vault_key_code();
    for act in ["enroll", "forget"] {
        let mut terminal = mac.runs(&[act]);
        terminal.ends_with(1);

        assert_names_the_install(&terminal.screen(), &[act]);
    }

    let open = ["open", "123456"];
    let said = mac.said_without_a_terminal(&open);

    assert_eq!(said.status, 1);
    assert_names_the_install(&said.error, &open);
    assert_eq!(mac.words_of_sudo(), None);
}

#[test]
fn wrong_words_come_before_a_missing_terminal_and_that_before_a_missing_program() {
    let mac = MacWithCodes::new().without_vault_key_code();

    let wrong = ["enroll", "now"];
    let said = mac.said_without_a_terminal(&wrong);
    assert_eq!(said.status, 64);
    assert_holds_the_forms(&said.error, &wrong);

    assert_eq!(
        mac.said_without_a_terminal(&["enroll"]),
        refusal(2, NO_TERMINAL)
    );
}

#[test]
fn a_missing_program_comes_before_a_configuration_file_that_cannot_be_read() {
    let mac = MacWithCodes::new().without_vault_key_code();
    mac.world.write_the_configuration("{");

    let mut terminal = mac.runs_in_a_shell(ON_THE_DEFAULT_FILE, &["enroll"]);
    terminal.ends_with(1);

    assert_names_the_install(&terminal.screen(), &["enroll"]);
}

#[test]
fn open_says_that_the_user_is_not_enrolled_when_sudo_asks_for_a_password() {
    let mac = MacWithCodes::whose_sudo_does("echo 'sudo: a password is required' >&2\nexit 1");

    let said = mac.said(&["open", "123456"]);

    assert_eq!(said.status, 1);
    let (line_of_sudo, line_of_vault) = said.error.split_once('\n').unwrap();
    assert_eq!(line_of_sudo, "sudo: a password is required");
    assert!(
        line_of_vault.contains("등록되어 있지 않습니다"),
        "{line_of_vault}"
    );
    assert!(
        line_of_vault.contains("vault otp enroll"),
        "{line_of_vault}"
    );
    assert_eq!(line_of_vault.lines().count(), 1);
}

#[test]
fn open_adds_nothing_to_another_refusal() {
    for line in [
        "sudo: unable to open /etc/sudoers",
        "코드가 맞지 않습니다. 틀린 코드는 19번 더 받습니다.",
    ] {
        let mac = MacWithCodes::whose_sudo_does(&format!("echo '{line}' >&2\nexit 1"));

        assert_eq!(
            mac.said(&["open", "123456"]),
            Said {
                status: 1,
                output: String::new(),
                error: format!("{line}\n"),
            }
        );
    }
}

#[test]
fn open_gives_sudo_the_language_in_which_its_refusal_is_known() {
    let mac = MacWithCodes::whose_sudo_does(r#"printf '%s' "$LC_ALL" > "${0%/*}/language""#);

    let status = mac
        .command(&["open", "123456"])
        .env("LC_ALL", "ko_KR.UTF-8")
        .env("LANG", "ko_KR.UTF-8")
        .status()
        .unwrap();

    assert!(status.success());
    assert_eq!(mac.text_beside_sudo("language"), "C");
}
