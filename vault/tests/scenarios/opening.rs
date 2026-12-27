#![cfg(test)]

use crate::support::{list_of, World, MAIL, PASSWORD};
use crate::terminal::PROMPT;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use vault_file::sealed::seal;

const WRONG: &str = "비밀번호가 올바르지 않습니다.";
const SAYS_INTO_FILES: &str = r#""$0" login list >output.txt 2>error.txt"#;

fn vault_with_mail() -> World {
    World::with_a_vault_of(&list_of(&[MAIL])).0
}

#[test]
fn the_third_password_may_be_the_right_one() {
    let world = vault_with_mail();
    let mut terminal = world.runs(&["login", "list"]);
    for _ in 0..2 {
        terminal.answer(PROMPT, "wrong password");
        terminal.expect(WRONG);
    }
    terminal.unlock();
    terminal.expect("Mail");
    terminal.ends_with(0);
    assert_eq!(terminal.screen().matches(WRONG).count(), 2);
}

#[test]
fn three_wrong_passwords_end_the_command() {
    let world = vault_with_mail();
    let mut terminal = world.runs(&["login", "list"]);
    for _ in 0..3 {
        terminal.answer(PROMPT, "wrong password");
    }
    terminal.expect("vault: 비밀번호가 세 번 틀렸습니다.\r\n");
    terminal.ends_with(1);
    let screen = terminal.screen();
    assert_eq!(screen.matches(PROMPT).count(), 3);
    assert_eq!(screen.matches(WRONG).count(), 2);
}

#[test]
fn a_command_without_a_vault_names_the_way_to_one() {
    let world = World::new();
    for line in [
        &["login", "add", "New"][..],
        &["login", "list"],
        &["login", "remove", "Mail"],
        &[
            "key",
            "add",
            "records",
            "--vault",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com/",
        ],
        &["key", "list", "--vault"],
        &["key", "remove", "records", "--vault"],
        &["master", "change"],
        &["master", "recover"],
        &["master", "recovery-key"],
    ] {
        let mut terminal = world.runs(line);
        terminal.ends_with(1);
        assert_eq!(
            terminal.screen(),
            format!(
                "vault: 금고가 없습니다: {}\r\n먼저 vault file init 을 실행하세요.\r\n",
                world.vault_file().display()
            ),
            "{line:?}"
        );
    }
}

fn is_refused_with_one_sentence(world: &World, sentence: &str) {
    let mut terminal = world.runs_in_a_shell(SAYS_INTO_FILES);
    terminal.ends_with(1);
    let said = |name: &str| fs::read_to_string(world.folder.join(name)).unwrap();
    assert_eq!(said("output.txt"), "");
    let error = said("error.txt");
    assert!(error.starts_with(&format!("vault: {sentence}")), "{error}");
    assert_eq!(error.lines().count(), 1, "{error}");
    assert!(!terminal.screen().contains("비밀번호"));
}

#[test]
fn a_file_of_another_form_is_refused_with_one_sentence() {
    let world = World::new();
    fs::write(world.vault_file(), "{}").unwrap();
    is_refused_with_one_sentence(&world, "금고 파일이 아닙니다");
    assert_eq!(world.bytes(), b"{}");
}

