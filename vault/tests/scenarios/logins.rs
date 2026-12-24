#![cfg(test)]

use crate::support::{fields_in, fields_of, list_of, quoted, World, MAIL, PASSWORD};
use crate::terminal::{Terminal, PROMPT};
use vault_file::changing::NewVault;
use vault_file::entry::{Entry, Field};

const EMAIL: &str = "new@example.com";
const SECRET: &str = "S3cret!pw#42";
const QUESTION: &str = "\"Mail\" 항목이 이미 있습니다. 수정할까요? (y/N) ";
const EMAIL_UNLESS_KEPT: &str = "이메일 (Enter: 기존 값 유지): ";
const PASSWORD_UNLESS_KEPT: &str = "비밀번호 (Enter: 기존 값 유지): ";

fn vault_with_mail() -> (World, NewVault) {
    World::with_a_vault_of(&list_of(&[MAIL]))
}

pub fn give_a_login(terminal: &mut Terminal) {
    terminal.unlock();
    terminal.answer("이메일: ", EMAIL);
    terminal.answer_twice("비밀번호", SECRET);
}

fn adds_a_login(world: &World, arguments: &[&str]) {
    let mut terminal = world.runs(&[&["add"], arguments].concat());
    give_a_login(&mut terminal);
    terminal.expect("저장했습니다: ");
    terminal.ends_with(0);
}

fn entry_named(world: &World, made: &NewVault, name: &str) -> Entry {
    let entries = world.entries(&made.key);
    let mut named = entries
        .into_iter()
        .filter(|entry| entry.text(Field::Title) == name);
    let entry = named.next().unwrap();
    assert!(named.next().is_none());
    entry
}

#[test]
fn a_login_is_added_with_the_email_shown_and_the_password_not() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["add", "Bank"]);

    give_a_login(&mut terminal);
    terminal.ends_with(0);

    assert!(terminal.screen().replace('\r', "").ends_with(&format!(
        "이메일: {EMAIL}\n비밀번호: \n비밀번호 확인: \n저장했습니다: Bank\n"
    )));
    let bank = entry_named(&world, &made, "Bank");
    assert_eq!(bank.text(Field::Username), EMAIL);
    assert_eq!(bank.text(Field::Password), SECRET);
    assert_eq!(bank.text(Field::Url), "");
    assert_eq!(world.titles(&made.key), ["Mail", "Bank"]);
}

#[test]
fn an_empty_email_is_no_user_name() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["add", "Bank"]);
    terminal.unlock();
    terminal.answer("이메일: ", "");
    terminal.answer_twice("비밀번호", SECRET);
    terminal.ends_with(0);
    assert_eq!(terminal.screen().matches("이메일: ").count(), 1);
    let bank = entry_named(&world, &made, "Bank");
    assert_eq!(bank.text(Field::Username), "");
    assert_eq!(bank.text(Field::Password), SECRET);
}

#[test]
fn a_password_that_is_empty_and_two_that_differ_are_asked_for_again() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["add", "Bank"]);
    terminal.unlock();
    terminal.answer("이메일: ", EMAIL);
    terminal.answer("비밀번호: ", "");
    terminal.expect("비어 있을 수 없습니다.\r\n");
    terminal.answer("비밀번호: ", "one");
    terminal.answer("비밀번호 확인: ", "two");
    terminal.expect("두 번 입력한 값이 다릅니다.\r\n");
    terminal.answer_twice("비밀번호", SECRET);
    terminal.ends_with(0);
    assert_eq!(
        entry_named(&world, &made, "Bank").text(Field::Password),
        SECRET
    );
}

#[test]
fn three_passwords_that_differ_end_the_command() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    let mut terminal = world.runs(&["add", "Bank"]);
    terminal.unlock();
    terminal.answer("이메일: ", EMAIL);
    for _ in 0..3 {
        terminal.answer("비밀번호: ", "one");
        terminal.answer("비밀번호 확인: ", "two");
    }
    terminal.expect("vault: 비밀번호 입력을 그만둡니다.\r\n");
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn a_login_without_a_name_is_refused_before_the_password() {
    let (world, _made) = vault_with_mail();
    let mut terminal = world.runs(&["add"]);
    terminal.ends_with(1);
    assert_eq!(
        terminal.screen(),
        "vault: 이름을 주세요: vault add <이름>\r\n"
    );
}

#[test]
fn a_word_too_many_and_an_option_of_another_command_count_for_nothing() {
    let (world, made) = vault_with_mail();
    adds_a_login(&world, &["Bank", "extra"]);
    assert_eq!(world.titles(&made.key), ["Mail", "Bank"]);

    let mut terminal = world.runs(&["list", "extra", "--url", "x"]);
    terminal.unlock();
    terminal.expect("Bank\r\n");
    terminal.expect("Mail  ·  mail.example.com\r\n");
    terminal.expect("2개");
    terminal.ends_with(0);
}

#[test]
fn a_login_holds_the_origin_of_the_address_in_both_forms_of_the_option() {
    let (world, made) = vault_with_mail();
    for (name, option, address) in [
        (
            "One",
            &["--url", "one.example.com"][..],
            "https://one.example.com",
        ),
        ("Two", &["--url=two.example.com"], "https://two.example.com"),
        (
            "Path",
            &["--url", "Bank.example.com/login?next=1"],
            "https://bank.example.com",
        ),
        (
            "Port",
            &["--url", "http://localhost:3000/a"],
            "http://localhost:3000",
        ),
        (
            "Port of https",
            &["--url", "https://a.example.com:443"],
            "https://a.example.com",
        ),
        ("Spaces", &["--url", " "], ""),
        ("Name", &["--url", "http://localhost"], "http://localhost"),
        (
            "Four",
            &["--url", "http://127.0.0.1:8080"],
            "http://127.0.0.1:8080",
        ),
        ("Six", &["--url", "http://[::1]:3000"], "http://[::1]:3000"),
    ] {
        adds_a_login(&world, &[&[name], option].concat());
        assert_eq!(
            entry_named(&world, &made, name).text(Field::Url),
            address,
            "{name}"
        );
    }
}

