#![cfg(test)]

use crate::support::{entries_from, fields_of, list_of, Fields, World, MAIL};
use crate::terminal::{Terminal, PROMPT};
use vault_file::changing::NewVault;
use vault_file::entry::{Entry, Field};

const ADDRESS: &str = "https://api.example.com/v1/";
pub const VALUE: &str = "changed-value-0123456789";
const ASKED: &str = " 이 키는 쓸 때마다 인증을 묻습니다.";
const MAKES_OTHER_KEYS: &str =
    " 이 키는 명령에 주지 않고, 금고가 같은 서비스의 새 키를 만들 때만 씁니다.";
const COUNTS_LATER: &str =
    " 바뀐 단계는 키를 다음에 열 때부터 적용됩니다. 바로 적용하려면 vault-key lock 을 실행하세요.";
const LOGIN_NAMED_RECORDS: &str = r#"{"id":"login","title":"records","url":"https://mail.example.com","username":"alice@example.com","password":"old-secret-1","notes":""}"#;
pub const ADD_RECORDS: [&str; 6] = ["add", "records", "--key", "bearer", "--url", ADDRESS];

fn field_unless_empty(name: &str, text: &str) -> String {
    if text.is_empty() {
        String::new()
    } else {
        format!(r#","{name}":"{text}""#)
    }
}

pub fn key_of(environment: &str, level: &str) -> String {
    let more = field_unless_empty("environment", environment) + &field_unless_empty("level", level);
    format!(
        r#"{{"id":"key of {environment}","title":"records","url":"https://old.example.com/","username":"","password":"value of {environment}","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z","kind":"key","scheme":"bearer"{more}}}"#
    )
}

pub fn give_a_value(terminal: &mut Terminal, value: &str) {
    terminal.answer_twice("키 값", value);
}

fn adds_a_key(world: &World, arguments: &[&str], is_a_change: bool) -> String {
    let mut terminal = world.runs(arguments);
    terminal.unlock();
    if is_a_change {
        terminal.answer("수정할까요? (y/N) ", "y");
    }
    give_a_value(&mut terminal, VALUE);
    terminal.ends_with(0);
    let screen = terminal.screen();
    assert!(!screen.contains(VALUE));
    screen.lines().last().unwrap().to_owned()
}

fn is_refused(world: &World, arguments: &[&str], sentence: &str) {
    let before = world.bytes();
    let mut terminal = world.runs(arguments);
    terminal.ends_with(1);
    let screen = terminal.screen();
    assert!(screen.starts_with("vault: "), "{screen}");
    assert!(screen.contains(sentence), "{screen}");
    assert!(before == world.bytes());
}

pub fn is_refused_after_the_password(world: &World, arguments: &[&str], sentence: &str) {
    let before = world.bytes();
    let mut terminal = world.runs(arguments);
    terminal.unlock();
    terminal.ends_with(1);
    assert_eq!(
        terminal.screen(),
        format!("{PROMPT}\r\nvault: {sentence}\r\n")
    );
    assert!(before == world.bytes());
}

fn is_not_confirmed(world: &World, arguments: &[&str]) {
    let before = world.bytes();
    let mut terminal = world.runs(arguments);
    terminal.unlock();
    terminal.answer("(y/N) ", "n");
    terminal.ends_with(130);
    assert!(!terminal.screen().contains("키 값"));
    assert!(before == world.bytes());
}

fn the_only_entry(world: &World, made: &NewVault) -> Entry {
    let mut entries = world.entries(&made.key);
    assert_eq!(entries.len(), 1);
    entries.remove(0)
}

fn texts_of<const COUNT: usize>(entry: &Entry, fields: [Field; COUNT]) -> [&str; COUNT] {
    fields.map(|field| entry.text(field))
}

#[test]
fn a_key_of_each_scheme_with_a_value_alone_holds_its_address_and_no_user_name() {
    for scheme in ["x-api-key", "apikey-and-bearer", "bearer"] {
        let (world, made) = World::with_a_vault_of("[]");
        let said = adds_a_key(
            &world,
            &["add", "measuring-1", "--key", scheme, "--url", ADDRESS],
            false,
        );
        assert_eq!(said, "저장했습니다: measuring-1.");
        assert_eq!(
            texts_of(
                &the_only_entry(&world, &made),
                [
                    Field::Kind,
                    Field::Title,
                    Field::Url,
                    Field::Scheme,
                    Field::Username,
                    Field::Password
                ]
            ),
            ["key", "measuring-1", ADDRESS, scheme, "", VALUE]
        );
    }
}

#[test]
fn a_key_of_sigv4_asks_for_its_access_key_id_before_the_value() {
    let (world, made) = World::with_a_vault_of("[]");
    let line = ["add", "records", "--key", "sigv4", "--url", ADDRESS];
    let mut terminal = world.runs(&line);
    terminal.unlock();
    terminal.answer("액세스 키 ID: ", "AKIDRECORDS");
    give_a_value(&mut terminal, VALUE);
    terminal.ends_with(0);
    assert_eq!(
        texts_of(
            &the_only_entry(&world, &made),
            [Field::Scheme, Field::Username, Field::Password]
        ),
        ["sigv4", "AKIDRECORDS", VALUE]
    );
}

#[test]
fn a_key_of_sigv4_without_an_access_key_id_is_refused() {
    let (world, _made) = World::with_a_vault_of("[]");
    let before = world.bytes();
    let mut terminal = world.runs(&["add", "records", "--key", "sigv4", "--url", ADDRESS]);
    terminal.unlock();
    terminal.answer("액세스 키 ID: ", "");
    terminal.expect("vault: sigv4 키에는 액세스 키 ID 가 필요합니다.\r\n");
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn an_empty_value_is_asked_for_three_times() {
    let (world, _made) = World::with_a_vault_of("[]");
    let before = world.bytes();
    let mut terminal = world.runs(&ADD_RECORDS);
    terminal.unlock();
    for _ in 0..3 {
        terminal.answer("키 값: ", "");
        terminal.expect("비어 있을 수 없습니다.\r\n");
    }
    terminal.expect("vault: 키 값 입력을 그만둡니다.\r\n");
    terminal.ends_with(1);
    assert!(before == world.bytes());
}

#[test]
fn a_login_becomes_a_key_without_its_user_name() {
    let (world, made) = World::with_a_vault_of(&list_of(&[LOGIN_NAMED_RECORDS]));
    let said = adds_a_key(&world, &ADD_RECORDS, true);
    assert_eq!(said, "수정했습니다: records.");
    assert_eq!(
        texts_of(
            &the_only_entry(&world, &made),
            [
                Field::Id,
                Field::Kind,
                Field::Url,
                Field::Username,
                Field::Password
            ]
        ),
        ["login", "key", ADDRESS, "", VALUE]
    );
}

#[test]
fn a_change_and_a_removal_of_a_key_are_confirmed() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[&key_of("staging", "")]));
    let environment = ["--environment", "staging"];
    is_not_confirmed(&world, &[&ADD_RECORDS[..], &environment].concat());
    is_not_confirmed(&world, &[&["rm", "records"][..], &environment].concat());
}

