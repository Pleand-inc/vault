#![cfg(test)]

use crate::commands::{input_of, script_at_a_terminal, text_of};
use crate::mac_with_added_keys::Mac;
use crate::process_of_the_keys::when;
use std::env;
use std::fs::{self, Permissions};
use std::io::{self, Seek};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::os::unix::process::CommandExt;
use std::process::{Child, Command, Stdio};
use vault_key::added_keys::{self, day_of};
use vault_key::record::ActOnAnAddedKey;

const RECORDS_OF_STAGING: [&str; 7] = [
    "records",
    "--scheme",
    "bearer",
    "--url",
    "https://api.example.com",
    "--environment",
    "staging",
];
const ACTS_OF_A_FIRST_ADD: [&str; 2] = ["make-asking-keys", "open"];
const STARTS_ITS_WORDS_AND_ENDS_AS_THEY_DO: &str = r#""$@"; status=$?; exit "$status""#;
const NAME_THAT_A_STARTER_GIVES_ITSELF: &str = "a-starter-under-a-name-of-its-own";

fn words(base: &[&str], more: &[&str]) -> Vec<String> {
    [base, more]
        .concat()
        .iter()
        .map(|word| (*word).to_owned())
        .collect()
}

fn add_a_value(mac: &Mac, name: &str) {
    let output = mac.add(&[name, "--scheme", "variable"], "the-value");
    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
}

fn started_in_silence(mut command: Command) -> Child {
    command
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap()
}

#[test]
fn a_key_is_added_without_a_terminal_a_person_and_the_file_of_the_vault() {
    let mac = Mac::new();
    fs::set_permissions(
        mac.home.world.places().vault_file,
        Permissions::from_mode(0o000),
    )
    .unwrap();

    let output = mac.add(&RECORDS_OF_STAGING, "the-value\n");

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let line = text_of(&output.stdout);
    assert_eq!(line.lines().count(), 1);
    assert!(line.contains("records") && line.contains("staging"));
    assert!(!line.contains("the-value"));
    assert_eq!(mac.acts_of_the_helper(), ACTS_OF_A_FIRST_ADD);
    assert!(!mac.home.has_a_process_that_holds_the_keys());
    assert_eq!(mac.labels_in_the_file(), ["records (staging)"]);
    assert_eq!(
        mac.value_that_opens("records", Some("staging")).as_deref(),
        Some("the-value")
    );
}

#[test]
fn an_add_takes_its_options_in_any_order() {
    let mac = Mac::new();

    let output = mac.add(
        &[
            "store",
            "--access-key-id",
            "AKIDEXAMPLE",
            "--until",
            "2999-06-30",
            "--url",
            "https://s3.example.com",
            "--scheme",
            "sigv4",
        ],
        "the-value",
    );

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    let keys = added_keys::of_the_form_in(&mac.file());
    let store = &keys.named("store", None).unwrap().fields;
    assert_eq!(store.scheme.name(), "sigv4");
    assert_eq!(store.address.as_deref(), Some("https://s3.example.com"));
    assert_eq!(store.access_key_id.as_deref(), Some("AKIDEXAMPLE"));
    assert_eq!(store.until, day_of("2999-06-30"));
    assert_eq!(
        mac.value_that_opens("store", None).as_deref(),
        Some("the-value")
    );
}

#[test]
fn an_add_and_a_removal_at_one_time_each_leave_their_change() {
    let mac = Mac::new();
    add_a_value(&mac, "second");
    add_a_value(&mac, "third");

    let mut adding =
        started_in_silence(mac.adding(&["first", "--scheme", "variable"], "the-value"));
    let mut removing = started_in_silence(mac.command(&["remove", "third"]));

    assert!(adding.wait().unwrap().success());
    assert!(removing.wait().unwrap().success());
    assert_eq!(mac.labels_in_the_file(), ["first", "second"]);
}

