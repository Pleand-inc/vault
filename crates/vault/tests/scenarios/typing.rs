#![cfg(test)]

use crate::new_recovery_keys::{CommandThatShowsANewKey, COMMANDS_THAT_SHOW_A_NEW_KEY, FILE_INIT};
use crate::support::{list_of, World, MAIL, PASSWORD, PROGRAM};
use crate::terminal::{
    Terminal, ARROW_TO_THE_LEFT, BACKSPACE, CLEARED, CTRL_C, CTRL_D, CTRL_U, OTHER_SCREEN, PROMPT,
    QUESTION_FOR_A_FOLDER, SCREEN_OF_BEFORE,
};
use std::fs;
use std::process::Command;

const CANCELLED: &str = "취소했습니다.";
const PASSWORD_OF_SEVERAL_SCRIPTS: &str = "Latin 한글 🙂 password";
const SIGNALS: [&str; 3] = ["-INT", "-TERM", "-HUP"];

fn send(signal: &str, process: &str) {
    let sent = Command::new("/bin/kill")
        .args([signal, process])
        .status()
        .unwrap();
    assert!(sent.success());
}

fn vault_with_mail() -> World {
    World::with_a_vault_of(&list_of(&[MAIL])).0
}

#[test]
fn a_command_asks_and_answers_on_the_terminal_wherever_its_input_and_output_lead() {
    let world = vault_with_mail();
    fs::write(world.folder.join("input.txt"), "another text\n").unwrap();
    let mut terminal = world.runs_in_a_shell(r#""$0" login list <input.txt >output.txt"#);

    terminal.unlock();
    terminal.expect("Mail");
    terminal.ends_with(0);

    assert_eq!(fs::read(world.folder.join("output.txt")).unwrap(), b"");
}

#[test]
fn a_secret_is_taken_as_it_was_typed_and_not_shown() {
    let world = World::new();
    let mut terminal = world.runs(&FILE_INIT);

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
        let mut terminal = world.runs(&["login", "list"]);
        terminal.answer(PROMPT, &typed);
        terminal.expect("Mail");
        terminal.ends_with(0);
        assert!(!terminal.screen().contains("올바르지 않습니다"));
    }
}

#[test]
fn an_arrow_key_adds_what_it_sends_after_the_escape_character() {
    let world = World::new();
    let mut terminal = world.runs(&FILE_INIT);

    terminal.answer_twice(
        "마스터 비밀번호 (10자 이상)",
        &format!("{PASSWORD}{ARROW_TO_THE_LEFT}"),
    );
    terminal.save_the_new_recovery_key_into("~/keys");
    terminal.ends_with(0);

    let mut terminal = world.runs(&["login", "list"]);
    terminal.unlock();
    terminal.expect("비밀번호가 올바르지 않습니다.");
    terminal.answer(PROMPT, &format!("{PASSWORD}[D"));
    terminal.expect("저장된 로그인이 없습니다.");
    terminal.ends_with(0);
}

struct Asking {
    arguments: &'static [&'static str],
    prompt: &'static str,
}

const ASKING_FOR_A_NEW_PASSWORD: Asking = Asking {
    arguments: &["master", "change"],
    prompt: "새 마스터 비밀번호: ",
};
const ASKING_FOR_A_NAME: Asking = Asking {
    arguments: &["login", "add", "New"],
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
        let mut terminal = world.runs_in_a_terminal_that_stays(&["master", "change"]);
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

    let mut terminal = world.runs(&["login", "add", "New"]);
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
    for signal in SIGNALS {
        is_cancelled_by(&world, &ASKING_FOR_A_NEW_PASSWORD, |_, process| {
            send(signal, process);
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
            r#"trap : HUP; "$0" master change; echo "$?" >status.new; mv status.new status.txt"#,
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

struct ShownKey {
    world: World,
    terminal: Terminal,
    process: String,
    key: String,
}

impl ShownKey {
    fn of((command, answer): CommandThatShowsANewKey) -> Self {
        let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
        if command == FILE_INIT {
            fs::remove_file(world.vault_file()).unwrap();
        }
        let mut terminal = world.runs_in_a_terminal_that_stays(&command);
        let process = terminal.process_of_the_program();
        answer(&mut terminal, &made.recovery_key);
        Self {
            key: terminal.see_the_new_recovery_key(),
            world,
            terminal,
            process,
        }
    }

    fn leaves_the_screen_after(mut self, end: impl FnOnce(&mut Terminal, &str)) {
        let before = fs::read(self.world.vault_file()).ok();

        end(&mut self.terminal, &self.process);

        self.terminal
            .expect(&format!("{CLEARED}{SCREEN_OF_BEFORE}"));
        self.terminal.expect(CANCELLED);
        self.terminal.goes_on_after(130);
        let afterwards = self.terminal.screen_after(SCREEN_OF_BEFORE);
        assert!(self.key.split('-').all(|group| !afterwards.contains(group)));
        assert!(!afterwards.contains(QUESTION_FOR_A_FOLDER));
        assert_eq!(self.terminal.screen().matches(OTHER_SCREEN).count(), 1);
        assert_eq!(before, fs::read(self.world.vault_file()).ok());
    }
}

#[test]
fn ctrl_c_and_ctrl_d_on_the_screen_of_a_recovery_key_clear_it_and_go_back_and_a_letter_does_not() {
    let [recovery_key, ..] = COMMANDS_THAT_SHOW_A_NEW_KEY;
    for key in [CTRL_C, CTRL_D] {
        ShownKey::of(recovery_key).leaves_the_screen_after(|terminal, _| {
            terminal.press("x");
            terminal.press(key);
        });
    }
}

#[test]
fn a_signal_on_the_screen_of_a_recovery_key_clears_it_and_goes_back_to_the_screen_before() {
    for (command, signal) in COMMANDS_THAT_SHOW_A_NEW_KEY.into_iter().zip(SIGNALS) {
        ShownKey::of(command).leaves_the_screen_after(|_, process| send(signal, process));
    }
}

#[test]
fn a_signal_before_the_screen_of_a_recovery_key_and_after_it_clears_no_screen() {
    let world = vault_with_mail();
    let before = world.bytes();
    let before_that_screen: fn(&mut Terminal) = |_| {};
    let after_that_screen: fn(&mut Terminal) = |terminal| {
        terminal.unlock();
        terminal.see_the_new_recovery_key();
        terminal.type_line("");
    };
    for (signal, go_there, prompt) in [
        ("-HUP", before_that_screen, PROMPT),
        ("-INT", after_that_screen, QUESTION_FOR_A_FOLDER),
    ] {
        let mut terminal = world.runs_in_a_terminal_that_stays(&["master", "recovery-key"]);
        let process = terminal.process_of_the_program();
        go_there(&mut terminal);
        terminal.expect(prompt);

        send(signal, &process);

        terminal.expect(CANCELLED);
        terminal.goes_on_after(130);
        let afterwards = terminal.screen_after(prompt);
        assert!(!afterwards.contains(CLEARED) && !afterwards.contains(SCREEN_OF_BEFORE));
        assert!(before == world.bytes());
    }
}

#[test]
fn a_few_words_alone_are_a_yes() {
    for answer in [" Y ", "yes", "예", "네", "ㅇ"] {
        let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
        let mut terminal = world.runs(&["login", "remove", "Mail"]);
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
        let mut terminal = world.runs(&["login", "remove", "Mail"]);
        terminal.unlock();
        terminal.answer("(y/N) ", answer);
        terminal.expect(CANCELLED);
        terminal.ends_with(130);
    }
    assert!(before == world.bytes());
}
