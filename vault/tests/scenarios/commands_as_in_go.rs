#![cfg(test)]

use crate::entries_of_other_programs::{moved_to, with, OF_A_CHANGE, OF_A_COMPANY};
use crate::keys::key_of;
use crate::known_outcomes::KnownOutcomes;
use crate::support::{fields_in, list_of, vault_with, World, MAIL, PASSWORD, PROGRAM, SHOP};
use crate::terminal::{
    last_characters_of, Terminal, ARROW_TO_THE_LEFT, BACKSPACE, CTRL_C, CTRL_D, CTRL_U, PROMPT,
    QUESTION_FOR_A_FOLDER, QUESTION_FOR_THE_LAST_CHARACTERS,
};
use crate::without_a_master_password::put_passkeys_in_the_place_of_the_password;
use serde::Deserialize;
use std::collections::BTreeMap;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use vault_file::changing::NewVault;
use vault_file::form::Vault;
use vault_file::opening::{key_from_password, key_from_recovery_key};
use vault_file::sealed::{open, Sealed};
use vault_file::stored::vault_in;

const SAYS_INTO_FILES: &str = r#""$0" "$@" >output.txt 2>error.txt"#;
const SAYS_INTO_FILES_WITHOUT_THE_VARIABLE: &str =
    r#"unset VAULT_FILE; "$0" "$@" >output.txt 2>error.txt"#;
const SAYS_INTO_FILES_WITHOUT_A_HOME: &str = r#"unset HOME; "$0" "$@" >output.txt 2>error.txt"#;
const PROMPT_FOR_A_KEY: &str = "복구 키 (입력은 화면에 보이지 않음): ";
const PROMPT_FOR_A_TOKEN: &str =
    "토큰 (https 출처는 클라이언트ID:비밀, github 출처는 GitHub 토큰. 비우면 지움): ";
const NEW: &str = "새 마스터 비밀번호";
const FIRST: &str = "마스터 비밀번호 (10자 이상)";
const NEW_PASSWORD: &str = "another long secret";
const SHOP_OF_A_COMPANY: &str = r#"{"id":"33333333-3333-4333-8333-333333333333","title":"Bank","url":"https://bank.example.com","username":"","password":"bank-secret-1","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z","company":"company-a"}"#;
const LEAST_LENGTH_OF_A_RANDOM_TEXT: usize = 16;
const OF_GO: KnownOutcomes = KnownOutcomes {
    file: include_str!("../fixtures/commands-by-go.json"),
};

struct Case {
    arguments: &'static [&'static str],
    entries: String,
    shell: &'static str,
    prepare: fn(&World),
    answers: fn(&mut Terminal, &NewVault),
}

#[derive(Debug, PartialEq, Eq, Deserialize)]
struct Outcome {
    arguments: Vec<String>,
    status: String,
    output: String,
    error: String,
    screen: String,
    changed_file: Option<String>,
    changed_entries: Option<String>,
    old_password_new_password_and_old_recovery_key_open: Option<[bool; 3]>,
    other_files: Vec<(String, u32, String)>,
}

fn case(arguments: &'static [&'static str], answers: fn(&mut Terminal, &NewVault)) -> Case {
    Case {
        arguments,
        entries: list_of(&[MAIL]),
        shell: SAYS_INTO_FILES,
        prepare: |_| {},
        answers,
    }
}

fn silent(arguments: &'static [&'static str]) -> Case {
    case(arguments, |_, _| {})
}

impl Case {
    fn on(self, entries: &[&str]) -> Self {
        Self {
            entries: list_of(entries),
            ..self
        }
    }

    fn after(self, prepare: fn(&World)) -> Self {
        Self { prepare, ..self }
    }

    fn without_a_home(self) -> Self {
        Self {
            shell: SAYS_INTO_FILES_WITHOUT_A_HOME,
            ..self
        }
    }

    fn without_the_variable(self) -> Self {
        Self {
            shell: SAYS_INTO_FILES_WITHOUT_THE_VARIABLE,
            ..self
        }
    }
}

fn is_a_time(text: &str) -> bool {
    text.len() == 24 && text.starts_with("20") && text.ends_with('Z')
}