#[test]
fn two_first_adds_at_one_time_leave_two_keys_that_one_key_of_the_mac_opens() {
    let mac = Mac::new();

    let mut first =
        started_in_silence(mac.adding(&["first", "--scheme", "variable"], "of-the-first"));
    let mut second =
        started_in_silence(mac.adding(&["second", "--scheme", "variable"], "of-the-second"));

    assert!(first.wait().unwrap().success());
    assert!(second.wait().unwrap().success());
    assert_eq!(mac.labels_in_the_file(), ["first", "second"]);
    assert_eq!(
        mac.value_that_opens("first", None).as_deref(),
        Some("of-the-first")
    );
    assert_eq!(
        mac.value_that_opens("second", None).as_deref(),
        Some("of-the-second")
    );
}

#[test]
fn the_file_of_the_added_keys_gives_no_other_user_a_right() {
    let mac = Mac::new();

    add_a_value(&mac, "records");

    let mode = fs::metadata(mac.file()).unwrap().mode();
    assert_eq!(mode & 0o777, 0o600);
}

#[test]
fn an_addition_that_is_not_of_the_form_ends_with_2_names_its_word_and_reads_no_value() {
    let mac = Mac::new();
    let long_name = "a".repeat(65);
    let long_environment = "a".repeat(33);
    let bearer = ["--scheme", "bearer", "--url", "https://api.example.com"];
    let records = [&["records"][..], &bearer[..]].concat();
    let sigv4 = [
        "records",
        "--scheme",
        "sigv4",
        "--url",
        "https://s3.example.com",
    ];
    let with_the_address =
        |address| words(&["records", "--scheme", "bearer", "--url", address], &[]);
    let refused = [
        (words(&["Records"], &bearer), "Records"),
        (words(&[""], &bearer), "''"),
        (words(&[&long_name], &bearer), long_name.as_str()),
        (
            words(&["records", "--url", "https://api.example.com"], &[]),
            "--scheme",
        ),
        (
            words(
                &["records", "--scheme", "basic"],
                &["--url", "https://api.example.com"],
            ),
            "basic",
        ),
        (words(&["records", "--scheme", "bearer"], &[]), "--url"),
        (with_the_address("ftp://example.com"), "ftp://example.com"),
        (with_the_address("http://example.com"), "http://example.com"),
        (with_the_address("https:///v1"), "https:///v1"),
        (
            words(
                &["records", "--scheme", "variable"],
                &["--url", "https://example.com"],
            ),
            "https://example.com",
        ),
        (words(&records, &["--environment", "Staging"]), "Staging"),
        (
            words(&records, &["--environment", &long_environment]),
            long_environment.as_str(),
        ),
        (words(&records, &["--until", "30-06-2027"]), "30-06-2027"),
        (words(&records, &["--until", "2027-02-30"]), "2027-02-30"),
        (words(&records, &["--until", "2000-01-01"]), "2000-01-01"),
        (
            words(&records, &["--access-key-id", "A"]),
            "--access-key-id",
        ),
        (words(&sigv4, &[]), "--access-key-id"),
        (words(&sigv4, &["--access-key-id", ""]), "--access-key-id"),
        (
            words(
                &records,
                &["--environment", "staging", "--environment", "staging"],
            ),
            "--environment",
        ),
        (words(&records, &["--level", "asked"]), "--level"),
        (words(&records, &["--input", "asked"]), "--input"),
    ];

    for (arguments, word) in refused {
        let arguments: Vec<&str> = arguments.iter().map(String::as_str).collect();
        let mut value = input_of(&mac.home, "the-value\n");
        let mut adding = mac.command(&[&["add"], &arguments[..]].concat());
        adding.stdin(value.try_clone().unwrap());

        let output = adding.output().unwrap();

        assert_eq!(output.status.code(), Some(2), "{arguments:?}");
        let message = text_of(&output.stderr);
        assert!(message.contains(word), "{word} in {message}");
        assert_eq!(value.stream_position().unwrap(), 0, "{arguments:?}");
    }
    assert!(!mac.file().exists());
    assert_eq!(mac.acts_of_the_helper(), Vec::<String>::new());
    assert_eq!(mac.text_of_the_record(), "");
}