#[test]
fn a_configuration_that_cannot_be_read_is_told_with_one_sentence() {
    let world = World::new();
    world.write_the_configuration("{");
    let mut terminal =
        world.runs_in_a_shell(r#"unset VAULT_FILE; "$0" login list >output.txt 2>error.txt"#);

    terminal.ends_with(1);

    assert_eq!(fs::read(world.folder.join("output.txt")).unwrap(), b"");
    let error = fs::read_to_string(world.folder.join("error.txt")).unwrap();
    assert!(
        error.starts_with("vault: 예상하지 못한 오류: 설정 파일을 읽을 수 없습니다"),
        "{error}"
    );
    assert_eq!(error.lines().count(), 1, "{error}");
    assert!(!terminal.screen().contains("비밀번호"));
    assert_eq!(fs::read(world.configuration_file()).unwrap(), b"{");
}

#[test]
fn a_file_that_the_user_may_not_read_is_told_with_one_sentence() {
    let world = vault_with_mail();
    let before = world.bytes();
    fs::set_permissions(world.vault_file(), Permissions::from_mode(0o000)).unwrap();

    is_refused_with_one_sentence(&world, "");

    fs::set_permissions(world.vault_file(), Permissions::from_mode(0o600)).unwrap();
    assert!(before == world.bytes());
}

fn text_of_the_file(world: &World) -> String {
    String::from_utf8(world.bytes()).unwrap()
}

#[test]
fn a_file_with_each_fault_of_its_form_is_refused_before_a_secret_is_asked_for() {
    let world = vault_with_mail();
    let text = text_of_the_file(&world);
    let id = world.vault().id().to_owned();
    for (part, fault) in [
        ("\"format\": \"chrome-vault\"", "\"format\": \"another\""),
        ("\"version\": 1", "\"version\": 2"),
        (id.as_str(), ""),
        ("\"recovery\"", "\"later\""),
        ("\"PBKDF2-SHA256\"", "\"scrypt\""),
        ("\"HKDF-SHA256\"", "\"scrypt\""),
        ("\"salt\"", "\"later\""),
        ("\"wrapped\"", "\"later\""),
        ("\"iv\"", "\"later\""),
        ("\"ct\"", "\"later\""),
        ("\"password\": {", "\"password\": null, \"later\": {"),
        ("600000", "99999"),
        ("600000", "10000001"),
        ("{", "no JSON {"),
    ] {
        let faulty = text.replace(part, fault);
        assert_ne!(faulty, text, "{part}");
        fs::write(world.vault_file(), &faulty).unwrap();

        is_refused_with_one_sentence(&world, "");

        assert_eq!(text_of_the_file(&world), faulty);
    }
}

#[test]
fn a_later_version_is_told_with_its_number() {
    let world = vault_with_mail();
    let later = text_of_the_file(&world).replace("\"version\": 1", "\"version\": 2");
    fs::write(world.vault_file(), later).unwrap();
    is_refused_with_one_sentence(&world, "지원하지 않는 금고 버전입니다: 2\n");
}

#[test]
fn a_byte_that_changed_in_the_entries_is_told_apart_from_a_wrong_password() {
    let world = vault_with_mail();
    let text = text_of_the_file(&world);
    let (before, data) = text.split_once("\"data\"").unwrap();
    let (iv, bytes) = data.split_once("\"ct\": \"").unwrap();
    let first = if bytes.starts_with('A') { "B" } else { "A" };
    let rest = bytes.get(1..).unwrap();
    let changed = format!("{before}\"data\"{iv}\"ct\": \"{first}{rest}");
    fs::write(world.vault_file(), &changed).unwrap();
    let mut terminal = world.runs(&["login", "list"]);

    terminal.unlock();

    terminal
        .expect("vault: 금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다\r\n");
    terminal.ends_with(1);
    assert_eq!(text_of_the_file(&world), changed);
}

#[test]
fn entries_of_another_form_are_refused_after_the_password() {
    let (world, made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let text = text_of_the_file(&world);
    for entries in ["{}", "null", "[1]"] {
        let aad = format!("chrome-vault/v1/{}/data", made.vault.id());
        let sealed = seal(made.key.bytes(), entries.as_bytes(), &aad).unwrap();
        let (before, _data) = text.split_once("\"data\"").unwrap();
        let changed = format!(
            "{before}\"data\": {}}}\n",
            serde_json::to_string(&sealed).unwrap()
        );
        fs::write(world.vault_file(), &changed).unwrap();
        for line in [&["login", "list"][..], &["login", "add", "New"]] {
            let mut terminal = world.runs(line);
            terminal.answer(PROMPT, PASSWORD);
            terminal.expect("vault: 금고 데이터 구조가 올바르지 않습니다\r\n");
            terminal.ends_with(1);
            assert!(!terminal.screen().contains("이메일"));
        }
        assert_eq!(text_of_the_file(&world), changed);
    }
}