#[test]
fn an_address_that_no_login_can_hold_is_named_before_the_password() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    for address in [
        "ftp://example.com",
        "https://금고.example",
        "intranet",
        "https://exa mple.com",
    ] {
        let mut terminal = world.runs(&["add", "New", "--url", address]);
        terminal.expect("vault: ");
        terminal.expect(address);
        terminal.ends_with(1);
        assert!(!terminal.screen().contains("비밀번호"));
    }
    assert!(before == world.bytes());
}

#[test]
fn another_password_leaves_the_rest_of_the_login() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["add", "mail"]);
    terminal.unlock();
    terminal.answer(QUESTION, "y");
    terminal.answer(EMAIL_UNLESS_KEPT, "");
    terminal.answer(PASSWORD_UNLESS_KEPT, SECRET);
    terminal.answer("비밀번호 확인: ", SECRET);
    terminal.expect("수정했습니다: mail\r\n");
    terminal.ends_with(0);

    let screen = terminal.screen();
    assert!(!screen.contains("alice@example.com") && !screen.contains("old-secret-1"));
    let entries = world.entries(&made.key);
    assert_eq!(entries.len(), 1);
    let mut changed = fields_of(&entries[0]);
    let mut expected = fields_in(MAIL);
    expected.insert("password".to_owned(), quoted(SECRET));
    let written_at = changed.remove("updatedAt");
    assert_ne!(written_at, expected.remove("updatedAt"));
    assert_eq!(written_at, changed.remove("passwordChangedAt"));
    assert_eq!(changed, expected);
}

#[test]
fn another_email_and_another_address_leave_the_password() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["add", "Mail", "--url", "post.example.com"]);
    terminal.unlock();
    terminal.answer(QUESTION, "y");
    terminal.answer(EMAIL_UNLESS_KEPT, EMAIL);
    terminal.answer(PASSWORD_UNLESS_KEPT, "");
    terminal.expect("수정했습니다: Mail\r\n");
    terminal.ends_with(0);
    let mail = entry_named(&world, &made, "Mail");
    assert_eq!(mail.text(Field::Username), EMAIL);
    assert_eq!(mail.text(Field::Url), "https://post.example.com");
    assert_eq!(mail.text(Field::Password), "old-secret-1");
}

#[test]
fn a_change_that_is_not_confirmed_asks_for_no_email() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    let mut terminal = world.runs(&["add", "Mail"]);
    terminal.unlock();
    terminal.answer(QUESTION, "n");
    terminal.ends_with(130);
    assert!(!terminal.screen().contains("이메일"));
    assert!(before == world.bytes());
}

fn login(name: &str, address: &str) -> String {
    format!(
        r#"{{"id":"{name}","title":"{name}","url":"{address}","username":"alice@example.com","password":"old-secret-1","notes":"a note"}}"#
    )
}

#[test]
fn the_list_shows_names_and_addresses_in_order_and_nothing_else() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        &login("beta", "https://b.example.com"),
        &login("Alpha", "http://localhost:3000"),
        &login("gamma", ""),
    ]));
    let mut terminal = world.runs(&["list"]);
    terminal.answer(PROMPT, PASSWORD);
    terminal.ends_with(0);
    assert_eq!(
        terminal.screen(),
        format!(
            "{PROMPT}\r\nAlpha  ·  http://localhost:3000\r\nbeta  ·  b.example.com\r\ngamma\r\n\r\n3개\r\n"
        )
    );
}

#[test]
fn the_list_shows_a_port_at_https() {
    let (world, _made) =
        World::with_a_vault_of(&list_of(&[&login("beta", "https://b.example.com:8443")]));
    let mut terminal = world.runs(&["list"]);
    terminal.unlock();
    terminal.expect("\r\nbeta  ·  b.example.com:8443\r\n");
    terminal.ends_with(0);
}

#[test]
fn an_entry_is_taken_out_by_its_name_in_either_case() {
    let (world, made) = vault_with_mail();
    let mut terminal = world.runs(&["rm", "MAIL"]);
    terminal.unlock();
    terminal.answer("\r\n\"Mail\" 항목을 지울까요? (y/N) ", "y");
    terminal.expect("지웠습니다: Mail\r\n");
    terminal.ends_with(0);
    assert!(world.entries(&made.key).is_empty());
}

#[test]
fn a_name_that_no_entry_has_is_told_with_the_entries_that_are_like_it() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    for (line, said) in [
        (
            &["rm", "mai"][..],
            "비슷한 항목: Mail\r\nvault: \"mai\" 항목이 없습니다.\r\n",
        ),
        (&["rm", "Bank"], "vault: \"Bank\" 항목이 없습니다.\r\n"),
        (&["rm"], "vault: 항목 이름을 주세요.\r\n"),
    ] {
        let mut terminal = world.runs(line);
        terminal.unlock();
        terminal.ends_with(1);
        assert_eq!(terminal.screen(), format!("{PROMPT}\r\n{said}"));
    }
    assert!(before == world.bytes());
}
