#![cfg(test)]

use crate::support::{list_of, World, MAIL, PASSWORD, PROGRAM};
use crate::terminal::{
    Terminal, ARROW_TO_THE_LEFT, BACKSPACE, CTRL_C, CTRL_D, CTRL_U, OTHER_SCREEN, PROMPT,
};
use std::fs;
use std::process::Command;

const CANCELLED: &str = "취소했습니다.";
const PASSWORD_OF_SEVERAL_SCRIPTS: &str = "Latin 한글 🙂 password";

fn vault_with_mail() -> World {
    World::with_a_vault_of(&list_of(&[MAIL])).0
}

#[test]
fn a_command_asks_and_answers_on_the_terminal_wherever_its_input_and_output_lead() {
    let world = vault_with_mail();
    fs::write(world.folder.join("input.txt"), "another text\n").unwrap();
    let mut terminal = world.runs_in_a_shell(r#""$0" list <input.txt >output.txt"#);

    terminal.unlock();
    terminal.expect("Mail");
    terminal.ends_with(0);

    assert_eq!(fs::read(world.folder.join("output.txt")).unwrap(), b"");
}

#[test]
fn a_secret_is_taken_as_it_was_typed_and_not_shown() {
    let world = World::new();
    let mut terminal = world.runs(&["init"]);

    terminal.answer_twice("마스터 비밀번호 (10자 이상)", PASSWORD_OF_SEVERAL_SCRIPTS);
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);

    let screen = terminal.screen();
    assert!(screen.contains(
        "마스터 비밀번호 (10자 이상): \r\n마스터 비밀번호 (10자 이상) 확인: \r\n\u{1b}[?1049h"
    ));
    assert!(world.opens_with_the_password(PASSWORD_OF_SEVERAL_SCRIPTS));
}

#[test]
fn a_secret_is_corrected_while_it_is_typed() {
    let world = vault_with_mail();
    for typed in [
        format!("{PASSWORD}금{BACKSPACE}"),
        format!("wrong{CTRL_U}correct\t horse battery"),
    ] {
        let mut terminal = world.runs(&["list"]);
        terminal.answer(PROMPT, &typed);
        terminal.expect("Mail");
        terminal.ends_with(0);
        assert!(!terminal.screen().contains("올바르지 않습니다"));
    }
}

#[test]
fn an_arrow_key_adds_what_it_sends_after_the_escape_character() {
    let world = World::new();
    let mut terminal = world.runs(&["init"]);

    terminal.answer_twice(
        "마스터 비밀번호 (10자 이상)",
        &format!("{PASSWORD}{ARROW_TO_THE_LEFT}"),
    );
    terminal.save_the_new_recovery_key_into("~/keys");
    terminal.ends_with(0);

    let mut terminal = world.runs(&["list"]);
    terminal.unlock();
    terminal.expect("비밀번호가 올바르지 않습니다.");
    terminal.answer(PROMPT, &format!("{PASSWORD}[D"));
    terminal.expect("저장된 항목이 없습니다.");
    terminal.ends_with(0);
}

struct Asking {
    arguments: &'static [&'static str],
    prompt: &'static str,
}

const ASKING_FOR_A_NEW_PASSWORD: Asking = Asking {
    arguments: &["passwd"],
    prompt: "새 마스터 비밀번호: ",
};
const ASKING_FOR_A_NAME: Asking = Asking {
    arguments: &["add", "New"],
    prompt: "이메일: ",
};

fn is_cancelled_by(world: &World, asking: &Asking, cancel: impl FnOnce(&mut Terminal, &str)) {
    let before = world.bytes();
    let mut terminal = world.runs_in_a_terminal_that_stays(asking.arguments);
    let process = terminal.process_of_the_program();
    terminal.unlock();
    terminal.expect(asking.prompt);

    cancel(&mut terminal, &process);

    terminal.expect(CANCELLED);
    terminal.goes_on_after(130);
    assert!(before == world.bytes());
}

