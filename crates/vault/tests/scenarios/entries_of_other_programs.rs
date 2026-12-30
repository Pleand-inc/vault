#![cfg(test)]

use crate::keys::{
    give_a_value, is_refused_after_the_password, key_of, shown_by, ADD_RECORDS, VALUE,
};
use crate::logins::give_a_login;
use crate::support::{entries_from, fields_of, list_of, quoted, Fields, World};
use crate::terminal::Terminal;
use std::collections::BTreeMap;
use vault_file::changing::NewVault;
use vault_file::entry::{Entry, Field};

pub const OF_A_COMPANY: &str = r#""company":"company-a","passwordToChangeSince":"2026-12-01T09:00:00.000Z","passkeyToChangeSince":"2026-12-01T09:00:00.000Z""#;
pub const OF_A_CHANGE: &str = r#""change":{"recipe":"test-site","days":30,"later":{"tags":["a",1]}},"passwordBeingSet":{"password":"new-secret-2","since":"2026-12-22T09:00:00.000Z"},"passwordKept":[{"password":"kept-secret-1","until":"2027-01-01T09:00:00.000Z"}],"passwordChangedAt":"2026-11-21T09:00:00.000Z","changeFailure":{"at":"2026-12-21T09:00:00.000Z","count":2,"step":3}"#;
const OF_A_CHANGE_OF_A_KEY: &str = r#""change":{"issuer":"test-issuer","days":30,"later":{"tags":["a",1]}},"keyBeingMade":{"name":"db-dev-1","since":"2026-12-22T09:00:00.000Z","later":["b"]},"keysAtTheIssuer":[{"password":"kept-secret-1","endsAt":"2027-01-01T09:00:00.000Z","later":true}],"passwordChangedAt":"2026-11-21T09:00:00.000Z","changeFailure":{"at":"2026-12-21T09:00:00.000Z","reason":"no-maker","later":3}"#;
const OF_A_PASSKEY: &str = r#""passkey":{"credential":"Y3JlZGVudGlhbA==","rpId":"example.com","userHandle":"dXNlcg==","userName":"alice@example.com","privateKey":"cHJpdmF0ZSBrZXk=","addedAt":"2026-12-22T00:00:00.000Z","later":{"a":[1,"<b>"]}}"#;
const SECRET: &str = "old-secret-1";
const TYPED: &str = "typed-secret-3";
const REFUSES_A_KEY: &str =
    "\"records\" 항목에는 패스키가 있어 키로 바꿀 수 없습니다. 키에는 다른 이름을 쓰세요.";

fn login(id: &str, title: &str) -> String {
    format!(
        r#"{{"id":"{id}","title":"{title}","url":"https://mail.example.com","username":"alice@example.com","password":"{SECRET}","notes":""}}"#
    )
}

fn key(id: &str) -> String {
    key_of("", "").replace("key of ", id)
}

pub fn with(entry: &str, more: &[&str]) -> String {
    let fields = entry.strip_suffix('}').unwrap();
    format!("{fields},{}}}", more.join(","))
}

