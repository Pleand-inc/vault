#![cfg(test)]

use crate::entries_of_other_programs::with;
use crate::support::{entries_from, fields_in, fields_of, list_of, Fields, World, MAIL};
use crate::terminal::{Terminal, PROMPT};
use vault_file::changing::NewVault;
use vault_file::entry::{Entry, Field};

const ADDRESS: &str = "https://api.example.com/v1/";
pub const VALUE: &str = "changed-value-0123456789";
const IS_IMPORTANT: &str = " 중요한 키입니다. 인증을 따로 묻습니다.";
const MAKES_OTHER_KEYS: &str =
    " 이 키는 명령에 주지 않고, 금고가 같은 서비스의 새 키를 만들 때만 씁니다.";
pub const COUNTS_LATER: &str =
    " 바꾼 것은 키를 다음에 열 때부터 적용됩니다. 바로 적용하려면 vault key lock 을 실행하세요.";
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

pub fn adds_a_key(world: &World, arguments: &[&str], is_a_change: bool) -> String {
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
    let words_of_a_type = " 는 키의 종류가 아닙니다. --type 에 service-management(서비스 관리), sending-and-malls(발송과 쇼핑몰), customer-data(고객 데이터), server-secrets(서버 비밀값), usage-fees(사용료), team-internal(팀 내부), none(없음) 중 하나를 주세요.";
    let type_beside_maker =
        "--type 과 --maker 는 함께 쓸 수 없습니다. 발급용 키에는 종류가 없습니다.";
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
        (&ADD_RECORDS, &["--type", "other"], words_of_a_type),
        (&ADD_RECORDS, &["--type", "Usage-Fees"], words_of_a_type),
        (&ADD_RECORDS, &["--type", "사용료"], words_of_a_type),
        (&ADD_RECORDS, &["--type", ""], words_of_a_type),
        (
            &ADD_RECORDS,
            &["--maker", "--type", "service-management"],
            type_beside_maker,
        ),
        (
            &ADD_RECORDS,
            &["--maker", "--type", "none"],
            type_beside_maker,
        ),
        (
            &ADD_RECORDS,
            &["--maker", "--type", "other"],
            type_beside_maker,
        ),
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
            "--type",
            "usage-fees",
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
            "--type=usage-fees",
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
                [
                    Field::Kind,
                    Field::Scheme,
                    Field::Environment,
                    Field::Type,
                    Field::Url
                ]
            ),
            ["key", "bearer", "staging", "usage-fees", ADDRESS]
        );
    }
}

fn what_decides_its_use(world: &World, made: &NewVault) -> Fields {
    let mut fields = fields_of(&the_only_entry(world, made));
    fields.retain(|name, _| ["level", "type", "confirmation"].contains(&name.as_str()));
    fields
}

fn end_of_the_message(said: &str) -> &str {
    said.split_once('.').unwrap().1
}

fn assert_a_new_key_and_a_login_that_becomes_one_get(rows: &[(&[&str], &str, &str)]) {
    for (options, fields, end) in rows {
        for (entries, is_a_change) in [
            (String::from("[]"), false),
            (list_of(&[LOGIN_NAMED_RECORDS]), true),
        ] {
            let (world, made) = World::with_a_vault_of(&entries);
            let said = adds_a_key(&world, &[&ADD_RECORDS, *options].concat(), is_a_change);
            assert_eq!(
                what_decides_its_use(&world, &made),
                fields_in(fields),
                "{options:?}"
            );
            assert_eq!(end_of_the_message(&said), *end, "{options:?}");
        }
    }
}