#[test]
fn ctrl_c_and_ctrl_d_at_a_prompt_for_a_secret_cancel_the_command() {
    let world = vault_with_mail();
    for key in [CTRL_C, CTRL_D] {
        is_cancelled_by(&world, &ASKING_FOR_A_NEW_PASSWORD, |terminal, _| {
            terminal.press(key);
        });
    }

    let before = world.bytes();
    for key in [CTRL_C, CTRL_D] {
        let mut terminal = world.runs_in_a_terminal_that_stays(&["passwd"]);
        terminal.expect(PROMPT);
        terminal.press(key);
        terminal.expect(CANCELLED);
        terminal.goes_on_after(130);
    }
    assert!(before == world.bytes());
}

#[test]
fn ctrl_c_and_the_end_of_the_input_at_a_prompt_that_shows_what_is_typed_cancel_the_command() {
    let world = vault_with_mail();
    let before = world.bytes();
    is_cancelled_by(&world, &ASKING_FOR_A_NAME, |terminal, _| {
        terminal.press(CTRL_C);
    });

    let mut terminal = world.runs(&["add", "New"]);
    terminal.unlock();
    terminal.expect("이메일: ");
    terminal.close_the_input();
    terminal.expect(CANCELLED);
    terminal.ends_with(130);
    assert!(before == world.bytes());
}

#[test]
fn a_signal_of_another_program_cancels_the_command() {
    let world = vault_with_mail();
    for signal in ["-INT", "-TERM", "-HUP"] {
        is_cancelled_by(&world, &ASKING_FOR_A_NEW_PASSWORD, |_, process| {
            let sent = Command::new("/bin/kill")
                .args([signal, process])
                .status()
                .unwrap();
            assert!(sent.success());
        });
    }
}

#[test]
fn a_password_that_was_typed_in_full_is_not_taken_when_the_terminal_closes_before_enter() {
    let world = vault_with_mail();
    let before = world.bytes();
    let mut terminal = Terminal::of(
        &world,
        &[
            "/bin/sh",
            "-c",
            r#"trap : HUP; "$0" passwd; echo "$?" >status.new; mv status.new status.txt"#,
            PROGRAM,
        ],
    );
    terminal.unlock();
    terminal.answer("새 마스터 비밀번호: ", "another long secret");
    terminal.expect("새 마스터 비밀번호 확인: ");
    terminal.press("another long secret");

    terminal.close();

    let status = crate::support::wait_for(
        || fs::read_to_string(world.folder.join("status.txt")).ok(),
        || String::from("the command did not end"),
    );
    assert_eq!(status, "130\n");
    assert!(before == world.bytes());
}

#[test]
fn ctrl_c_on_the_screen_of_a_recovery_key_goes_back_to_the_screen_before() {
    let world = vault_with_mail();
    let before = world.bytes();
    let mut terminal = world.runs_in_a_terminal_that_stays(&["recovery-key"]);
    terminal.unlock();
    terminal.see_the_new_recovery_key();

    terminal.press(CTRL_C);

    terminal.expect("\u{1b}[?1049l");
    terminal.expect(CANCELLED);
    terminal.goes_on_after(130);
    assert_eq!(terminal.screen().matches(OTHER_SCREEN).count(), 1);
    assert!(before == world.bytes());
}

#[test]
fn a_few_words_alone_are_a_yes() {
    for answer in [" Y ", "yes", "예", "네", "ㅇ"] {
        let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
        let mut terminal = world.runs(&["rm", "Mail"]);
        terminal.unlock();
        terminal.answer("(y/N) ", answer);
        terminal.ends_with(0);
        assert!(world.entries(&made.key).is_empty(), "{answer}");
    }
}

#[test]
fn each_other_answer_is_a_no() {
    let world = vault_with_mail();
    let before = world.bytes();
    for answer in ["", "n", "응"] {
        let mut terminal = world.runs(&["rm", "Mail"]);
        terminal.unlock();
        terminal.answer("(y/N) ", answer);
        terminal.expect(CANCELLED);
        terminal.ends_with(130);
    }
    assert!(before == world.bytes());
}
