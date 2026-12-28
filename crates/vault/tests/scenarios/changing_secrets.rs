#![cfg(test)]

use crate::support::{list_of, vault_with, World, MAIL, PASSWORD};
use crate::terminal::{Terminal, CTRL_C, PROMPT};
use std::fs;
use vault_file::changing::NewVault;

const PROMPT_FOR_A_KEY: &str = "복구 키 (입력은 화면에 보이지 않음): ";
const NEW_PASSWORD: &str = "another long secret";
const NEW: &str = "새 마스터 비밀번호";
const NO_KEY: &str = "복구 키 형식이 올바르지 않습니다 (XXXX-XXXX-… 8묶음, 32글자)";

fn vault_with_mail() -> (World, NewVault) {
    World::with_a_vault_of(&list_of(&[MAIL]))
}

#[test]
fn another_password_opens_the_vault_in_the_place_of_the_first() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["master", "change"]);
    terminal.unlock();
    terminal.answer_twice(NEW, NEW_PASSWORD);
    terminal.expect("마스터 비밀번호를 바꿨습니다. 이 파일의 옛 사본(백업)은 옛 비밀번호로 계속 열리니 지우세요.\r\n");
    terminal.ends_with(0);
    assert!(world.opens_with_the_password(NEW_PASSWORD));
    assert!(world.opens_with_the_recovery_key(&made.recovery_key));
    assert!(!world.opens_with_the_password(PASSWORD));
    assert_eq!(world.titles(&made.key), ["Mail"]);
}

#[test]
fn a_recovery_key_that_is_typed_gives_two_new_secrets_and_ends_the_old_ones() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    terminal.answer_twice(NEW, NEW_PASSWORD);
    let new_key = terminal.save_the_new_recovery_key_into("~/keys");
    terminal.expect("새 마스터 비밀번호와 새 복구 키를 적용했습니다.\r\n");
    terminal.ends_with(0);
    assert!(terminal
        .screen()
        .starts_with(&format!("{PROMPT_FOR_A_KEY}\r\n{NEW}: \r\n")));
    assert!(world.opens_with_the_password(NEW_PASSWORD));
    assert!(world.opens_with_the_recovery_key(&new_key));
    assert!(!world.opens_with_the_password(PASSWORD));
    assert!(!world.opens_with_the_recovery_key(&made.recovery_key));
    assert_eq!(world.titles(&made.key), ["Mail"]);
}

#[test]
fn three_wrong_recovery_keys_end_the_command() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    let of_another_vault = vault_with("[]").recovery_key;
    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer(PROMPT_FOR_A_KEY, &of_another_vault);
    terminal.expect("복구 키가 올바르지 않습니다.\r\n");
    terminal.answer(PROMPT_FOR_A_KEY, "no recovery key");
    terminal.expect(&format!("{NO_KEY}.\r\n"));
    terminal.answer(PROMPT_FOR_A_KEY, &of_another_vault);
    terminal.expect("vault: 복구 키가 올바르지 않습니다\r\n");
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn a_text_of_another_length_or_with_another_letter_is_no_recovery_key() {
    let (world, _made) = vault_with_mail();
    let mut terminal = world.runs(&["master", "recover"]);
    for typed in ["0".repeat(31), "0".repeat(33)] {
        terminal.answer(PROMPT_FOR_A_KEY, &typed);
        terminal.expect(&format!("{NO_KEY}.\r\n"));
    }
    terminal.answer(PROMPT_FOR_A_KEY, &format!("{}U", "0".repeat(31)));
    terminal.expect(&format!("vault: {NO_KEY}\r\n"));
    terminal.ends_with(1);
}

#[test]
fn a_new_recovery_key_that_is_not_kept_leaves_the_old_secrets() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
    terminal.answer_twice(NEW, NEW_PASSWORD);
    terminal.see_the_new_recovery_key();
    terminal.press(CTRL_C);
    terminal.ends_with(130);
    assert!(world.opens_with_the_password(PASSWORD));
    assert!(world.opens_with_the_recovery_key(&made.recovery_key));
}

#[test]
fn another_recovery_key_opens_the_vault_in_the_place_of_the_first() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["master", "recovery-key"]);
    terminal.unlock();
    let new_key = terminal.save_the_new_recovery_key_into("~/keys");
    terminal.expect("복구 키를 새로 발급했습니다.\r\n");
    terminal.ends_with(0);
    assert!(world.opens_with_the_recovery_key(&new_key));
    assert!(world.opens_with_the_password(PASSWORD));
    assert!(!world.opens_with_the_recovery_key(&made.recovery_key));
}