#[test]
fn a_command_line_that_no_key_and_no_login_can_have_is_refused_before_the_password() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let form_of_an_address =
        "--url 에 https:// 로 시작하고 호스트를 적은 주소를 주세요 (예: https://api.example.com/v1/).";
    let form_of_an_environment = "영어 소문자, 숫자, 하이픈(-)으로 1자에서 32자까지 적으세요.";
    let more_than_one_level = "--asked, --open, --maker 는 함께 쓸 수 없습니다. 하나만 주세요.";
    let level_of_a_login =
        "단계는 키에만 있습니다. --asked, --open, --maker 는 --key 와 함께 주세요.";
    let key = ["add", "records", "--key", "bearer"];
    let of_33_letters = "a".repeat(33);
    for (line, more, sentence) in [
        (
            &["add", "records", "--key", "basic", "--url", ADDRESS][..],
            &[][..],
            "\"basic\" 는 키의 방식이 아닙니다. --key 에 x-api-key, apikey-and-bearer, sigv4, bearer 중 하나를 주세요.",
        ),
        (&key, &["--url", "http://api.example.com/"], form_of_an_address),
        (&key, &["--url", "https:///v1/"], form_of_an_address),
        (&key, &[], form_of_an_address),
        (
            &ADD_RECORDS,
            &["--environment", "Production"],
            form_of_an_environment,
        ),
        (
            &ADD_RECORDS,
            &["--environment", "pro_duction"],
            form_of_an_environment,
        ),
        (&ADD_RECORDS, &["--environment", ""], form_of_an_environment),
        (
            &ADD_RECORDS,
            &["--environment", &of_33_letters],
            form_of_an_environment,
        ),
        (
            &["rm", "records"],
            &["--environment", "Production"],
            form_of_an_environment,
        ),
        (
            &["add", "Mail"],
            &["--environment", "production"],
            "환경은 키에만 있습니다. --environment 는 --key 와 함께 주세요.",
        ),
        (&ADD_RECORDS, &["--asked", "--open"], more_than_one_level),
        (&ADD_RECORDS, &["--asked", "--maker"], more_than_one_level),
        (&ADD_RECORDS, &["--open", "--maker"], more_than_one_level),
        (&["add", "Mail"], &["--asked"], level_of_a_login),
        (&["add", "Mail"], &["--open"], level_of_a_login),
        (&["add", "Mail"], &["--maker"], level_of_a_login),
    ] {
        is_refused(&world, &[line, more].concat(), sentence);
    }
}

