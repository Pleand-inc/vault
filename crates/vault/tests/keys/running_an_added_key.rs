#![cfg(test)]

use crate::commands::{script_at_a_terminal, text_of, Started};
use crate::mac_with_added_keys::Mac;
use crate::ports::free_port;
use crate::process_of_the_keys::when;
use crate::world::parts_of_8_characters;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::collections::BTreeSet;
use std::fs::{self, Permissions};
use std::net::TcpStream;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::Command;
use std::thread;
use std::time::Duration;

const ACTS_OF_THE_HELPER_THAT_ASK_NO_PERSON: [&str; 2] = ["make-asking-keys", "open"];
const FORM_OF_A_RUN_OF_A_SERVICE: &str = "<주소 변수> <토큰 변수> -- <명령>";
const TENTHS_OF_A_SECOND_FOR_A_RUN: u32 = 200;
const NOTES_THE_NAMES_OF_ITS_VARIABLES: &str = r#"env | cut -d= -f1 | sort > "$NAMES""#;
const NOTES_THE_PORTS_AT_WHICH_ITS_PARENT_LISTENS: &str =
    r#"lsof -a -p "$PPID" -iTCP -sTCP:LISTEN -n -P > "$PORTS" 2>/dev/null"#;

fn add(mac: &Mac, arguments: &[&str], value: &str) {
    let output = mac.add(arguments, value);
    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
}

fn names_in(file: &Path) -> BTreeSet<String> {
    fs::read_to_string(file)
        .unwrap()
        .lines()
        .map(str::to_owned)
        .collect()
}

fn asked_no_person(mac: &Mac) -> bool {
    mac.acts_of_the_helper()
        .iter()
        .all(|act| ACTS_OF_THE_HELPER_THAT_ASK_NO_PERSON.contains(&act.as_str()))
}

fn in_the_surroundings_of(mut command: Command, (folder, name): (&Path, &str)) -> Command {
    command
        .env("OTHER", "kept")
        .env("NAMES", folder.join(format!("names-{name}")))
        .env("PORTS", folder.join(format!("ports-{name}")));
    command
}