#[test]
fn a_word_too_many_and_an_option_of_another_command_count_for_nothing_at_each_command_that_asks() {
    type Answers = fn(&mut Terminal, &str);
    let commands: [(&[&str], Answers, &str); 4] = [
        (
            &["login", "remove", "Mail", "extra", "--dir", "D"],
            |terminal, _key| {
                terminal.unlock();
                terminal.answer("\"Mail\" 항목을 지울까요? (y/N) ", "y");
            },
            "지웠습니다: Mail\r\n",
        ),
        (
            &["master", "change", "extra", "--url", "x"],
            |terminal, _key| {
                terminal.unlock();
                terminal.answer_twice(NEW, NEW_PASSWORD);
            },
            "마스터 비밀번호를 바꿨습니다.",
        ),
        (
            &["master", "recover", "extra", "--url", "x"],
            |terminal, key| {
                terminal.answer(PROMPT_FOR_A_KEY, key);
                terminal.answer_twice(NEW, NEW_PASSWORD);
                terminal.note_the_new_recovery_key();
            },
            "새 마스터 비밀번호와 새 복구 키를 적용했습니다.\r\n",
        ),
        (
            &["master", "recovery-key", "extra", "--url", "x"],
            |terminal, _key| {
                terminal.unlock();
                terminal.note_the_new_recovery_key();
            },
            "복구 키를 새로 발급했습니다.\r\n",
        ),
    ];
    for (line, answer, told) in commands {
        let (world, made) = vault_with_mail();
        let before = world.bytes();
        let mut terminal = world.runs(line);
        answer(&mut terminal, &made.recovery_key);
        terminal.expect(told);
        terminal.ends_with(0);
        assert!(before != world.bytes(), "{line:?}");
    }

    let world = World::new();
    let mut terminal = world.runs(&["file", "init", "extra", "--url", "x"]);
    terminal.answer_twice("마스터 비밀번호 (10자 이상)", PASSWORD);
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
    assert!(world.opens_with_the_password(PASSWORD));
}

fn recovers_with_the_file(world: &World, name: &str, text: &str) -> Terminal {
    fs::write(world.folder.join(name), text).unwrap();
    world.runs(&["master", "recover", "--key-file", name])
}

fn goes_on(terminal: &mut Terminal, name: &str) {
    terminal.expect(&format!("복구 키 파일을 확인했습니다: {name}\r\n"));
    terminal.expect(&format!("{NEW}: "));
    assert!(!terminal.screen().contains(PROMPT_FOR_A_KEY));
}

fn is_refused(terminal: &mut Terminal, sentence: &str) {
    terminal.expect(&format!("vault: {sentence}"));
    terminal.ends_with(1);
    let screen = terminal.screen();
    assert!(!screen.contains(PROMPT) && !screen.contains(PROMPT_FOR_A_KEY));
}

#[test]
fn a_recovery_key_is_read_from_the_file_that_a_command_wrote() {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer_twice("마스터 비밀번호 (10자 이상)", PASSWORD);
    terminal.save_the_new_recovery_key_into("~/keys");
    terminal.expect("저장했습니다: ");
    terminal.expect("\r\n");
    let screen = terminal.screen_after("저장했습니다: ");
    let file = screen.lines().next().unwrap();
    terminal.ends_with(0);

    let mut terminal = world.runs(&["master", "recover", "--key-file", file]);
    goes_on(&mut terminal, file);
}

#[test]
fn the_first_recovery_key_of_a_file_is_taken_in_either_case() {
    let (world, made) = vault_with_mail();
    let key = made.recovery_key.as_str();
    let of_another_vault = vault_with("[]").recovery_key;
    let of_another_vault = of_another_vault.as_str();
    for text in [key.to_lowercase(), format!("{key}\n{of_another_vault}\n")] {
        goes_on(
            &mut recovers_with_the_file(&world, "key.txt", &text),
            "key.txt",
        );
    }
}

#[test]
fn a_zero_of_a_recovery_key_is_read_from_the_letter_o() {
    let (world, made) = (0..100)
        .map(|_| vault_with_mail())
        .find(|(_, made)| made.recovery_key.contains('0'))
        .unwrap();
    let text = made.recovery_key.replace('0', "O");
    goes_on(
        &mut recovers_with_the_file(&world, "key.txt", &text),
        "key.txt",
    );
}

#[test]
fn a_file_that_opens_nothing_is_named() {
    let (world, made) = vault_with_mail();
    let before = world.bytes();
    let of_another_vault = vault_with("[]").recovery_key;
    let of_another_vault = of_another_vault.as_str();
    let key = made.recovery_key.as_str();
    let holds_none = "key.txt 에서 복구 키(XXXX-XXXX-… 8묶음)를 찾지 못했습니다.\r\n";
    let opens_nothing =
        "key.txt 의 복구 키로 금고를 열 수 없습니다 (이미 폐기된 키일 수 있습니다).\r\n";
    for (text, sentence) in [
        (key.replace('-', ""), holds_none),
        (String::from("hello"), holds_none),
        (of_another_vault.to_owned(), opens_nothing),
        (format!("{of_another_vault}\n{key}\n"), opens_nothing),
    ] {
        is_refused(
            &mut recovers_with_the_file(&world, "key.txt", &text),
            sentence,
        );
    }
    is_refused(
        &mut world.runs(&["master", "recover", "--key-file", "absent.txt"]),
        "복구 키 파일을 읽을 수 없습니다: absent.txt",
    );
    assert!(before == world.bytes());
}