fn is_an_identifier(text: &str) -> bool {
    text.len() == 36 && text.matches('-').count() == 4
}

fn is_a_random_text(text: &str) -> bool {
    text.len() >= LEAST_LENGTH_OF_A_RANDOM_TEXT
        && text.len().is_multiple_of(4)
        && text
            .chars()
            .all(|each| each.is_ascii_alphanumeric() || "+/=".contains(each))
}

fn without_random_values(json: &str, before: &str) -> String {
    json.split('"')
        .enumerate()
        .map(|(number, part)| {
            let is_a_moment = is_a_time(part);
            let is_random = is_a_moment || is_an_identifier(part) || is_a_random_text(part);
            if number % 2 == 0 || !is_random {
                part
            } else if before.contains(&format!("\"{part}\"")) {
                "<as before>"
            } else if is_a_moment {
                "<a new time>"
            } else {
                "<new>"
            }
        })
        .collect::<Vec<&str>>()
        .join("\"")
}

fn without_minutes(text: &str) -> String {
    let mut parts = text.split("vault-recovery-key-");
    let mut result = parts.next().unwrap().to_owned();
    for part in parts {
        result.push_str("vault-recovery-key-<minute>");
        result.push_str(part.trim_start_matches(|each: char| each.is_ascii_digit() || each == '-'));
    }
    result
}

fn is_a_recovery_key(word: &str) -> bool {
    word.len() == 39 && word.split('-').all(|group| group.len() == 4)
}

fn recovery_key_on(screen: &str) -> Option<String> {
    screen
        .split_whitespace()
        .find(|word| is_a_recovery_key(word))
        .map(str::to_owned)
}

struct Masks {
    program: String,
    folder: String,
    key: Option<String>,
    id: Option<String>,
}

impl Masks {
    fn over(&self, text: &str) -> String {
        let mut text = without_minutes(
            &text
                .replace(&self.program, "<program>")
                .replace(&self.folder, "<folder>"),
        );
        if let Some(key) = &self.key {
            let last_characters = last_characters_of(key);
            text = text.replace(key, "<key>").replace(
                &format!("{QUESTION_FOR_THE_LAST_CHARACTERS}{last_characters}"),
                "<the last characters>",
            );
        }
        if let Some(id) = &self.id {
            text = text.replace(id.get(..8).unwrap(), "<id>");
        }
        text.lines()
            .map(|line| match line.strip_prefix("발급: ") {
                Some(moment) => moment
                    .chars()
                    .map(|each| if each.is_ascii_digit() { '0' } else { each })
                    .collect(),
                None => line.to_owned(),
            })
            .collect::<Vec<String>>()
            .join("\n")
    }
}

fn files_under(folder: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            found.extend(files_under(&path));
        }
        found.push(path);
    }
    found.sort();
    found
}

fn other_files_of(world: &World, masks: &Masks) -> Vec<(String, u32, String)> {
    files_under(&world.folder)
        .into_iter()
        .filter(|path| {
            !["vault.json", "output.txt", "error.txt"]
                .iter()
                .any(|name| path == &world.folder.join(name))
        })
        .map(|path| {
            let text = if path.is_file() {
                fs::read_to_string(&path).unwrap()
            } else {
                String::new()
            };
            (
                masks.over(path.to_str().unwrap()),
                fs::metadata(&path).unwrap().permissions().mode() & 0o777,
                masks.over(&text),
            )
        })
        .collect()
}

fn text_of_the_entries(vault: &Vault, made: &NewVault) -> Option<String> {
    let fields = fields_in(&vault.text().unwrap());
    let data: Sealed = serde_json::from_str(&fields["data"]).unwrap();
    let aad = format!("chrome-vault/v1/{}/data", vault.id());
    let text = open(made.key.bytes(), &data, &aad).ok()?;
    Some(String::from_utf8(text.to_vec()).unwrap())
}