#[test]
fn a_new_key_gets_the_level_of_its_options_or_of_its_environment() {
    let chosen = r#"{"level":"asked","confirmation":"important"}"#;
    assert_a_new_key_and_a_login_that_becomes_one_get(&[
        (
            &["--environment", "production"],
            r#"{"level":"asked"}"#,
            IS_IMPORTANT,
        ),
        (
            &["--environment", "production", "--open"],
            r#"{"confirmation":"usual"}"#,
            "",
        ),
        (&["--environment", "staging"], "{}", ""),
        (&[], "{}", ""),
        (
            &["--environment", "staging", "--asked"],
            chosen,
            IS_IMPORTANT,
        ),
        (&["--asked"], chosen, IS_IMPORTANT),
        (&["--maker"], r#"{"level":"maker"}"#, MAKES_OTHER_KEYS),
        (
            &["--environment", "production", "--maker"],
            r#"{"level":"maker"}"#,
            MAKES_OTHER_KEYS,
        ),
    ]);
}

#[test]
fn a_new_key_with_a_type_gets_no_level_from_production_and_the_one_of_its_options() {
    assert_a_new_key_and_a_login_that_becomes_one_get(&[
        (
            &["--environment", "production", "--type", "usage-fees"],
            r#"{"type":"usage-fees"}"#,
            "",
        ),
        (
            &[
                "--environment",
                "production",
                "--type",
                "service-management",
            ],
            r#"{"type":"service-management"}"#,
            IS_IMPORTANT,
        ),
        (
            &["--environment", "production", "--type", "team-internal"],
            r#"{"type":"team-internal"}"#,
            "",
        ),
        (
            &["--type", "team-internal", "--asked"],
            r#"{"type":"team-internal","level":"asked","confirmation":"important"}"#,
            IS_IMPORTANT,
        ),
        (
            &["--type", "service-management", "--open"],
            r#"{"type":"service-management","confirmation":"usual"}"#,
            "",
        ),
    ]);
}

#[test]
fn a_new_key_with_the_type_none_is_written_as_one_without_a_word_on_its_type() {
    assert_a_new_key_and_a_login_that_becomes_one_get(&[
        (
            &["--environment", "production", "--type", "none"],
            r#"{"level":"asked"}"#,
            IS_IMPORTANT,
        ),
        (&["--environment", "staging", "--type", "none"], "{}", ""),
    ]);
}

#[test]
fn each_of_the_six_words_is_written_as_the_type_of_a_new_key() {
    for (word, end) in [
        ("service-management", IS_IMPORTANT),
        ("sending-and-malls", IS_IMPORTANT),
        ("customer-data", IS_IMPORTANT),
        ("server-secrets", IS_IMPORTANT),
        ("usage-fees", ""),
        ("team-internal", ""),
    ] {
        assert_a_new_key_and_a_login_that_becomes_one_get(&[(
            &["--type", word],
            &format!(r#"{{"type":"{word}"}}"#),
            end,
        )]);
    }
}

struct Change {
    environment: &'static str,
    before: &'static str,
    options: &'static [&'static str],
    after: &'static str,
    ends_of_the_message: &'static [&'static str],
}

fn key_with(environment: &str, fields: &str) -> String {
    if fields.is_empty() {
        key_of(environment, "")
    } else {
        with(&key_of(environment, ""), &[fields])
    }
}

fn assert_changes(changes: &[Change]) {
    for change in changes {
        let key = key_with(change.environment, change.before);
        let (world, made) = World::with_a_vault_of(&list_of(&[&key]));
        let of_the_environment = ["--environment", change.environment];
        let environment = if change.environment.is_empty() {
            &[][..]
        } else {
            &of_the_environment
        };
        let line = [&ADD_RECORDS, environment, change.options].concat();
        let said = adds_a_key(&world, &line, true);

        let about = format!("{key} {:?}", change.options);
        assert_eq!(
            what_decides_its_use(&world, &made),
            fields_in(&format!("{{{}}}", change.after)),
            "{about}"
        );
        assert_eq!(
            end_of_the_message(&said),
            change.ends_of_the_message.concat(),
            "{about}"
        );
    }
}