#[test]
fn an_add_at_a_terminal_ends_with_2_without_waiting_and_says_to_pipe_the_value() {
    let mac = Mac::new();
    let (never_written, kept_open) = io::pipe().unwrap();
    let status = mac.home.folder.join("status");
    let script = format!(
        "'{}' key add {}\necho $? > '{}'",
        mac.home.vault().display(),
        RECORDS_OF_STAGING.join(" "),
        status.display()
    );

    let mut started = script_at_a_terminal(&mac.home, &script)
        .stdin(never_written)
        .spawn()
        .unwrap();
    when(|| started.try_wait().unwrap().is_some());
    let output = started.wait_with_output().unwrap();
    drop(kept_open);

    assert_eq!(fs::read_to_string(status).unwrap(), "2\n");
    assert!(text_of(&output.stdout).contains("파이프"));
    assert!(!mac.file().exists());
}

#[test]
fn the_lines_of_an_add_and_a_removal_name_the_program_that_started_the_command() {
    let mac = Mac::new();
    let this_program = env::current_exe().unwrap();
    let name_of_this_program = this_program.file_name().unwrap().to_string_lossy();

    let added = mac.add(&RECORDS_OF_STAGING, "the-value");
    let removed = mac.output(&["remove", "records", "--environment", "staging"]);

    assert_eq!(added.status.code(), Some(0));
    assert_eq!(removed.status.code(), Some(0));
    let line = text_of(&removed.stdout);
    assert!(line.contains("records") && line.contains("staging"));
    let lines = mac.lines_of_its_adds_and_removals();
    let acts: Vec<ActOnAnAddedKey> = lines.iter().map(|line| line.act).collect();
    assert_eq!(acts, [ActOnAnAddedKey::Add, ActOnAnAddedKey::Remove]);
    for line in lines {
        assert_eq!(line.program.as_deref(), Some(&*name_of_this_program));
    }
    assert!(!mac.text_of_the_record().contains("the-value"));
    assert_eq!(mac.labels_in_the_file(), Vec::<String>::new());
}

#[test]
fn the_line_names_the_first_word_of_the_command_line_of_the_starter_and_not_its_file() {
    let mac = Mac::new();
    let adding = mac.adding(&RECORDS_OF_STAGING, "the-value");
    let mut starter = Command::new("/bin/sh");
    starter
        .arg0(NAME_THAT_A_STARTER_GIVES_ITSELF)
        .args(["-c", STARTS_ITS_WORDS_AND_ENDS_AS_THEY_DO, "sh"])
        .arg(adding.get_program())
        .args(adding.get_args())
        .envs(
            adding
                .get_envs()
                .filter_map(|(name, value)| Some((name, value?))),
        )
        .stdin(input_of(&mac.home, "the-value"));

    let added = starter.output().unwrap();

    assert_eq!(added.status.code(), Some(0));
    let programs: Vec<Option<String>> = mac
        .lines_of_its_adds_and_removals()
        .into_iter()
        .map(|line| line.program)
        .collect();
    assert_eq!(
        programs,
        [Some(NAME_THAT_A_STARTER_GIVES_ITSELF.to_owned())]
    );
}

#[test]
fn the_list_after_the_only_key_was_removed_ends_with_0_and_says_that_there_is_none() {
    let mac = Mac::new();
    add_a_value(&mac, "records");
    let removed = mac.output(&["remove", "records"]);
    assert_eq!(removed.status.code(), Some(0));

    let output = mac.output(&["list"]);

    assert_eq!(output.status.code(), Some(0));
    let listed = text_of(&output.stdout);
    assert!(listed.contains("넣은 키가 없습니다"), "{listed}");
    assert!(!listed.contains("records"), "{listed}");
    assert!(mac.file().exists());
}

#[test]
fn the_list_of_a_mac_without_a_file_ends_with_0_and_says_that_there_is_none() {
    let mac = Mac::new();

    let output = mac.output(&["list"]);

    assert_eq!(output.status.code(), Some(0));
    assert!(text_of(&output.stdout).contains("넣은 키가 없습니다"));
    assert!(!mac.file().exists());
    assert_eq!(mac.acts_of_the_helper(), Vec::<String>::new());
}