fn outcome_of(case: &Case, made: &NewVault) -> Outcome {
    let world = World::new();
    world.write(&made.vault);
    (case.prepare)(&world);
    let before = fs::read_to_string(world.vault_file()).unwrap_or_default();
    let mut words = vec!["/bin/sh", "-c", case.shell, PROGRAM];
    words.extend(case.arguments);
    let mut terminal = Terminal::of(&world, &words);
    (case.answers)(&mut terminal, made);
    let status = terminal.status_at_the_end();

    let said = |name: &str| fs::read_to_string(world.folder.join(name)).unwrap();
    let file = fs::read_to_string(world.vault_file()).unwrap_or_default();
    let is_changed = file != before;
    let vault = vault_in(&world.vault_file()).ok().flatten();
    let changed_vault = vault.as_ref().filter(|_| is_changed);
    let screen = terminal.screen();
    let program = fs::canonicalize(PROGRAM).unwrap();
    let masks = Masks {
        program: program.to_str().unwrap().to_owned(),
        folder: world.folder.to_str().unwrap().to_owned(),
        id: vault.as_ref().map(|vault| vault.id().to_owned()),
        key: recovery_key_on(&screen),
    };
    Outcome {
        arguments: case.arguments.iter().copied().map(String::from).collect(),
        status: format!("{status:?}"),
        output: masks.over(&said("output.txt")),
        error: masks.over(&said("error.txt")),
        screen: masks.over(&screen),
        changed_file: is_changed.then(|| without_random_values(&file, &before)),
        changed_entries: changed_vault
            .and_then(|vault| text_of_the_entries(vault, made))
            .map(|text| without_random_values(&text, &case.entries)),
        old_password_new_password_and_old_recovery_key_open: changed_vault.map(|vault| {
            [
                key_from_password(vault, PASSWORD).is_ok(),
                key_from_password(vault, NEW_PASSWORD).is_ok(),
                key_from_recovery_key(vault, &made.recovery_key).is_ok(),
            ]
        }),
        other_files: other_files_of(&world, &masks),
    }
}

fn assert_the_outcomes_of_go(test: &str, cases: &[Case]) {
    let mut vaults = BTreeMap::new();
    let outcomes: Vec<Outcome> = cases
        .iter()
        .map(|case| {
            let made = vaults
                .entry(&case.entries)
                .or_insert_with(|| vault_with(&case.entries));
            outcome_of(case, made)
        })
        .collect();
    OF_GO.assert_that_they_are(test, &outcomes);
}

fn no_vault(world: &World) {
    fs::remove_file(world.vault_file()).unwrap();
}

fn no_master_password(world: &World) {
    put_passkeys_in_the_place_of_the_password(world);
    let text = String::from_utf8(world.bytes()).unwrap();
    fs::write(world.vault_file(), text.replace("<hybrid>", "hybrid")).unwrap();
}

fn unlock(terminal: &mut Terminal, _: &NewVault) {
    terminal.unlock();
}

fn say_yes(terminal: &mut Terminal, _: &NewVault) {
    terminal.unlock();
    terminal.answer("(y/N) ", "y");
}

fn say_no(terminal: &mut Terminal, _: &NewVault) {
    terminal.unlock();
    terminal.answer("(y/N) ", "n");
}

fn give_a_login(terminal: &mut Terminal, _: &NewVault) {
    crate::logins::give_a_login(terminal);
}

fn give_a_value(terminal: &mut Terminal, _: &NewVault) {
    terminal.unlock();
    crate::keys::give_a_value(terminal, "value-1");
}

fn change_the_value(terminal: &mut Terminal, made: &NewVault) {
    say_yes(terminal, made);
    crate::keys::give_a_value(terminal, "value-1");
}