#[test]
fn an_add_takes_one_line_feed_off_the_end_of_the_value_and_no_second_one() {
    let mac = Mac::new();
    let seen = mac.home.folder.join("seen");
    add(&mac, &["signer", "--scheme", "variable"], "the-value\n\n");
    let script = format!(r#"printf '%s' "$VALUE" > '{}'"#, seen.display());

    let output = mac.output(&["run", "signer", "VALUE", "--", "/bin/sh", "-c", &script]);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(fs::read_to_string(seen).unwrap(), "the-value\n");
}

#[test]
fn neither_the_terminal_nor_an_output_of_an_add_and_a_run_holds_a_part_of_the_value() {
    const VALUE: &str = "s5Kq-9vT2xW7-aB3dE8fG";
    let mac = Mac::new();
    let file = |name: &str| mac.home.folder.join(name);
    fs::write(file("value"), VALUE).unwrap();
    let script = format!(
        r#"cd '{}' || exit 1
cat value | ./vault key add records --scheme variable > added 2> errors-of-the-add
echo "the add ended with $?"
./vault key run records VALUE -- true > ran 2> errors-of-the-run
echo "the run ended with $?""#,
        mac.home.folder.display()
    );

    let output = script_at_a_terminal(&mac.home, &script).output().unwrap();

    let shown = text_of(&output.stdout);
    assert!(shown.contains("the add ended with 0"), "{shown}");
    assert!(shown.contains("the run ended with 0"), "{shown}");
    let acts = mac.acts_of_the_helper();
    assert_eq!(acts.iter().filter(|act| *act == "open").count(), 2);
    assert_eq!(
        mac.value_that_opens("records", None).as_deref(),
        Some(VALUE)
    );
    let texts = ["added", "errors-of-the-add", "ran", "errors-of-the-run"]
        .map(|name| fs::read_to_string(file(name)).unwrap())
        .into_iter()
        .chain([shown])
        .collect::<Vec<_>>()
        .join("\n");
    let found: Vec<String> = [VALUE.to_owned(), STANDARD.encode(VALUE)]
        .iter()
        .flat_map(|secret| parts_of_8_characters(secret))
        .filter(|part| texts.contains(part))
        .collect();
    assert_eq!(found, Vec::<String>::new());
}

#[test]
fn a_run_gives_a_key_of_the_scheme_variable_as_one_more_variable_and_listens_at_no_port() {
    let mac = Mac::new();
    let folder = &mac.home.folder;
    add(
        &mac,
        &[
            "database",
            "--scheme",
            "variable",
            "--environment",
            "production",
        ],
        "the-address",
    );
    add(
        &mac,
        &[
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com",
        ],
        "the-value",
    );
    let script = format!(
        r#"printf '%s' "$DATABASE_URL" > '{folder}/value'
printf '%s' "$OTHER" > '{folder}/other'
{NOTES_THE_NAMES_OF_ITS_VARIABLES}
{NOTES_THE_PORTS_AT_WHICH_ITS_PARENT_LISTENS}
exit 7"#,
        folder = folder.display()
    );
    let mut of_a_value = in_the_surroundings_of(
        mac.command(&[
            "run",
            "database",
            "--environment",
            "production",
            "DATABASE_URL",
            "--",
            "/bin/sh",
            "-c",
            &script,
        ]),
        (folder, "of-a-value"),
    );
    let mut of_a_service = in_the_surroundings_of(
        mac.command(&[
            "run",
            "records",
            "ADDRESS",
            "TOKEN",
            "--",
            "/bin/sh",
            "-c",
            NOTES_THE_PORTS_AT_WHICH_ITS_PARENT_LISTENS,
        ]),
        (folder, "of-a-service"),
    );
    let surroundings = in_the_surroundings_of(mac.command(&[]), (folder, "without-a-run"));
    let mut without_a_run = Command::new("/bin/sh");
    without_a_run
        .args(["-c", NOTES_THE_NAMES_OF_ITS_VARIABLES])
        .envs(
            surroundings
                .get_envs()
                .filter_map(|(name, value)| Some((name.to_owned(), value?.to_owned()))),
        );

    let output = of_a_value.output().unwrap();
    of_a_service.output().unwrap();
    assert!(without_a_run.status().unwrap().success());

    assert_eq!(output.status.code(), Some(7), "{}", text_of(&output.stderr));
    assert_eq!(
        fs::read_to_string(folder.join("value")).unwrap(),
        "the-address"
    );
    assert_eq!(fs::read_to_string(folder.join("other")).unwrap(), "kept");
    let mut names_with_the_variable = names_in(&folder.join("names-without-a-run"));
    names_with_the_variable.insert(String::from("DATABASE_URL"));
    assert_eq!(
        names_in(&folder.join("names-of-a-value")),
        names_with_the_variable
    );
    assert_eq!(
        fs::read_to_string(folder.join("ports-of-a-value")).unwrap(),
        ""
    );
    assert!(fs::read_to_string(folder.join("ports-of-a-service"))
        .unwrap()
        .contains("LISTEN"));
    assert!(!text_of(&output.stdout).contains("the-address"));
    assert!(!text_of(&output.stderr).contains("the-address"));
    assert!(!mac.text_of_the_record().contains("the-address"));
    assert!(asked_no_person(&mac));
}

#[test]
fn a_command_that_goes_on_keeps_the_value_of_a_key_that_was_replaced_after_its_start() {
    let mac = Mac::new();
    let file = |name: &str| mac.home.folder.join(name);
    let scheme = ["database", "--scheme", "variable"];
    add(&mac, &scheme, "the-address");
    let script = r#"touch "$1/started"
while [ ! -e "$1/replaced" ]; do sleep 0.05; done
printf '%s' "$DATABASE_URL" > "$1/seen""#;
    let words = ["run", "database", "DATABASE_URL", "--", "/bin/sh", "-c"];
    let mut run = Started {
        child: mac
            .command(&words)
            .args([script, "sh"])
            .arg(&mac.home.folder)
            .spawn()
            .unwrap(),
    };
    when(|| file("started").exists());

    let removed = mac.output(&["remove", "database"]);
    add(&mac, &scheme, "another-address");
    fs::write(file("replaced"), "").unwrap();

    assert_eq!(removed.status.code(), Some(0));
    assert!(run.child.wait().unwrap().success());
    assert_eq!(fs::read_to_string(file("seen")).unwrap(), "the-address");
    assert_eq!(
        mac.value_that_opens("database", None).as_deref(),
        Some("another-address")
    );
}

#[test]
fn a_run_whose_form_does_not_fit_the_scheme_of_its_key_ends_with_2_and_names_the_form_that_fits() {
    let mac = Mac::new();
    let started = mac.home.folder.join("started");
    let started = started.to_string_lossy();
    let port = free_port();
    add(&mac, &["database", "--scheme", "variable"], "the-address");
    let before_a_standing_address_is_set = mac.output(&["stand", "database"]);
    fs::write(
        mac.home.settings_file(),
        format!(
            r#"{{"standing":{{"port":{port},"token":"the-token-of-the-standing-address-of-this-mac"}}}}"#
        ),
    )
    .unwrap();
    fs::set_permissions(mac.home.settings_file(), Permissions::from_mode(0o600)).unwrap();
    add(
        &mac,
        &[
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com",
        ],
        "the-value",
    );
    let command = ["--", "/usr/bin/touch", &started];
    let of_a_value = "<변수> -- <명령>";
    let of_a_service = FORM_OF_A_RUN_OF_A_SERVICE;
    let words_of =
        |words: &[&str]| -> Vec<String> { words.iter().map(|word| (*word).to_owned()).collect() };
    let run_of = |words: &[&str]| words_of(&[&["run"][..], words, &command[..]].concat());
    let forms = [
        (run_of(&["records", "VALUE"]), ["bearer", of_a_service]),
        (
            run_of(&["database", "ADDRESS", "TOKEN"]),
            ["variable", of_a_value],
        ),
        (
            run_of(&["database", "--then", "records", "VALUE"]),
            ["variable", of_a_value],
        ),
        (
            run_of(&["records", "--then", "database", "ADDRESS", "TOKEN"]),
            ["variable", of_a_value],
        ),
        (
            run_of(&["measuring-1", "--then", "database", "ADDRESS", "TOKEN"]),
            ["variable", of_a_value],
        ),
        (words_of(&["stand", "database"]), ["variable", of_a_value]),
        (
            words_of(&["stand", "records", "--then", "database"]),
            ["variable", of_a_value],
        ),
    ];

    for (arguments, named) in forms {
        let arguments: Vec<&str> = arguments.iter().map(String::as_str).collect();
        let output = mac.output(&arguments);

        assert_eq!(output.status.code(), Some(2), "{arguments:?}");
        let message = text_of(&output.stderr);
        for word in named {
            assert!(message.contains(word), "{word} in {message}");
        }
    }
    assert_eq!(before_a_standing_address_is_set.status.code(), Some(2));
    assert!(!Path::new(&*started).exists());
    assert!(TcpStream::connect(("127.0.0.1", port)).is_err());
    assert!(asked_no_person(&mac));
}

#[test]
fn a_run_with_one_variable_for_a_name_that_is_no_added_key_ends_with_2_and_asks_nobody() {
    let mac = Mac::new();
    let started = mac.home.folder.join("started");
    let started = started.to_string_lossy();

    for name in ["measuring-1", "mistyped"] {
        let output = mac.output(&["run", name, "VALUE", "--", "/usr/bin/touch", &started]);

        assert_eq!(output.status.code(), Some(2), "{name}");
        let message = text_of(&output.stderr);
        assert!(message.contains(name), "{message}");
        assert!(
            message.contains("넣은 키도 이 Mac 에 허용한 키도 아닙니다"),
            "{message}"
        );
        assert!(message.contains("vault key list"), "{message}");
        assert!(message.contains(FORM_OF_A_RUN_OF_A_SERVICE), "{message}");
    }
    assert!(!Path::new(&*started).exists());
    assert_eq!(mac.acts_of_the_helper(), Vec::<String>::new());
    assert!(!mac.home.world.places().presence_file.exists());
    assert!(!mac.home.has_a_process_that_holds_the_keys());
}

#[test]
fn a_run_with_one_variable_names_the_environments_under_which_its_name_is_an_added_key() {
    let mac = Mac::new();
    let started = mac.home.folder.join("started");
    let started = started.to_string_lossy();
    add(
        &mac,
        &[
            "database",
            "--scheme",
            "variable",
            "--environment",
            "production",
        ],
        "the-address",
    );

    let output = mac.output(&["run", "database", "VALUE", "--", "/usr/bin/touch", &started]);

    assert_eq!(output.status.code(), Some(2));
    let message = text_of(&output.stderr);
    assert!(
        message.contains("넣은 키도 이 Mac 에 허용한 키도 아닙니다"),
        "{message}"
    );
    assert!(message.contains("production"), "{message}");
    assert!(!Path::new(&*started).exists());
}

#[test]
fn a_run_of_an_added_key_ends_while_the_file_of_the_vault_is_a_pipe_that_nobody_writes_to() {
    let mac = Mac::new();
    let started = mac.home.folder.join("started");
    let vault_file = mac.home.world.places().vault_file;
    add(
        &mac,
        &[
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://api.example.com",
        ],
        "the-value",
    );
    fs::remove_file(&vault_file).unwrap();
    let made = Command::new("/usr/bin/mkfifo")
        .arg(&vault_file)
        .status()
        .unwrap();
    assert!(made.success());
    let mut run = mac
        .command(&["run", "records", "ADDRESS", "TOKEN", "--", "/usr/bin/touch"])
        .arg(&started)
        .spawn()
        .unwrap();

    let mut status = None;
    for _ in 0..TENTHS_OF_A_SECOND_FOR_A_RUN {
        status = run.try_wait().unwrap();
        if status.is_some() {
            break;
        }
        thread::sleep(Duration::from_millis(100));
    }
    drop(run.kill());
    drop(run.wait());

    assert_eq!(status.and_then(|status| status.code()), Some(0));
    assert!(started.exists());
}