#[test]
fn a_changed_key_gets_the_level_that_an_option_gives() {
    let asked = r#""level":"asked""#;
    let chosen = r#""level":"asked","confirmation":"important""#;
    let maker = r#""level":"maker""#;
    let usual = r#""confirmation":"usual""#;
    assert_changes(&[
        Change {
            environment: "staging",
            before: asked,
            options: &["--open"],
            after: usual,
            ends_of_the_message: &[COUNTS_LATER],
        },
        Change {
            environment: "staging",
            before: "",
            options: &["--asked"],
            after: chosen,
            ends_of_the_message: &[IS_IMPORTANT, COUNTS_LATER],
        },
        Change {
            environment: "staging",
            before: asked,
            options: &["--asked"],
            after: chosen,
            ends_of_the_message: &[IS_IMPORTANT],
        },
        Change {
            environment: "staging",
            before: "",
            options: &["--maker"],
            after: maker,
            ends_of_the_message: &[MAKES_OTHER_KEYS, COUNTS_LATER],
        },
        Change {
            environment: "staging",
            before: maker,
            options: &["--open"],
            after: usual,
            ends_of_the_message: &[COUNTS_LATER],
        },
        Change {
            environment: "",
            before: r#""level":"asked","confirmation":"important","type":"usage-fees""#,
            options: &["--maker"],
            after: maker,
            ends_of_the_message: &[MAKES_OTHER_KEYS, COUNTS_LATER],
        },
        Change {
            environment: "",
            before: r#""type":"service-management""#,
            options: &["--open"],
            after: r#""type":"service-management","confirmation":"usual""#,
            ends_of_the_message: &[COUNTS_LATER],
        },
    ]);
}