#[test]
fn a_command_line_that_needs_no_vault() {
    assert_the_outcomes_of_go(
        "a command line that needs no vault",
        &[
            silent(&[]),
            silent(&["help"]),
            silent(&["show", "--help"]),
            silent(&["show", "-h"]),
            silent(&["--url", "x"]),
            silent(&["show", "Mail"]),
            silent(&["show \"quoted\""]),
            silent(&["login", "add", "Mail", "--password", "old"]),
            silent(&["login", "add", "Mail", "--url"]),
            silent(&["login", "add", "Mail", "--scheme"]),
            silent(&["login", "remove", "Mail", "--environment"]),
            silent(&["chrome", "connect", "--dir"]),
            silent(&["chrome", "connect", "--dir=hosts"]),
            silent(&["master", "recover", "--key-file"]),
            silent(&["master", "recover", "--key-file=key.txt"]),
            silent(&["version", "extra"]),
            silent(&["update", "install", "extra"]),
            silent(&["update", "--apply", "a"]),
            silent(&["update", "source", "a", "b"]),
            silent(&["update", "source", "github:example"]),
            silent(&["update", "source", "github:example/vault"]),
            silent(&["update", "source", "https://updates.example.com/vault"]).after(|world| {
                world.write_the_configuration(r#"{"vaultFile":"~/safe/vault.json"}"#);
            }),
            case(
                &["update", "source", "github:example/vault", "--token"],
                |terminal, _| terminal.answer(PROMPT_FOR_A_TOKEN, "token-1"),
            ),
            case(
                &["update", "source", "github:example/vault", "--token"],
                |terminal, _| terminal.answer(PROMPT_FOR_A_TOKEN, ""),
            ),
            silent(&["file", "use"]),
            silent(&["file", "use", "a", "b"]),
            silent(&["file", "use", "safe/../vault.json"]).without_the_variable(),
            silent(&["file", "use", "~/safe/vault.json"])
                .without_the_variable()
                .after(|world| {
                    world.write_the_configuration(
                        r#"{"updateSource":"https://updates.example.com/"}"#,
                    );
                }),
            silent(&["file", "where"]),
            silent(&["file", "where"]).without_the_variable(),
            silent(&["file", "where"]).without_a_home(),
            case(&["login", "list"], unlock).without_a_home(),
            silent(&["file", "where"]).after(no_vault),
            silent(&["file", "where"]).after(|world| fs::write(world.vault_file(), "{}").unwrap()),
            silent(&["file", "where"]).after(|world| {
                fs::set_permissions(world.vault_file(), Permissions::from_mode(0o644)).unwrap();
            }),
            silent(&["file", "where"])
                .without_the_variable()
                .after(|world| {
                    world.write_the_configuration(r#"{"vaultFile":"~/safe/vault.json"}"#);
                }),
        ],
    );
}

#[test]
fn a_connection_with_chrome() {
    assert_the_outcomes_of_go(
        "a connection with chrome",
        &[
            silent(&["chrome", "connect"]),
            silent(&["chrome", "connect"]).without_the_variable(),
            silent(&["chrome", "connect", "extra", "--dir", ""]).without_the_variable(),
            silent(&["chrome", "connect", "--dir", "./hosts/../later/hosts"])
                .without_the_variable(),
            silent(&["chrome", "connect", "--dir", "hosts"]).after(|world| {
                fs::create_dir(world.folder.join("hosts")).unwrap();
                fs::write(
                    world.folder.join("hosts").join("com.pleand.vault.json"),
                    "{\"path\":\"/usr/local/bin/another\"}",
                )
                .unwrap();
            }),
            silent(&["chrome", "connect", "--dir", "hosts"])
                .without_the_variable()
                .after(|world| {
                    world.write_the_configuration(r#"{"vaultFile":"~/safe/vault.json"}"#);
                }),
            silent(&["chrome", "disconnect"]),
            silent(&["chrome", "disconnect", "--dir", "hosts"]).after(|world| {
                fs::create_dir(world.folder.join("hosts")).unwrap();
                for name in ["com.pleand.vault.json", "com.example.another.json"] {
                    fs::write(world.folder.join("hosts").join(name), "{}").unwrap();
                }
            }),
        ],
    );
}

#[test]
fn the_question_for_the_secret_of_the_vault() {
    assert_the_outcomes_of_go(
        "the question for the secret of the vault",
        &[
            case(&["login", "list"], unlock).on(&[
                SHOP,
                &key_of("", ""),
                &key_of("staging", "asked"),
                MAIL,
            ]),
            case(&["login", "list", "extra", "--url", "x"], unlock).on(&[]),
            silent(&["login", "list"]).after(no_vault),
            silent(&["login", "list"]).after(|world| fs::write(world.vault_file(), "{}").unwrap()),
            silent(&["login", "list"])
                .after(|world| fs::write(world.vault_file(), "no JSON").unwrap()),
            case(&["login", "list"], |terminal, _| {
                for _ in 0..3 {
                    terminal.answer(PROMPT, "wrong password");
                }
            }),
            case(&["login", "list"], |terminal, _| {
                terminal.answer(
                    PROMPT,
                    &format!("wrong{CTRL_U}{PASSWORD}금{BACKSPACE}\t\u{1}"),
                );
            }),
            case(&["login", "list"], |terminal, _| {
                terminal.answer(PROMPT, &format!("{PASSWORD}{ARROW_TO_THE_LEFT}"));
                terminal.unlock();
            }),
            case(&["login", "list"], |terminal, _| {
                terminal.expect(PROMPT);
                terminal.press(CTRL_C);
            }),
            case(&["login", "list"], |terminal, _| {
                terminal.answer(PROMPT, "wrong password");
                terminal.expect(PROMPT);
                terminal.press(CTRL_D);
            }),
        ],
    );
}

#[test]
fn a_login_that_is_added_or_changed() {
    assert_the_outcomes_of_go(
        "a login that is added or changed",
        &[
            silent(&["login", "add"]),
            silent(&["login", "add", "New", "--url", "ftp://example.com"]),
            silent(&["login", "add", "New", "--url", "https://금고.example"]),
            silent(&["login", "add", "New", "--url", "intranet"]),
            silent(&["login", "add", "New", "--url", "https://exa mple.com"]),
            silent(&["login", "add", "New", "--asked"]),
            silent(&["login", "add", "New", "--environment", "staging"]),
            case(&["login", "add", "New", "extra"], give_a_login),
            case(
                &[
                    "login",
                    "add",
                    "새 \"이름\"",
                    "--url=Bank.example.com:443/login?next=1",
                ],
                give_a_login,
            )
            .on(&[]),
            case(&["login", "add", "New"], |terminal, _| {
                terminal.unlock();
                terminal.answer("이메일: ", " ");
                terminal.answer("비밀번호: ", "");
                for _ in 0..2 {
                    terminal.answer("비밀번호: ", "one");
                    terminal.answer("비밀번호 확인: ", "two");
                }
            }),
            case(&["login", "add", "New"], |terminal, _| {
                terminal.unlock();
                terminal.expect("이메일: ");
                terminal.close_the_input();
            }),
            case(&["login", "add", "mail"], say_no),
            case(&["login", "add", "mail"], |terminal, made| {
                say_yes(terminal, made);
                terminal.answer("이메일 (Enter: 기존 값 유지): ", "");
                terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "typed-1");
                terminal.answer("비밀번호 확인: ", "typed-1");
            }),
            case(
                &["login", "add", "Mail", "--url", "post.example.com"],
                |terminal, made| {
                    say_yes(terminal, made);
                    terminal.answer("이메일 (Enter: 기존 값 유지): ", "new@example.com");
                    terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "");
                },
            ),
        ],
    );
}

const ADD_RECORDS_OF_PRODUCTION: &[&str] = &[
    "key",
    "add",
    "records",
    "--vault",
    "--scheme",
    "bearer",
    "--url",
    "https://api.example.com/v1/",
    "--environment",
    "production",
];

#[test]
fn a_key_that_is_added_or_changed() {
    let (production, staging) = (key_of("production", "asked"), key_of("staging", ""));
    assert_the_outcomes_of_go(
        "a key that is added or changed",
        &[
            silent(&[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "basic",
                "--url",
                "https://api.example.com/",
            ]),
            silent(&[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "bearer",
                "--url",
                "http://api.example.com/",
            ]),
            silent(&["key", "add", "records", "--vault", "--scheme", "bearer"]),
            silent(&[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "bearer",
                "--url",
                "https://api.example.com/",
                "--environment",
                "Production",
            ]),
            silent(&[
                "key",
                "add",
                "records",
                "--vault",
                "--scheme",
                "bearer",
                "--url",
                "https://api.example.com/",
                "--asked",
                "--open",
            ]),
            case(ADD_RECORDS_OF_PRODUCTION, give_a_value),
            case(ADD_RECORDS_OF_PRODUCTION, change_the_value).on(&[&staging, &production]),
            case(
                &[
                    "key",
                    "add",
                    "records",
                    "--vault",
                    "--scheme",
                    "sigv4",
                    "--url",
                    "https://api.example.com/v1/",
                    "--environment",
                    "production",
                    "--open",
                ],
                |terminal, made| {
                    say_yes(terminal, made);
                    terminal.answer("액세스 키 ID: ", "AKID");
                    crate::keys::give_a_value(terminal, "value-1");
                },
            )
            .on(&[&production]),
            case(
                &[
                    "key",
                    "add",
                    "Mail",
                    "--vault",
                    "--scheme",
                    "bearer",
                    "--url",
                    "https://api.example.com/v1/",
                ],
                change_the_value,
            ),
            case(&["login", "add", "records"], unlock).on(&[&production, &staging]),
            case(ADD_RECORDS_OF_PRODUCTION, unlock).on(&[&production, &production]),
        ],
    );
}

#[test]
fn an_entry_that_is_taken_out() {
    let (production, staging) = (key_of("production", "asked"), key_of("staging", ""));
    let entries = [MAIL, SHOP, &production, &staging];
    assert_the_outcomes_of_go(
        "an entry that is taken out",
        &[
            case(&["login", "remove"], unlock),
            case(&["login", "remove", "MAIL"], say_yes).on(&entries),
            case(&["login", "remove", "Mail"], say_no),
            case(&["login", "remove", "a"], unlock).on(&entries),
            case(&["login", "remove", "Bank"], unlock),
            case(&["key", "remove", "records", "--vault"], unlock).on(&entries),
            case(
                &[
                    "key",
                    "remove",
                    "records",
                    "--vault",
                    "--environment",
                    "preview",
                ],
                unlock,
            )
            .on(&entries),
            case(
                &[
                    "key",
                    "remove",
                    "records",
                    "--vault",
                    "--environment",
                    "staging",
                ],
                say_yes,
            )
            .on(&entries),
            case(
                &[
                    "key",
                    "remove",
                    "Mail",
                    "--vault",
                    "--environment",
                    "staging",
                ],
                unlock,
            )
            .on(&entries),
            silent(&[
                "key",
                "remove",
                "records",
                "--vault",
                "--environment",
                "Staging",
            ])
            .on(&entries),
        ],
    );
}

#[test]
fn a_vault_that_is_made_and_its_secrets_that_change() {
    assert_the_outcomes_of_go(
        "a vault that is made and its secrets that change",
        &[
            silent(&["file", "init"]),
            case(&["file", "init"], |terminal, _| {
                terminal.answer(&format!("{FIRST}: "), "short");
                terminal.answer_twice(FIRST, PASSWORD);
                terminal.save_the_new_recovery_key_into("");
            })
            .after(no_vault),
            case(&["file", "init"], |terminal, _| {
                terminal.answer_twice(FIRST, PASSWORD);
                terminal.see_the_new_recovery_key();
                terminal.press(CTRL_C);
            })
            .after(no_vault),
            case(&["master", "change"], |terminal, _| {
                terminal.unlock();
                terminal.answer(&format!("{NEW}: "), NEW_PASSWORD);
                terminal.answer(&format!("{NEW} 확인: "), "another long secrex");
                terminal.answer_twice(NEW, NEW_PASSWORD);
            }),
            case(&["master", "change"], |terminal, _| {
                terminal.unlock();
                for _ in 0..3 {
                    terminal.answer(&format!("{NEW}: "), "short");
                }
            }),
            case(&["master", "recovery-key"], |terminal, _| {
                terminal.unlock();
                terminal.see_the_new_recovery_key();
                terminal.type_line("");
                terminal.answer(QUESTION_FOR_A_FOLDER, "~/first");
                terminal.answer("(y/N) ", "n");
                terminal.save_the_recovery_key_into("second");
            })
            .after(|world| {
                fs::create_dir(world.folder.join("second")).unwrap();
                fs::write(world.folder.join("second").join("README.md"), "# mine").unwrap();
            }),
            case(&["master", "recovery-key"], |terminal, _| {
                terminal.unlock();
                terminal.see_the_new_recovery_key();
                terminal.type_line("");
                terminal.answer(QUESTION_FOR_A_FOLDER, "-");
                for _ in 0..3 {
                    terminal.answer(QUESTION_FOR_THE_LAST_CHARACTERS, "0000");
                    terminal.see_the_new_recovery_key();
                    terminal.type_line("");
                }
            }),
            case(&["master", "recover"], |terminal, made| {
                terminal.answer(PROMPT_FOR_A_KEY, "no recovery key");
                terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key.to_lowercase());
                terminal.answer_twice(NEW, NEW_PASSWORD);
                terminal.note_the_new_recovery_key();
            }),
            case(&["master", "recover"], |terminal, _| {
                for _ in 0..3 {
                    terminal.answer(PROMPT_FOR_A_KEY, "no recovery key");
                }
            }),
            silent(&["master", "recover", "--key-file", "key.txt"])
                .after(|world| fs::write(world.folder.join("key.txt"), "hello").unwrap()),
            silent(&["master", "recover", "--key-file", "key.txt"]).after(|world| {
                fs::write(
                    world.folder.join("key.txt"),
                    "0000-0000-0000-0000-0000-0000-0000-0000\n",
                )
                .unwrap();
            }),
        ],
    );
}

