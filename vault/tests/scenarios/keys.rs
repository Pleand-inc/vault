#![cfg(test)]

use crate::entries_of_other_programs::with;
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
    " 바뀐 단계는 키를 다음에 열 때부터 적용됩니다. 바로 적용하려면 vault key lock 을 실행하세요.";
const LOGIN_NAMED_RECORDS: &str = r#"{"id":"login","title":"records","url":"https://mail.example.com","username":"alice@example.com","password":"old-secret-1","notes":""}"#;
const LEVEL_OF_A_LOGIN: &str = "단계는 키에만 있습니다. 키는 vault key add --vault 로 넣으세요.";
pub const ADD_RECORDS: [&str; 8] = [
    "key", "add", "records", "--vault", "--scheme", "bearer", "--url", ADDRESS,
];
const ADD_RECORDS_OF_SIGV4: [&str; 8] = [
    "key", "add", "records", "--vault", "--scheme", "sigv4", "--url", ADDRESS,
];
const REMOVE_RECORDS: [&str; 4] = ["key", "remove", "records", "--vault"];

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
            &[
                "key",
                "add",
                "measuring-1",
                "--vault",
                "--scheme",
                scheme,
                "--url",
                ADDRESS,
            ],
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
    let mut terminal = world.runs(&ADD_RECORDS_OF_SIGV4);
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
    let mut terminal = world.runs(&ADD_RECORDS_OF_SIGV4);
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
    is_not_confirmed(&world, &[&REMOVE_RECORDS[..], &environment].concat());

    let (world, _made) = World::with_a_vault_of(&list_of(&[LOGIN_NAMED_RECORDS]));
    is_not_confirmed(&world, &ADD_RECORDS);
}

#[test]
fn a_command_line_that_no_key_and_no_login_can_have_is_refused_before_the_password() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let form_of_an_address =
        "--url 에 https:// 로 시작하고 호스트를 적은 주소를 주세요 (예: https://api.example.com/v1/).";
    let form_of_an_environment = "영어 소문자, 숫자, 하이픈(-)으로 1자에서 32자까지 적으세요.";
    let more_than_one_level = "--asked, --open, --maker 는 함께 쓸 수 없습니다. 하나만 주세요.";
    let key = ["key", "add", "records", "--vault", "--scheme", "bearer"];
    let of_33_letters = "a".repeat(33);
    for (line, more, sentence) in [
        (
            &["key", "add", "records", "--vault", "--scheme", "basic", "--url", ADDRESS][..],
            &[][..],
            "\"basic\" 는 키의 방식이 아닙니다. --scheme 에 x-api-key, apikey-and-bearer, sigv4, bearer 중 하나를 주세요.",
        ),
        (
            &["key", "add", "--vault", "--scheme", "bearer", "--url", ADDRESS],
            &[],
            "이름을 주세요: vault key add <이름> --vault --scheme <방식> --url <주소>",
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
            &REMOVE_RECORDS,
            &["--environment", "Staging"],
            form_of_an_environment,
        ),
        (
            &REMOVE_RECORDS,
            &["--environment", ""],
            form_of_an_environment,
        ),
        (
            &["login", "add", "work-mail"],
            &["--environment", "production"],
            "환경은 키에만 있습니다. 키는 vault key add --vault 로 넣으세요.",
        ),
        (&ADD_RECORDS, &["--asked", "--open"], more_than_one_level),
        (&ADD_RECORDS, &["--asked", "--maker"], more_than_one_level),
        (&ADD_RECORDS, &["--open", "--maker"], more_than_one_level),
        (
            &["login", "add", "work-mail"],
            &["--asked"],
            LEVEL_OF_A_LOGIN,
        ),
        (
            &["login", "add", "work-mail"],
            &["--open"],
            LEVEL_OF_A_LOGIN,
        ),
        (
            &["login", "add", "work-mail"],
            &["--maker"],
            LEVEL_OF_A_LOGIN,
        ),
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
            "key",
            "add",
            "One",
            "--vault",
            "--scheme",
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
            "key",
            "add",
            "Two",
            "--vault",
            "--scheme=bearer",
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
    let of_32_letters = "a".repeat(32);
    let environments = ["staging", "", "7", "eu-1", &of_32_letters];
    for environment in environments {
        let option = ["--environment", environment];
        let options = if environment.is_empty() {
            &[][..]
        } else {
            &option
        };
        adds_a_key(&world, &[&ADD_RECORDS, options].concat(), false);
    }
    let entries = world.entries(&made.key);
    assert_eq!(fields_of(&entries[0]), in_the_form_of_the_file(&production));
    let added: Vec<_> = entries[1..]
        .iter()
        .map(|entry| texts_of(entry, [Field::Title, Field::Environment]))
        .collect();
    assert_eq!(added, environments.map(|word| ["records", word]));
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
        &["login", "add", "records"],
        "\"records\" 은 키입니다. 값을 바꾸려면 이렇게 실행하세요: vault key add records --vault --scheme bearer --environment production --url <주소> 또는 vault key add records --vault --scheme x-api-key --environment staging --url <주소>",
    );
}

#[test]
fn a_login_of_the_name_of_a_key_is_answered_with_the_scheme_of_that_key() {
    for scheme in ["x-api-key", "sigv4", "bearer"] {
        let key = key_of("", "").replace("bearer", scheme);
        let (world, _made) = World::with_a_vault_of(&list_of(&[&key]));
        for name in ["records", "RECORDS"] {
            is_refused_after_the_password(
                &world,
                &["login", "add", name, "--url", "api.example.com"],
                &format!("\"records\" 은 키입니다. 값을 바꾸려면 이렇게 실행하세요: vault key add records --vault --scheme {scheme} --url <주소>"),
            );
        }
    }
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
        for line in [&ADD_RECORDS[..], &REMOVE_RECORDS] {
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
        let mut terminal = world.runs(&[&REMOVE_RECORDS, options].concat());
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
    ] {
        let (world, _made) = World::with_a_vault_of(&keys);
        is_refused_after_the_password(&world, &[&REMOVE_RECORDS, options].concat(), sentence);
    }
}