#[test]
fn an_option_of_a_key_is_taken_in_both_forms() {
    let (world, made) = World::with_a_vault_of("[]");
    adds_a_key(
        &world,
        &[
            "add",
            "One",
            "--key",
            "bearer",
            "--environment",
            "staging",
            "--url",
            ADDRESS,
        ],
        false,
    );
    adds_a_key(
        &world,
        &[
            "add",
            "Two",
            "--key=bearer",
            "--environment=staging",
            &format!("--url={ADDRESS}"),
        ],
        false,
    );
    let entries = world.entries(&made.key);
    assert_eq!(entries.len(), 2);
    for entry in &entries {
        assert_eq!(
            texts_of(
                entry,
                [Field::Kind, Field::Scheme, Field::Environment, Field::Url]
            ),
            ["key", "bearer", "staging", ADDRESS]
        );
    }
}

#[test]
fn a_new_key_gets_the_level_of_its_options_or_of_its_environment() {
    for (entries, is_a_change) in [
        (String::from("[]"), false),
        (list_of(&[LOGIN_NAMED_RECORDS]), true),
    ] {
        for (options, level) in [
            (&["--environment", "production"][..], "asked"),
            (&["--environment", "production", "--open"], ""),
            (&["--environment", "staging"], ""),
            (&[], ""),
            (&["--environment", "staging", "--asked"], "asked"),
            (&["--asked"], "asked"),
            (&["--maker"], "maker"),
            (&["--environment", "production", "--maker"], "maker"),
        ] {
            let (world, made) = World::with_a_vault_of(&entries);
            let said = adds_a_key(&world, &[&ADD_RECORDS, options].concat(), is_a_change);
            assert_eq!(the_only_entry(&world, &made).text(Field::Level), level);
            assert_eq!(said.contains(ASKED), level == "asked", "{said}");
            assert_eq!(said.contains(MAKES_OTHER_KEYS), level == "maker", "{said}");
            assert!(!said.contains(COUNTS_LATER), "{said}");
        }
    }
}

#[test]
fn a_changed_key_keeps_its_level_unless_an_option_gives_another_one() {
    for (environment, before, option, after, says_when_it_counts) in [
        ("staging", "asked", &["--open"][..], "", true),
        ("staging", "", &["--asked"], "asked", true),
        ("staging", "asked", &["--asked"], "asked", false),
        ("staging", "asked", &[], "asked", false),
        ("production", "", &[], "", false),
        ("staging", "maker", &[], "maker", false),
        ("staging", "", &["--maker"], "maker", true),
        ("staging", "maker", &["--open"], "", true),
    ] {
        let (world, made) = World::with_a_vault_of(&list_of(&[&key_of(environment, before)]));
        let line = [&ADD_RECORDS, &["--environment", environment][..], option].concat();
        let said = adds_a_key(&world, &line, true);
        assert_eq!(the_only_entry(&world, &made).text(Field::Level), after);
        assert_eq!(said.contains(ASKED), after == "asked", "{said}");
        assert_eq!(said.contains(MAKES_OTHER_KEYS), after == "maker", "{said}");
        assert_eq!(said.contains(COUNTS_LATER), says_when_it_counts, "{said}");
    }
}

fn fields_of_each(world: &World, made: &NewVault) -> Vec<Fields> {
    world.entries(&made.key).iter().map(fields_of).collect()
}

fn in_the_form_of_the_file(entry: &str) -> Fields {
    fields_of(&entries_from(&list_of(&[entry]))[0])
}

#[test]
fn a_key_is_changed_for_its_environment_alone() {
    let keys = [
        key_of("production", "asked"),
        key_of("staging", ""),
        key_of("", ""),
    ];
    for (options, changed, label) in [
        (
            &["--environment", "staging"][..],
            1,
            "\"records\" (staging)",
        ),
        (&[], 2, "\"records\""),
    ] {
        let (world, made) = World::with_a_vault_of(&list_of(&keys.each_ref().map(String::as_str)));
        let mut terminal = world.runs(&[&ADD_RECORDS, options].concat());
        terminal.unlock();
        terminal.answer(
            &format!("\r\n{label} 항목이 이미 있습니다. 수정할까요? (y/N) "),
            "y",
        );
        give_a_value(&mut terminal, VALUE);
        terminal.ends_with(0);
        let after = fields_of_each(&world, &made);
        assert_eq!(after.len(), 3);
        for (number, (fields, before)) in after.iter().zip(&keys).enumerate() {
            let is_the_same = *fields == in_the_form_of_the_file(before);
            assert_eq!(is_the_same, number != changed, "{fields:?}");
        }
        assert_eq!(
            world.entries(&made.key)[changed].text(Field::Password),
            VALUE
        );
    }
}