pub fn moved_to(entry: &str, id: &str) -> String {
    with(entry, &[&format!(r#""movedTo":"{id}""#)])
}

fn in_the_form_of_the_file(entry: &str) -> Fields {
    fields_of(&entries_from(&list_of(&[entry]))[0])
}

fn fields_by_id(world: &World, made: &NewVault) -> BTreeMap<String, Fields> {
    world
        .entries(&made.key)
        .iter()
        .map(|entry: &Entry| (entry.text(Field::Id).to_owned(), fields_of(entry)))
        .collect()
}

pub fn answer_as_the_command_asks(terminal: &mut Terminal, line: &[&str]) {
    match line {
        ["login", "add", ..] => give_a_login(terminal),
        ["key", "add", ..] => {
            terminal.unlock();
            give_a_value(terminal, VALUE);
        }
        [_, "remove", ..] => {
            terminal.unlock();
            terminal.answer("지울까요? (y/N) ", "y");
        }
        ["master", "change"] => {
            terminal.unlock();
            terminal.answer_twice("새 마스터 비밀번호", "another long secret");
        }
        _ => {
            terminal.unlock();
            terminal.note_the_new_recovery_key();
        }
    }
    terminal.ends_with(0);
}

fn change_the_login(terminal: &mut Terminal, email: &str, password: &str) {
    terminal.unlock();
    terminal.answer("수정할까요? (y/N) ", "y");
    terminal.answer("이메일 (Enter: 기존 값 유지): ", email);
    terminal.answer("비밀번호 (Enter: 기존 값 유지): ", password);
    if !password.is_empty() {
        terminal.answer("비밀번호 확인: ", password);
    }
    terminal.ends_with(0);
}

fn listed(world: &World) -> [String; 2] {
    [&["login", "list"][..], &["key", "list", "--vault"]].map(|list| shown_by(world, list))
}

#[test]
fn each_command_keeps_the_fields_of_the_entries_that_it_does_not_change() {
    let kept = [
        with(
            &login("shared", "shared"),
            &[OF_A_COMPANY, OF_A_CHANGE, OF_A_PASSKEY],
        ),
        moved_to(&login("old", "portal"), "new"),
        login("new", "portal"),
        with(&key("key"), &[OF_A_COMPANY]),
        with(&key("changing key"), &[OF_A_CHANGE_OF_A_KEY]),
        with(
            &key_of("production", "asked"),
            &[r#""type":"usage-fees","confirmation":"important""#],
        ),
        with(
            &key("key of other words"),
            &[r#""type":"other","confirmation":"high""#],
        ),
    ];
    let others = [login("other", "Mail"), key_of("staging", "")];
    for line in [
        &["login", "add", "New"][..],
        &["login", "remove", "Mail"],
        &[
            "key",
            "add",
            "another",
            "--vault",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com/",
        ],
        &[
            "key",
            "remove",
            "records",
            "--vault",
            "--environment",
            "staging",
        ],
        &["master", "change"],
        &["master", "recovery-key"],
    ] {
        let entries: Vec<&str> = kept.iter().chain(&others).map(String::as_str).collect();
        let (world, made) = World::with_a_vault_of(&list_of(&entries));

        answer_as_the_command_asks(&mut world.runs(line), line);

        let after = world.entries(&made.key);
        let after: Vec<Fields> = after.iter().take(kept.len()).map(fields_of).collect();
        let before: Vec<Fields> = kept
            .iter()
            .map(|entry| in_the_form_of_the_file(entry))
            .collect();
        assert_eq!(after, before, "{line:?}");
    }
}

#[test]
fn another_password_ends_what_a_change_left_and_takes_the_mark_of_a_company_away() {
    let shared = with(
        &login("shared", "shared"),
        &[OF_A_COMPANY, OF_A_CHANGE, OF_A_PASSKEY],
    );
    let (world, made) = World::with_a_vault_of(&list_of(&[&shared]));

    change_the_login(&mut world.runs(&["login", "add", "shared"]), "", TYPED);

    let after = &fields_by_id(&world, &made)["shared"];
    let mut expected = in_the_form_of_the_file(&shared);
    for ended in ["passwordToChangeSince", "passwordBeingSet", "changeFailure"] {
        expected.remove(ended).unwrap();
    }
    let written_at = after["updatedAt"].clone();
    expected.insert("password".to_owned(), quoted(TYPED));
    expected.insert("passwordChangedAt".to_owned(), written_at.clone());
    expected.insert("updatedAt".to_owned(), written_at);
    assert_eq!(*after, expected);
}

#[test]
fn a_write_that_leaves_the_password_keeps_what_a_change_left_and_the_mark() {
    let shared = with(&login("shared", "shared"), &[OF_A_COMPANY, OF_A_CHANGE]);
    for (email, password) in [("new@example.com", ""), ("", SECRET)] {
        let (world, made) = World::with_a_vault_of(&list_of(&[&shared]));

        change_the_login(
            &mut world.runs(&["login", "add", "shared"]),
            email,
            password,
        );

        let mut after = fields_by_id(&world, &made)["shared"].clone();
        let mut before = in_the_form_of_the_file(&shared);
        for fields in [&mut after, &mut before] {
            fields.remove("username");
            fields.remove("updatedAt");
        }
        assert_eq!(after, before);
    }
}

fn change_the_key(terminal: &mut Terminal, value: &str) {
    terminal.unlock();
    terminal.answer("수정할까요? (y/N) ", "y");
    give_a_value(terminal, value);
    terminal.ends_with(0);
}

#[test]
fn another_value_of_a_key_ends_its_failure_and_its_mark_and_is_the_time_of_a_change() {
    let marked = with(&key("key"), &[OF_A_COMPANY, OF_A_CHANGE_OF_A_KEY]);
    let (world, made) = World::with_a_vault_of(&list_of(&[&marked]));

    change_the_key(&mut world.runs(&ADD_RECORDS), VALUE);

    let after = &fields_by_id(&world, &made)["key"];
    let mut expected = in_the_form_of_the_file(&marked);
    for ended in ["passwordToChangeSince", "changeFailure"] {
        expected.remove(ended).unwrap();
    }
    let written_at = after["updatedAt"].clone();
    expected.insert("password".to_owned(), quoted(VALUE));
    expected.insert("url".to_owned(), after["url"].clone());
    expected.insert("passwordChangedAt".to_owned(), written_at.clone());
    expected.insert("updatedAt".to_owned(), written_at);
    assert_eq!(*after, expected);
}

#[test]
fn the_value_that_a_key_has_leaves_each_field_of_its_change() {
    let marked = with(&key("key"), &[OF_A_COMPANY, OF_A_CHANGE_OF_A_KEY]);
    let (world, made) = World::with_a_vault_of(&list_of(&[&marked]));

    change_the_key(&mut world.runs(&ADD_RECORDS), "value of ");

    let mut after = fields_by_id(&world, &made)["key"].clone();
    let mut before = in_the_form_of_the_file(&marked);
    for fields in [&mut after, &mut before] {
        fields.remove("url");
        fields.remove("updatedAt");
    }
    assert_eq!(after, before);
}

#[test]
fn a_login_that_becomes_a_key_keeps_no_field_of_a_change() {
    let changing = with(
        &login("records", "records"),
        &[OF_A_CHANGE, r#""company":"company-a""#],
    );
    let (world, made) = World::with_a_vault_of(&list_of(&[&changing]));
    change_the_key(&mut world.runs(&ADD_RECORDS), VALUE);
    let after = &fields_by_id(&world, &made)["records"];
    for field in [
        "change",
        "passwordBeingSet",
        "passwordKept",
        "passwordChangedAt",
        "changeFailure",
    ] {
        assert!(!after.contains_key(field), "{field}");
    }
    assert_eq!(after["company"], quoted("company-a"));
    assert_eq!(after["kind"], quoted("key"));
}

#[test]
fn the_list_shows_nothing_of_the_fields_that_other_programs_write() {
    let (shared, records) = (login("shared", "shared"), key("key"));
    let (plain, _made) = World::with_a_vault_of(&list_of(&[&shared, &records]));
    let more = [OF_A_COMPANY, OF_A_CHANGE, OF_A_PASSKEY];
    let (marked, _made) =
        World::with_a_vault_of(&list_of(&[&with(&shared, &more), &with(&records, &more)]));
    assert_eq!(listed(&marked), listed(&plain));
}

#[test]
fn a_login_with_a_passkey_becomes_no_key() {
    let (world, _made) =
        World::with_a_vault_of(&list_of(&[&with(&login("a", "records"), &[OF_A_PASSKEY])]));
    for options in [&[][..], &["--environment", "staging"]] {
        is_refused_after_the_password(&world, &[&ADD_RECORDS, options].concat(), REFUSES_A_KEY);
    }
}

#[test]
fn a_key_beside_a_login_with_a_passkey_of_its_name_is_changed() {
    let with_a_passkey = with(&login("a", "records"), &[OF_A_PASSKEY]);
    let (world, made) = World::with_a_vault_of(&list_of(&[&with_a_passkey, &key("key")]));
    change_the_key(&mut world.runs(&ADD_RECORDS), VALUE);
    let after = fields_by_id(&world, &made);
    assert_eq!(after["a"], in_the_form_of_the_file(&with_a_passkey));
    assert_eq!(after["key"]["password"], quoted(VALUE));
}

#[test]
fn a_passkey_that_comes_while_a_command_asks_is_not_lost() {
    let without_one = login("a", "records");
    let with_one = with(&without_one, &[OF_A_PASSKEY]);
    for (line, sentence) in [
        (&ADD_RECORDS[..], REFUSES_A_KEY),
        (
            &["login", "remove", "records"],
            "그 사이 \"records\" 항목에 패스키가 생겼습니다. 다시 실행하세요.",
        ),
    ] {
        let (world, made) = World::with_a_vault_of(&list_of(&[&without_one]));
        let mut terminal = world.runs(line);
        terminal.unlock();
        terminal.expect("(y/N) ");
        world.save_as_another_program(&made.key, &list_of(&[&with_one]));
        let before = world.bytes();
        terminal.type_line("y");
        if line == ADD_RECORDS {
            give_a_value(&mut terminal, VALUE);
        }
        terminal.expect(&format!("vault: {sentence}\r\n"));
        terminal.ends_with(1);
        assert!(before == world.bytes());
    }
}

#[test]
fn the_question_of_a_removal_says_that_a_passkey_goes_too() {
    let mail = with(&login("a", "메일"), &[OF_A_PASSKEY]);
    let (world, made) = World::with_a_vault_of(&list_of(&[&mail]));
    let mut terminal = world.runs(&["login", "remove", "메일"]);
    terminal.unlock();
    terminal.answer(
        "\r\n\"메일\" 항목을 지우면 이 항목의 패스키도 함께 지워지고, 되돌릴 수 없습니다. 지울까요? (y/N) ",
        "y",
    );
    terminal.ends_with(0);
    assert!(world.entries(&made.key).is_empty());
}

fn remove(world: &World, line: &[&str]) {
    answer_as_the_command_asks(&mut world.runs(line), line);
}

#[test]
fn the_old_entry_of_a_move_is_neither_listed_nor_changed_and_goes_with_the_new_one() {
    let old = moved_to(&login("old", "portal"), "new");
    let (world, made) = World::with_a_vault_of(&list_of(&[&old, &login("new", "portal")]));
    assert_eq!(
        shown_by(&world, &["login", "list"]),
        "\r\nportal  ·  mail.example.com\r\n\r\n1개\r\n"
    );

    change_the_login(&mut world.runs(&["login", "add", "portal"]), "", TYPED);
    let after = fields_by_id(&world, &made);
    assert_eq!(after["old"], in_the_form_of_the_file(&old));
    assert_eq!(after["new"]["password"], quoted(TYPED));

    remove(&world, &["login", "remove", "portal"]);
    assert!(world.entries(&made.key).is_empty());
}

#[test]
fn a_key_that_moved_twice_is_one_key_and_goes_with_each_old_one() {
    let (world, made) = World::with_a_vault_of(&list_of(&[
        &moved_to(&key("first"), "second"),
        &moved_to(&key("second"), "last"),
        &key("last"),
        &login("other", "other"),
    ]));
    let logins = "\r\nother  ·  mail.example.com\r\n\r\n1개\r\n";
    let [listed_logins, keys] = listed(&world);
    assert_eq!(listed_logins, logins);
    assert_eq!(keys.matches("records").count(), 1);
    assert!(keys.contains("\r\n1개"));

    change_the_key(&mut world.runs(&ADD_RECORDS), VALUE);
    remove(&world, &["key", "remove", "records", "--vault"]);

    assert_eq!(world.titles(&made.key), ["other"]);
    let [listed_logins, keys] = listed(&world);
    assert_eq!(listed_logins, logins);
    assert!(!keys.contains("records"));
}

#[test]
fn an_entry_whose_move_leads_nowhere_or_back_is_listed_as_each_other() {
    for entries in [
        [
            moved_to(&login("a", "portal"), "absent"),
            moved_to(&key("b"), "absent"),
            login("c", "other"),
        ],
        [
            moved_to(&login("a", "portal"), "b"),
            moved_to(&key("b"), "a"),
            login("c", "other"),
        ],
        [
            moved_to(&login("a", "portal"), "b"),
            moved_to(&key("b"), "c"),
            moved_to(&login("c", "other"), "a"),
        ],
    ] {
        let (world, _made) =
            World::with_a_vault_of(&list_of(&entries.each_ref().map(String::as_str)));
        let [logins, keys] = listed(&world);
        for text in ["portal  ·  ", "other  ·  ", "\r\n2개"] {
            assert!(logins.contains(text), "{logins}");
        }
        for text in ["records  ·  ", "\r\n1개"] {
            assert!(keys.contains(text), "{keys}");
        }
    }
}

#[test]
fn a_command_on_one_of_the_entries_that_lead_back_changes_it_and_its_old_ones_alone() {
    let old_of_the_first = moved_to(&login("old a", "portal"), "a");
    let old_of_the_second = moved_to(&key("old b"), "b");
    let first = moved_to(&login("a", "portal"), "b");
    let second = moved_to(&key("b"), "a");
    let (world, made) = World::with_a_vault_of(&list_of(&[
        &old_of_the_first,
        &old_of_the_second,
        &first,
        &second,
    ]));

    change_the_login(&mut world.runs(&["login", "add", "portal"]), "", TYPED);
    let after = fields_by_id(&world, &made);
    assert_eq!(after["a"]["password"], quoted(TYPED));
    assert_eq!(after["b"], in_the_form_of_the_file(&second));

    remove(&world, &["login", "remove", "portal"]);
    let after = fields_by_id(&world, &made);
    assert_eq!(after.len(), 2);
    assert_eq!(after["old b"], in_the_form_of_the_file(&old_of_the_second));
    assert_eq!(after["b"], in_the_form_of_the_file(&second));
}

#[test]
fn an_entry_that_moves_while_a_command_asks_is_changed_in_its_new_place_alone() {
    let before = login("a", "portal");
    let old = moved_to(&before, "new");
    let after_the_move = list_of(&[&old, &login("new", "portal")]);
    let (world, made) = World::with_a_vault_of(&list_of(&[&before]));
    let mut terminal = world.runs(&["login", "add", "portal"]);
    terminal.unlock();
    terminal.expect("수정할까요? (y/N) ");
    world.save_as_another_program(&made.key, &after_the_move);
    terminal.type_line("y");
    terminal.answer("이메일 (Enter: 기존 값 유지): ", "");
    terminal.answer("비밀번호 (Enter: 기존 값 유지): ", TYPED);
    terminal.answer("비밀번호 확인: ", TYPED);
    terminal.ends_with(0);
    let after = fields_by_id(&world, &made);
    assert_eq!(after["a"], in_the_form_of_the_file(&old));
    assert_eq!(after["new"]["password"], quoted(TYPED));

    let (world, made) = World::with_a_vault_of(&list_of(&[&before]));
    let mut terminal = world.runs(&["login", "remove", "portal"]);
    terminal.unlock();
    terminal.expect("지울까요? (y/N) ");
    world.save_as_another_program(&made.key, &after_the_move);
    terminal.type_line("y");
    terminal.ends_with(0);
    assert!(world.entries(&made.key).is_empty());
}