#[test]
fn a_changed_key_keeps_the_level_the_choice_and_the_type_that_no_option_names() {
    let of_a_type_and_a_choice = r#""type":"service-management","confirmation":"usual""#;
    let kept: [(&str, &str, &[&str]); 5] = [
        ("production", "", &[]),
        ("staging", r#""level":"asked""#, &[IS_IMPORTANT]),
        ("staging", r#""level":"maker""#, &[MAKES_OTHER_KEYS]),
        ("", of_a_type_and_a_choice, &[]),
        ("", r#""confirmation":"usual""#, &[]),
    ];
    assert_changes(
        &kept.map(|(environment, fields, ends_of_the_message)| Change {
            environment,
            before: fields,
            options: &[],
            after: fields,
            ends_of_the_message,
        }),
    );
}

#[test]
fn a_changed_key_with_a_word_on_its_type_alone_keeps_its_level_and_its_choice() {
    let important_type = r#""type":"service-management""#;
    assert_changes(&[
        Change {
            environment: "production",
            before: r#""type":"usage-fees","level":"asked""#,
            options: &["--type", "team-internal"],
            after: r#""type":"team-internal","level":"asked""#,
            ends_of_the_message: &[IS_IMPORTANT],
        },
        Change {
            environment: "production",
            before: r#""confirmation":"usual""#,
            options: &["--type", "team-internal"],
            after: r#""type":"team-internal","confirmation":"usual""#,
            ends_of_the_message: &[],
        },
        Change {
            environment: "",
            before: "",
            options: &["--type", "service-management"],
            after: important_type,
            ends_of_the_message: &[IS_IMPORTANT, COUNTS_LATER],
        },
        Change {
            environment: "",
            before: r#""level":"asked""#,
            options: &["--type", "service-management"],
            after: r#""type":"service-management","level":"asked""#,
            ends_of_the_message: &[IS_IMPORTANT],
        },
        Change {
            environment: "",
            before: r#""confirmation":"usual""#,
            options: &["--type", "service-management"],
            after: r#""type":"service-management","confirmation":"usual""#,
            ends_of_the_message: &[],
        },
        Change {
            environment: "staging",
            before: "",
            options: &["--type", "service-management"],
            after: important_type,
            ends_of_the_message: &[],
        },
    ]);
}

#[test]
fn the_type_none_takes_the_type_of_a_changed_key_away_and_nothing_else() {
    assert_changes(&[
        Change {
            environment: "",
            before: r#""type":"usage-fees","level":"asked","confirmation":"important""#,
            options: &["--type", "none"],
            after: r#""level":"asked","confirmation":"important""#,
            ends_of_the_message: &[IS_IMPORTANT],
        },
        Change {
            environment: "",
            before: "",
            options: &["--type", "none"],
            after: "",
            ends_of_the_message: &[],
        },
        Change {
            environment: "",
            before: r#""type":"service-management""#,
            options: &["--type", "none"],
            after: "",
            ends_of_the_message: &[COUNTS_LATER],
        },
    ]);
}

#[test]
fn a_key_that_is_a_maker_is_given_no_type() {
    let maker = key_of("", "maker").replace("records", "records-maker");
    let (world, _made) = World::with_a_vault_of(&list_of(&[&maker]));
    let line = ADD_RECORDS.map(|word| {
        if word == "records" {
            "records-maker"
        } else {
            word
        }
    });
    for options in [
        &["--type", "service-management"][..],
        &["--type", "none"],
        &["--type", "service-management", "--open"],
        &["--type", "service-management", "--asked"],
    ] {
        is_refused_after_the_password(
            &world,
            &[&line, options].concat(),
            "\"records-maker\" 은 발급용 키라서 종류가 없습니다. 종류를 주려면 먼저 --type 없이 --asked 나 --open 으로 바꾸세요.",
        );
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
records  ·  production  ·  https://old.example.com/  [키] [중요한 키]\r
records  ·  staging  ·  https://old.example.com/  [키]\r
\r
4개\r\n"
    );
}

#[test]
fn the_list_names_the_type_of_a_key_and_marks_an_important_one() {
    let named = |name: &str, fields: &str| key_with("", fields).replace("records", name);
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        &named("panel", r#""type":"service-management""#),
        &named("letters", r#""type":"sending-and-malls""#),
        &named("members", r#""type":"customer-data""#),
        &named("signing", r#""type":"server-secrets""#),
        &named("answers", r#""type":"usage-fees""#),
        &named("pages", r#""type":"team-internal""#),
        &named("old", r#""type":"other""#),
        &named("plain", ""),
    ]));
    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r
answers  ·  https://old.example.com/  ·  사용료  [키]\r
letters  ·  https://old.example.com/  ·  발송과 쇼핑몰  [키] [중요한 키]\r
members  ·  https://old.example.com/  ·  고객 데이터  [키] [중요한 키]\r
old  ·  https://old.example.com/  [키]\r
pages  ·  https://old.example.com/  ·  팀 내부  [키]\r
panel  ·  https://old.example.com/  ·  서비스 관리  [키] [중요한 키]\r
plain  ·  https://old.example.com/  [키]\r
signing  ·  https://old.example.com/  ·  서버 비밀값  [키] [중요한 키]\r
\r
8개\r\n"
    );
}

#[test]
fn the_list_marks_a_key_by_its_choice_before_its_level() {
    let named = |name: &str, fields: &str| key_with("", fields).replace("records", name);
    let (world, _made) = World::with_a_vault_of(&list_of(&[
        &named("first", r#""level":"asked","confirmation":"usual""#),
        &named("second", r#""confirmation":"important""#),
    ]));
    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r
first  ·  https://old.example.com/  [키]\r
second  ·  https://old.example.com/  [키] [중요한 키]\r
\r
2개\r\n"
    );
}

#[test]
fn a_key_with_a_scheme_of_another_form_is_listed_with_the_keys() {
    let old = key_of("", "")
        .replace("records", "old")
        .replace("bearer", "basic");
    let (world, _made) = World::with_a_vault_of(&list_of(&[&old]));

    assert_eq!(
        shown_by(&world, &["key", "list", "--vault"]),
        "\r\nold  ·  https://old.example.com/  [키]\r\n\r\n1개\r\n"
    );
}
