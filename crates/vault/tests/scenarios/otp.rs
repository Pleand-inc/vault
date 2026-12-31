#![cfg(test)]

use crate::mac_with_codes::{set_mode, MacWithCodes, FORMS, ID_OF_THE_USER};
use crate::support::{refusal, Said};
use crate::terminal::CTRL_C;
use crate::written_program::write_a_program;
use std::env;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

const NO_TERMINAL: &str = "터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다";
const SCRIPT_OF_THE_INSTALL: &str = "scripts/install.sh";
const FOR_ROOT_ALONE: &str = "이 폴더는 root 만 쓸 수 있어야 합니다";
const VAULT_THAT_NO_RULE_HOLDS: &str = "vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다";
const VAULT_FILE_THAT_NO_RULE_HOLDS: &str =
    "금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 파일을 옮긴 뒤";
const ON_THE_DEFAULT_FILE: &str = r#"unset VAULT_FILE; "$0" otp "$@""#;
const PASSWORD_IS_REQUIRED: &str = "sudo: a password is required";

fn assert_holds_the_forms(text: &str, words: &[&str]) {
    for form in FORMS {
        assert!(text.contains(form), "{words:?}: {text}");
    }
}

fn words_with_the_program(before: &[&str], program: &Path, after: &[&str]) -> Vec<String> {
    [before, &[program.to_str().unwrap()], after]
        .concat()
        .into_iter()
        .map(ToOwned::to_owned)
        .collect()
}

fn words_of_open(program: &Path) -> Vec<String> {
    words_with_the_program(
        &["-n", "-u", "_vaultotp"],
        program,
        &["part", "code", "open", "123456"],
    )
}

fn words_of_enroll(program: &Path, vault_file: &str) -> Vec<String> {
    words_with_the_program(&[], program, &["part", "code", "enroll", vault_file])
}

fn assert_enroll_is_refused(mac: &MacWithCodes, said: &str) -> String {
    let mut terminal = mac.runs(&["enroll"]);
    terminal.ends_with(1);

    let screen = terminal.screen();
    assert!(screen.contains(said), "{said} in {screen}");
    assert_eq!(mac.words_of_sudo(), None, "{screen}");
    screen
}

#[test]
fn enroll_gives_sudo_the_file_of_vault_and_the_file_of_the_vault() {
    let mac = MacWithCodes::new();

    mac.runs_in_a_shell(
        r#"VAULT_FILE=/Volumes/safe/vault.json "$0" otp enroll"#,
        &[],
    )
    .ends_with(0);

    assert_eq!(
        mac.words_of_sudo(),
        Some(words_of_enroll(&mac.program, "/Volumes/safe/vault.json"))
    );
}