#[test]
fn a_key_is_removed_by_its_name_in_another_case_and_an_environment_before_the_group() {
    let (staging, without_one) = (key_of("staging", ""), key_of("", ""));
    for line in [
        &[
            "key",
            "remove",
            "RECORDS",
            "--vault",
            "--environment",
            "staging",
        ][..],
        &[
            "--environment",
            "staging",
            "key",
            "remove",
            "records",
            "--vault",
        ],
    ] {
        let (world, made) = World::with_a_vault_of(&list_of(&[&staging, &without_one]));
        let mut terminal = world.runs(line);
        terminal.unlock();
        terminal.answer("\r\n\"records\" (staging) 항목을 지울까요? (y/N) ", "y");
        terminal.ends_with(0);
        assert_eq!(
            fields_of_each(&world, &made),
            [in_the_form_of_the_file(&without_one)]
        );
    }
}

#[test]
fn a_removal_of_a_name_that_a_login_alone_has_is_answered_with_its_command() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    for line in [
        &["key", "remove", "Mail", "--vault"][..],
        &[
            "key",
            "remove",
            "Mail",
            "--vault",
            "--environment",
            "staging",
        ],
        &["key", "remove", "mail", "--vault"],
    ] {
        is_refused_after_the_password(
            &world,
            line,
            "\"Mail\" 은 로그인입니다. 지우려면 이렇게 실행하세요: vault login remove Mail",
        );
    }
}

#[test]
fn a_key_that_shares_its_name_with_a_login_is_removed_alone() {
    let login = with(
        &LOGIN_NAMED_RECORDS.replace("records", "Records"),
        &[r#""passkey":{"credential":"Y3JlZGVudGlhbA=="}"#],
    );
    let (world, made) = World::with_a_vault_of(&list_of(&[&login, &key_of("", "")]));
    let mut terminal = world.runs(&REMOVE_RECORDS);
    terminal.unlock();
    terminal.answer("\r\n\"records\" 항목을 지울까요? (y/N) ", "y");
    terminal.ends_with(0);
    assert_eq!(
        fields_of_each(&world, &made),
        [in_the_form_of_the_file(&login)]
    );
}

#[test]
fn a_removal_of_a_name_that_no_entry_has_names_the_keys_that_are_like_it() {
    let named = |name: &str| key_of("staging", "").replace("records", name);
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        &named("records"),
        &LOGIN_NAMED_RECORDS.replace("records", "recorder"),
        &named("record-keeper"),
    ]));
    let before = world.bytes();
    for (words, said) in [
        (
            &["RECORD"][..],
            "비슷한 항목: records, record-keeper\r\nvault: \"RECORD\" 항목이 없습니다.\r\n",
        ),
        (
            &["rec", "--environment", "staging"],
            "vault: \"rec\" 이름의 키가 없습니다.\r\n",
        ),
        (&["Bank"], "vault: \"Bank\" 항목이 없습니다.\r\n"),
        (&[], "vault: 항목 이름을 주세요.\r\n"),
    ] {
        let mut terminal = world.runs(&[&["key", "remove", "--vault"], words].concat());
        terminal.unlock();
        terminal.ends_with(1);
        assert_eq!(terminal.screen(), format!("{PROMPT}\r\n{said}"));
    }
    assert!(before == world.bytes());
}

pub fn shown_by(world: &World, list: &[&str]) -> String {
    let mut terminal = world.runs(list);
    terminal.unlock();
    terminal.ends_with(0);
    terminal.screen_after(PROMPT)
}

#[test]
fn the_list_of_the_keys_is_in_the_order_of_the_names_and_shows_no_secret() {
    let beta = key_of("", "")
        .replace("records", "beta")
        .replace(r#""username":"""#, r#""username":"AKIDBETA""#)
        .replace(r#""notes":"""#, r#""notes":"a note""#);
    let alpha = key_of("", "").replace("records", "Alpha");
    let (world, _made) = World::with_a_vault_of(&list_of(&[&beta, &alpha]));

    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r\nAlpha  ·  https://old.example.com/  [키]\r\nbeta  ·  https://old.example.com/  [키]\r\n\r\n2개\r\n"
    );
}

#[test]
fn a_key_with_an_address_of_another_form_is_listed_with_the_keys() {
    let old = key_of("", "")
        .replace("records", "old")
        .replace("https://old.example.com/", "http://api.example.com/");
    let (world, _made) = World::with_a_vault_of(&list_of(&[&old, MAIL]));

    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r\nold  ·  http://api.example.com/  [키]\r\n\r\n1개\r\n"
    );
    assert_eq!(
        shown_by(&world, &["login", "list"]),
        "\r\nMail  ·  mail.example.com\r\n\r\n1개\r\n"
    );
}

#[test]
fn the_list_of_the_keys_of_a_vault_with_logins_alone_shows_no_login_and_no_count() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));

    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r\n금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.\r\n"
    );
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
    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r
records  ·  https://old.example.com/  [키]\r
records  ·  preview  ·  https://old.example.com/  [키] [발급용]\r
records  ·  production  ·  https://old.example.com/  [키] [쓸 때마다 물음]\r
records  ·  staging  ·  https://old.example.com/  [키]\r
\r
4개\r\n"
    );
}