#[test]
fn an_entry_that_another_program_wrote() {
    let id_of_the_shop = "22222222-2222-4222-8222-222222222222";
    let old = moved_to(MAIL, id_of_the_shop);
    let changing = with(MAIL, &[OF_A_COMPANY, OF_A_CHANGE]);
    let with_a_passkey = with(MAIL, &[r#""passkey":{"credential":"Y3JlZGVudGlhbA=="}"#]);
    assert_the_outcomes_of_go(
        "an entry that another program wrote",
        &[
            case(&["login", "list"], unlock).on(&[
                &old,
                SHOP,
                &with(SHOP_OF_A_COMPANY, &[OF_A_CHANGE]),
            ]),
            case(&["login", "remove", "Shop"], say_yes).on(&[&old, SHOP, SHOP_OF_A_COMPANY]),
            case(&["login", "remove", "Mail"], unlock).on(&[&old, SHOP]),
            case(&["login", "remove", "Mail"], say_yes).on(&[&with_a_passkey, SHOP]),
            case(&["login", "add", "Mail"], |terminal, made| {
                say_yes(terminal, made);
                terminal.answer("이메일 (Enter: 기존 값 유지): ", "");
                terminal.answer("비밀번호 (Enter: 기존 값 유지): ", "typed-1");
                terminal.answer("비밀번호 확인: ", "typed-1");
            })
            .on(&[&changing]),
            case(
                &[
                    "key",
                    "add",
                    "Mail",
                    "--vault",
                    "--scheme",
                    "bearer",
                    "--url",
                    "https://api.example.com/v1/",
                ],
                change_the_value,
            )
            .on(&[&changing]),
            case(
                &[
                    "key",
                    "add",
                    "Mail",
                    "--vault",
                    "--scheme",
                    "bearer",
                    "--url",
                    "https://api.example.com/v1/",
                ],
                unlock,
            )
            .on(&[&with_a_passkey]),
        ],
    );
}

#[test]
fn a_vault_without_a_master_password() {
    assert_the_outcomes_of_go(
        "a vault without a master password",
        &[
            case(&["login", "list"], |terminal, made| {
                terminal.answer(PROMPT_FOR_A_KEY, "no recovery key");
                terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
            })
            .after(no_master_password),
            case(&["master", "change"], |terminal, made| {
                terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
                terminal.answer_twice(NEW, NEW_PASSWORD);
            })
            .after(no_master_password),
            case(&["master", "recovery-key"], |terminal, made| {
                terminal.answer(PROMPT_FOR_A_KEY, &made.recovery_key);
                terminal.note_the_new_recovery_key();
            })
            .after(no_master_password),
            case(&["login", "remove", "Mail"], |terminal, _| {
                for _ in 0..3 {
                    terminal.answer(PROMPT_FOR_A_KEY, "0000-0000-0000-0000-0000-0000-0000-0000");
                }
            })
            .after(no_master_password),
        ],
    );
}