#[test]
fn enroll_gives_sudo_the_absolute_path_of_a_relative_one() {
    let mac = MacWithCodes::new();

    mac.runs_in_a_shell(r#"VAULT_FILE=vault.json "$0" otp enroll"#, &[])
        .ends_with(0);

    let vault_file = mac.world.folder.join("vault.json");
    assert_eq!(
        mac.words_of_sudo(),
        Some(words_of_enroll(&mac.program, vault_file.to_str().unwrap()))
    );
}

#[test]
fn open_gives_sudo_the_account_the_file_of_vault_and_the_code_without_a_question() {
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
    assert_eq!(mac.words_of_sudo(), Some(words_of_open(&mac.program)));
}

#[test]
fn forget_gives_sudo_the_file_of_vault_also_when_others_can_write_it() {
    let mac = MacWithCodes::new();
    set_mode(&mac.program, 0o775);

    mac.runs(&["forget"]).ends_with(0);

    assert_eq!(
        mac.words_of_sudo(),
        Some(words_with_the_program(
            &[],
            &mac.program,
            &["part", "code", "forget"]
        ))
    );
}

#[test]
fn a_link_to_vault_gives_sudo_the_file_that_it_leads_to() {
    let mut mac = MacWithCodes::new();
    let link = mac.world.folder.join("a link to vault");
    symlink(&mac.program, &link).unwrap();
    let file = std::mem::replace(&mut mac.program, link);

    assert_eq!(mac.said(&["open", "123456"]).status, 0);
    assert_eq!(mac.words_of_sudo(), Some(words_of_open(&file)));

    mac.runs(&["enroll"]).ends_with(0);
    assert_eq!(
        mac.words_of_sudo(),
        Some(words_of_enroll(
            &file,
            mac.world.vault_file().to_str().unwrap()
        ))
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
fn enroll_starts_nothing_from_a_file_that_the_user_owns() {
    let mut mac = MacWithCodes::new();
    mac.trusted_owner = 0;

    let screen = assert_enroll_is_refused(&mac, SCRIPT_OF_THE_INSTALL);

    let named = format!("{} 가 root 가 아닌 사용자", mac.program.display());
    assert!(screen.contains(&named), "{screen}");
}

fn places_with_what_to_do_and_what_is_not_said(
    mac: &MacWithCodes,
) -> [(PathBuf, &'static str, &'static str); 5] {
    [0, 1, 2, 3, 4].map(|folders| {
        let is_given_to_root_by_an_install = folders < 3;
        let place = mac.folder_above_vault(folders);
        if is_given_to_root_by_an_install {
            (place, SCRIPT_OF_THE_INSTALL, FOR_ROOT_ALONE)
        } else {
            (place, FOR_ROOT_ALONE, SCRIPT_OF_THE_INSTALL)
        }
    })
}

#[test]
fn enroll_starts_nothing_and_asks_no_password_where_the_file_or_a_folder_above_belongs_to_the_user()
{
    let mut mac = MacWithCodes::new();

    for (path, what_to_do, not_said) in places_with_what_to_do_and_what_is_not_said(&mac) {
        mac.place_of_the_user = Some(path.clone());

        let screen = assert_enroll_is_refused(&mac, what_to_do);

        let named = format!(
            "{} 가 root 가 아닌 사용자(id {ID_OF_THE_USER})의 것이어서",
            path.display()
        );
        assert!(screen.contains(&named), "{screen}");
        assert!(!screen.contains(not_said), "{screen}");
        assert_eq!(screen.lines().count(), 1, "{screen}");
    }
}

#[test]
fn enroll_starts_nothing_from_a_file_that_others_can_write_or_replace() {
    let mac = MacWithCodes::new();

    for (path, what_to_do, not_said) in places_with_what_to_do_and_what_is_not_said(&mac) {
        for mode in [0o775, 0o757] {
            set_mode(&path, mode);
            let screen = assert_enroll_is_refused(&mac, what_to_do);
            set_mode(&path, 0o755);

            let named = format!("{} 를 그룹이나 다른 사용자가 쓸 수", path.display());
            assert!(screen.contains(&named), "{screen}");
            assert!(!screen.contains(not_said), "{screen}");
        }
    }
}

#[test]
fn enroll_starts_nothing_from_a_vault_whose_path_no_rule_can_hold() {
    for folder in ["tools*", "tools?", "tools[1]", r"tools\1", "a\tline"] {
        let mac = MacWithCodes::whose_vault_is_in(folder);

        let screen = assert_enroll_is_refused(&mac, VAULT_THAT_NO_RULE_HOLDS);

        assert!(screen.contains(SCRIPT_OF_THE_INSTALL), "{screen}");
        assert!(!screen.contains("금고 파일"), "{screen}");
    }
}

#[test]
fn enroll_starts_nothing_for_a_vault_file_whose_path_no_rule_can_hold() {
    let mac = MacWithCodes::new();

    let mut terminal = mac.runs_in_a_shell(
        "VAULT_FILE='/Volumes/safe/a\nline.json' \"$0\" otp enroll",
        &[],
    );
    terminal.ends_with(1);

    let screen = terminal.screen();
    assert!(screen.contains(VAULT_FILE_THAT_NO_RULE_HOLDS), "{screen}");
    assert_eq!(mac.words_of_sudo(), None);
}

#[test]
fn a_program_on_the_search_path_or_beside_vault_is_not_started() {
    let mac = MacWithCodes::new();
    let started = mac.world.folder.join("started");
    let on_the_path = mac.world.folder.join("on the path");
    fs::create_dir(&on_the_path).unwrap();
    for (folder, names) in [
        (&on_the_path, &["sudo", "vault-key-code", "vault"][..]),
        (&mac.folder_above_vault(1), &["sudo", "vault-key-code"]),
    ] {
        for name in names {
            write_a_program(
                &folder.join(name),
                &format!("echo \"$0\" >> '{}'", started.display()),
            );
        }
    }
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
    assert_eq!(mac.words_of_sudo(), Some(words_of_open(&mac.program)));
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
        &["open", "help"],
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
        &["enroll", "--version"],
        &["enroll", "help"],
        &["forget", "now"],
        &["forget", "--yes"],
        &["forget", "help"],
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
fn wrong_words_come_before_a_missing_terminal_and_that_before_a_file_that_can_be_replaced() {
    let mac = MacWithCodes::new();
    set_mode(&mac.folder_above_vault(1), 0o775);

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
fn a_file_that_can_be_replaced_comes_before_a_configuration_file_that_cannot_be_read() {
    let mac = MacWithCodes::new();
    set_mode(&mac.folder_above_vault(1), 0o775);
    mac.world.write_the_configuration("{");

    let mut terminal = mac.runs_in_a_shell(ON_THE_DEFAULT_FILE, &["enroll"]);
    terminal.ends_with(1);

    let screen = terminal.screen();
    assert!(screen.contains(SCRIPT_OF_THE_INSTALL), "{screen}");
    assert!(!screen.contains("설정 파일"), "{screen}");
}

#[test]
fn open_says_that_the_user_is_not_enrolled_when_sudo_starts_nothing_for_want_of_it() {
    for written_by_sudo in [
        PASSWORD_IS_REQUIRED,
        "sudo: unknown user _vaultotp",
        "sudo: unknown user: _vaultotp\nsudo: error initializing audit plugin sudoers_audit",
    ] {
        let mac = MacWithCodes::whose_sudo_does(&format!("echo '{written_by_sudo}' >&2\nexit 1"));

        let said = mac.said(&["open", "123456"]);

        assert_eq!(said.status, 1);
        let line_of_vault = said
            .error
            .strip_prefix(&format!("{written_by_sudo}\n"))
            .unwrap();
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
}

#[test]
fn open_adds_nothing_to_another_refusal() {
    for lines in [
        "sudo: unable to open /etc/sudoers".to_owned(),
        "코드가 맞지 않습니다. 틀린 코드는 19번 더 받습니다.".to_owned(),
        format!("키를 열지 못했습니다. sudo: a line before\n{PASSWORD_IS_REQUIRED}\n고치세요."),
    ] {
        let mac = MacWithCodes::whose_sudo_does(&format!("echo '{lines}' >&2\nexit 1"));

        assert_eq!(
            mac.said(&["open", "123456"]),
            Said {
                status: 1,
                output: String::new(),
                error: format!("{lines}\n"),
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
