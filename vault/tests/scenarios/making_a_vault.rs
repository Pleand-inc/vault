#![cfg(test)]

use crate::support::{list_of, names_in, vault_with, World, MAIL, PASSWORD};
use crate::terminal::{last_characters_of, CTRL_C, PROMPT, QUESTION_FOR_A_FOLDER};
use unicode_normalization::UnicodeNormalization;
use vault_file::form::Vault;

const LABEL: &str = "마스터 비밀번호 (10자 이상)";
const TOO_SHORT: &str = "마스터 비밀번호는 10자 이상이어야 합니다.";
const DIFFERENT: &str = "두 번 입력한 값이 다릅니다.";
const MADE: &str = "금고를 만들었습니다. vault login add <이름> 으로 항목을 추가하세요.\r\n";

pub fn make_a_vault(world: &World) -> String {
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer_twice(LABEL, PASSWORD);
    let key = terminal.note_the_new_recovery_key();
    terminal.expect(MADE);
    terminal.ends_with(0);
    key
}

#[test]
fn a_new_vault_is_empty_and_opens_with_both_secrets() {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer_twice(LABEL, PASSWORD);
    let key = terminal.save_the_new_recovery_key_into("~/keys");
    terminal.expect(MADE);
    terminal.ends_with(0);
    let screen = terminal.screen();
    assert!(screen.starts_with(&format!(
        "새 금고를 만듭니다: {}\r\n{LABEL}: ",
        world.vault_file().display()
    )));
    assert!(screen.ends_with(MADE));

    for (list, said) in [
        (
            &["login", "list"][..],
            "저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.",
        ),
        (
            &["key", "list", "--vault"],
            "금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.",
        ),
    ] {
        let mut terminal = world.runs(list);
        terminal.unlock();
        terminal.ends_with(0);
        assert_eq!(terminal.screen(), format!("{PROMPT}\r\n{said}\r\n"));
    }

    let mut terminal = world.runs(&["master", "recover"]);
    terminal.answer("복구 키 (입력은 화면에 보이지 않음): ", &key);
    terminal.answer_twice("새 마스터 비밀번호", "another long secret");
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
}

#[test]
fn no_vault_is_made_for_a_recovery_key_that_is_not_kept() {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer_twice(LABEL, PASSWORD);
    terminal.see_the_new_recovery_key();
    assert!(!world.vault_file().exists());

    terminal.press(CTRL_C);

    terminal.ends_with(130);
    assert!(!world.vault_file().exists());
}

#[test]
fn a_vault_that_is_there_is_not_written_over() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let before = world.bytes();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.ends_with(1);
    assert_eq!(
        terminal.screen(),
        format!(
            "vault: 이미 금고가 있습니다: {}\r\n",
            world.vault_file().display()
        )
    );
    assert!(before == world.bytes());
}

#[test]
fn a_vault_that_came_meanwhile_is_not_written_over_and_the_file_of_the_key_goes() {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer_twice(LABEL, PASSWORD);
    terminal.see_the_new_recovery_key();
    let of_the_other_program: Vault = vault_with(&list_of(&[MAIL])).vault;
    world.write(&of_the_other_program);
    let before = world.bytes();
    terminal.type_line("");
    terminal.save_the_recovery_key_into("~/keys");

    terminal.expect("vault: 그 사이 다른 곳에서 금고가 만들어졌습니다.\r\n");

    terminal.ends_with(1);
    assert!(before == world.bytes());
    assert_eq!(names_in(&world.home().join("keys")), ["README.md"]);
}

fn is_refused_and_then_taken(refused: &str, taken: &str) {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    let prompt = format!("{LABEL}: ");
    terminal.answer(&prompt, refused);
    terminal.expect(TOO_SHORT);
    terminal.answer_twice(LABEL, taken);
    terminal.note_the_new_recovery_key();
    terminal.expect(MADE);
    terminal.ends_with(0);
    assert!(world.opens_with_the_password(taken));
}

#[test]
fn a_password_has_ten_characters() {
    is_refused_and_then_taken("가나다라마바사아자", "가나다라마바사아자차");
}

#[test]
fn a_character_of_a_password_is_a_code_point() {
    let decomposed: String = "한글금고".nfd().collect();
    assert_eq!(decomposed.chars().count(), 11);
    is_refused_and_then_taken(&"😀".repeat(9), &decomposed);
}

#[test]
fn two_passwords_that_differ_are_asked_for_again() {
    let world = World::new();
    let mut terminal = world.runs(&["file", "init"]);
    terminal.answer(&format!("{LABEL}: "), PASSWORD);
    terminal.answer(&format!("{LABEL} 확인: "), "correct horse batterz");
    terminal.expect(DIFFERENT);
    terminal.answer_twice(LABEL, "another long secret");
    terminal.note_the_new_recovery_key();
    terminal.ends_with(0);
    assert!(world.opens_with_the_password("another long secret"));
}

#[test]
fn three_short_passwords_end_the_command() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let before = world.bytes();
    let mut terminal = world.runs(&["master", "change"]);
    terminal.unlock();
    for _ in 0..3 {
        terminal.answer("새 마스터 비밀번호: ", "nine char");
        terminal.expect(TOO_SHORT);
    }
    terminal.expect("vault: 마스터 비밀번호 설정을 그만둡니다.\r\n");
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn a_folder_that_was_asked_for_three_times_is_not_asked_for_again() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let mut terminal = world.runs(&["master", "recovery-key"]);
    terminal.unlock();
    let key = terminal.see_the_new_recovery_key();
    terminal.type_line("");
    for _ in 0..3 {
        terminal.answer(QUESTION_FOR_A_FOLDER, "~/keys");
        terminal.answer("저장할까요? (y/N) ", "n");
    }
    terminal.answer("마지막 4글자를 입력하세요: ", last_characters_of(&key));
    terminal.ends_with(0);
    assert_eq!(terminal.screen().matches(QUESTION_FOR_A_FOLDER).count(), 3);
    assert!(!world.home().join("keys").exists());
    assert!(world.opens_with_the_recovery_key(&key));
}