#[test]
fn a_key_of_another_environment_is_added_beside_the_others() {
    let production = key_of("production", "asked");
    let (world, made) = World::with_a_vault_of(&list_of(&[&production]));
    adds_a_key(
        &world,
        &[&ADD_RECORDS[..], &["--environment", "staging"]].concat(),
        false,
    );
    let entries = world.entries(&made.key);
    assert_eq!(entries.len(), 2);
    assert_eq!(fields_of(&entries[0]), in_the_form_of_the_file(&production));
    assert_eq!(
        texts_of(&entries[1], [Field::Title, Field::Environment]),
        ["records", "staging"]
    );
}

#[test]
fn a_key_is_not_changed_without_its_scheme() {
    let staging = key_of("staging", "").replace("bearer", "x-api-key");
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        LOGIN_NAMED_RECORDS,
        &key_of("production", ""),
        &staging,
    ]));
    is_refused_after_the_password(
        &world,
        &["add", "records"],
        "\"records\" 은 키입니다. 값을 바꾸려면 --key bearer --environment production 또는 --key x-api-key --environment staging --url <주소> 를 함께 주세요.",
    );
}

#[test]
fn two_keys_of_one_name_and_one_environment_are_not_changed() {
    for (environment, options, label) in [
        (
            "staging",
            &["--environment", "staging"][..],
            "\"records\" (staging)",
        ),
        ("", &[], "\"records\""),
    ] {
        let key = key_of(environment, "");
        let (world, _made) = World::with_a_vault_of(&list_of(&[&key, &key]));
        for line in [&ADD_RECORDS[..], &["rm", "records"]] {
            is_refused_after_the_password(
                &world,
                &[line, options].concat(),
                &format!("{label} 이름의 키가 둘입니다. 확장에서 하나를 지운 뒤 다시 실행하세요."),
            );
        }
    }
}

#[test]
fn a_key_is_removed_for_its_environment_alone() {
    let production = key_of("production", "");
    for (other, options, label) in [
        (
            key_of("staging", ""),
            &["--environment", "staging"][..],
            "\"records\" (staging)",
        ),
        (key_of("", ""), &[], "\"records\""),
    ] {
        let (world, made) = World::with_a_vault_of(&list_of(&[&production, &other]));
        let mut terminal = world.runs(&[&["rm", "records"], options].concat());
        terminal.unlock();
        terminal.answer(&format!("\r\n{label} 항목을 지울까요? (y/N) "), "y");
        terminal.expect("지웠습니다: records");
        terminal.ends_with(0);
        assert_eq!(
            fields_of_each(&world, &made),
            [in_the_form_of_the_file(&production)]
        );
    }
}

#[test]
fn a_removal_names_the_environments_that_the_name_has() {
    let (production, staging) = (key_of("production", ""), key_of("staging", ""));
    for (keys, options, sentence) in [
        (
            list_of(&[&production]),
            &[][..],
            "\"records\" 에는 환경이 없는 키가 없습니다. 지울 키를 고르세요: --environment production",
        ),
        (
            list_of(&[&production]),
            &["--environment", "staging"],
            "\"records\" 에는 staging 환경의 키가 없습니다. 지울 키를 고르세요: --environment production",
        ),
        (
            list_of(&[&production, &staging]),
            &["--environment", "preview"],
            "\"records\" 에는 preview 환경의 키가 없습니다. 지울 키를 고르세요: --environment production, --environment staging",
        ),
        (
            list_of(&[LOGIN_NAMED_RECORDS]),
            &["--environment", "staging"],
            "\"records\" 이름의 키가 없습니다.",
        ),
    ] {
        let (world, _made) = World::with_a_vault_of(&keys);
        is_refused_after_the_password(&world, &[&["rm", "records"], options].concat(), sentence);
    }
}

#[test]
fn the_list_marks_a_key_with_its_environment_and_its_level() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        &key_of("staging", ""),
        &key_of("production", "asked"),
        &key_of("preview", "maker"),
        &key_of("", ""),
        MAIL,
    ]));
    let mut terminal = world.runs(&["list"]);
    terminal.unlock();
    terminal.ends_with(0);
    assert_eq!(
        terminal.screen(),
        format!(
            "{PROMPT}\r
Mail  ·  mail.example.com\r
records  ·  https://old.example.com/  [키]\r
records  ·  preview  ·  https://old.example.com/  [키] [발급용]\r
records  ·  production  ·  https://old.example.com/  [키] [쓸 때마다 물음]\r
records  ·  staging  ·  https://old.example.com/  [키]\r
\r
5개\r\n"
        )
    );
}
