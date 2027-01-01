#![cfg(test)]

use crate::command_lines::assert_holds_the_forms_of_the_keys;
use crate::computer_with_keys::{pipe_that_holds, ComputerWithKeys};
use crate::support::{refusal, said_by, said_with, Said};
use std::fs;

const PRINTS_THE_VALUE: [&str; 7] = [
    "run",
    "records",
    "VALUE",
    "--",
    "sh",
    "-c",
    r#"printf %s "$VALUE""#,
];

fn computer_with_records_for_staging_and_without_an_environment() -> ComputerWithKeys {
    let computer = ComputerWithKeys::new();
    computer.add_a_value("records");
    let added = said_with(
        pipe_that_holds("the value of staging"),
        &mut computer.command(&words_of(
            "add records --scheme variable --environment staging",
        )),
    );
    assert_eq!(added.status, 0, "{}", added.error);
    computer
}

fn words_of(line: &str) -> Vec<&str> {
    line.split(' ').collect()
}

fn said_to(computer: &ComputerWithKeys, words: &[&str]) -> Said {
    said_with(
        pipe_that_holds("another value"),
        computer.started(&computer.vault()).args(words),
    )
}

fn said(computer: &ComputerWithKeys, line: &str) -> Said {
    said_to(computer, &words_of(line))
}

fn refused(option: &str) -> Said {
    refusal(64, &format!("알 수 없는 옵션: {option}"))
}

fn added_keys_of(computer: &ComputerWithKeys) -> String {
    fs::read_to_string(computer.places().added_keys_file).unwrap()
}

#[test]
fn an_environment_before_the_group_names_the_key_that_a_run_gets() {
    let computer = computer_with_records_for_staging_and_without_an_environment();

    for options in ["--environment staging", "--environment=staging"] {
        assert_eq!(
            said_to(
                &computer,
                &[&words_of(options)[..], &["key"], &PRINTS_THE_VALUE].concat()
            ),
            Said {
                status: 0,
                output: "the value of staging".to_owned(),
                error: String::new(),
            },
            "{options}"
        );
    }
}

#[test]
fn an_environment_before_the_group_names_the_key_that_a_removal_takes() {
    let computer = computer_with_records_for_staging_and_without_an_environment();

    let removed = said(&computer, "--environment staging key remove records");

    assert_eq!(removed.status, 0, "{}", removed.error);
    let listed = computer.said(&["list"]).output;
    assert!(listed.contains("records"), "{listed}");
    assert!(!listed.contains("staging"), "{listed}");
}

#[test]
fn an_add_takes_each_of_its_options_before_the_group() {
    let computer = ComputerWithKeys::new();
    for (line, values) in [
        (
            "--scheme sigv4 --url https://s3.example.com/ --environment staging --until 2099-06-30 --access-key-id AKIDEXAMPLE key add store",
            &["store", "sigv4", "https://s3.example.com/", "staging", "2099-06-30", "AKIDEXAMPLE"][..],
        ),
        (
            "--scheme=bearer --url=https://api.example.com/ key add drafts",
            &["drafts", "bearer", "https://api.example.com/"],
        ),
    ] {
        let added = said(&computer, line);

        assert_eq!(added.status, 0, "{}", added.error);
        let file = added_keys_of(&computer);
        for value in values {
            assert!(file.contains(&format!(r#""{value}""#)), "{value}: {file}");
        }
    }
}

#[test]
fn a_record_prints_as_many_lines_as_the_count_before_the_group_says() {
    let computer = computer_with_records_for_staging_and_without_an_environment();

    let whole = computer.said(&["record"]).output;
    let last = said(&computer, "--last 1 key record");

    assert_eq!(whole.lines().count(), 2, "{whole}");
    assert_eq!(last.status, 0, "{}", last.error);
    assert_eq!(
        last.output.lines().collect::<Vec<_>>(),
        whole.lines().skip(1).collect::<Vec<_>>()
    );
}

#[test]
fn an_act_does_with_an_option_before_the_group_what_it_does_with_one_after_its_name() {
    let computer = computer_with_records_for_staging_and_without_an_environment();
    let before = added_keys_of(&computer);
    for (line, act) in [
        (
            "--then drafts --then records key run other A T -- true",
            "run other --then drafts --then records A T -- true",
        ),
        (
            "--then records --environment staging key stand other --then works",
            "stand other --then records --environment staging --then works",
        ),
        (
            "--environment staging key run records --environment production V -- true",
            "run records --environment staging --environment production V -- true",
        ),
        (
            "--environment staging --environment production key run records V -- true",
            "run records --environment staging --environment production V -- true",
        ),
        (
            "--environment staging key stand records --environment staging",
            "stand records --environment staging --environment staging",
        ),
        (
            "--environment staging key remove records --environment staging",
            "remove records --environment staging --environment staging",
        ),
        ("--last 1 key record --last 1", "record --last 1 --last 1"),
        ("--scheme bearer key add", "add"),
        ("--only-here key add", "add"),
        (
            "--only-here --only-here key add records --scheme bearer --url https://api.example.com/",
            "add records --only-here --only-here --scheme bearer --url https://api.example.com/",
        ),
        ("--environment staging key remove", "remove"),
        ("--environment staging key run", "run"),
        ("--environment staging key stand", "stand"),
    ] {
        let of_the_act = computer.said(&words_of(act));

        assert_eq!(of_the_act.status, 2, "{act}");
        assert_eq!(said(&computer, line), of_the_act, "{line}");
    }
    assert_eq!(added_keys_of(&computer), before);
}

#[test]
fn an_option_of_an_add_on_both_sides_of_the_group_is_one_that_is_given_twice() {
    let computer = computer_with_records_for_staging_and_without_an_environment();
    let before = added_keys_of(&computer);
    for given in [
        "--scheme variable",
        "--url https://api.example.com/",
        "--environment staging",
        "--until 2099-06-30",
        "--access-key-id AKIDEXAMPLE",
        "--only-here",
    ] {
        let option = words_of(given)[0];
        let twice = said(&computer, &format!("{given} key add records {given}"));

        assert_eq!((twice.status, twice.output.as_str()), (2, ""), "{option}");
        assert!(
            twice
                .error
                .starts_with(&format!("{option} 옵션은 한 번만 적습니다")),
            "{}",
            twice.error
        );
    }
    assert_eq!(added_keys_of(&computer), before);
}

#[test]
fn an_option_before_the_group_that_the_act_does_not_take_is_named_and_the_act_does_nothing() {
    let computer = computer_with_records_for_staging_and_without_an_environment();
    let before = added_keys_of(&computer);
    for (options, act) in [
        ("--scheme variable", "run records VALUE -- env"),
        ("--url https://api.example.com/", "stand records"),
        ("--then drafts", "add records"),
        ("--until 2099-06-30", "remove records"),
        ("--access-key-id AKIDEXAMPLE", "run records VALUE -- env"),
        ("--only-here", "run records VALUE -- env"),
        ("--last 1", "run records VALUE -- env"),
        ("--environment staging", "record"),
        ("--type usage-fees", "add records"),
        ("--dir D", "add records"),
        ("--key-file F", "add records"),
        ("--asked", "add records"),
        ("--open", "add records"),
        ("--maker", "add records"),
        ("--check", "add records"),
        ("--yes", "add records"),
        ("--apply", "add records"),
        ("--token", "add records"),
        ("--until=2099-06-30", "add records"),
        ("--access-key-id=AKIDEXAMPLE", "add records"),
        ("--only-here=records", "add records"),
        ("--then=drafts", "stand records"),
        ("--last=1", "record"),
    ] {
        assert_eq!(
            said(&computer, &format!("{options} key {act}")),
            refused(words_of(options)[0]),
            "{options} {act}"
        );
    }
    assert_eq!(added_keys_of(&computer), before);
    assert!(!computer.has_a_process_that_holds_the_keys());
}

#[test]
fn an_act_that_takes_no_option_refuses_one_before_the_group_with_and_without_the_helper() {
    for computer in [
        ComputerWithKeys::new(),
        ComputerWithKeys::without_the_helper(),
    ] {
        for act in ["list", "state", "lock", "enroll"] {
            assert_eq!(
                said(&computer, &format!("--environment staging key {act}")),
                refused("--environment"),
                "{act}"
            );
        }
    }
}

#[test]
fn the_word_of_an_add_is_refused_before_what_does_not_take_it_with_and_without_the_helper() {
    for computer in [
        ComputerWithKeys::new(),
        ComputerWithKeys::without_the_helper(),
    ] {
        for after in [
            "key",
            "key remove records",
            "key stand records",
            "key record",
            "key list",
            "key state",
            "key lock",
            "key enroll",
            "key help",
            "key show",
            "key list --vault",
            "key remove records --vault",
            "otp enroll",
            "file where",
        ] {
            assert_eq!(
                said(&computer, &format!("--only-here {after}")),
                refused("--only-here"),
                "{after}"
            );
        }
        assert_eq!(
            said(&computer, "--only-here --yes key remove records"),
            refused("--only-here")
        );
        assert!(!computer.has_a_process_that_holds_the_keys());
    }
}

#[test]
fn a_removal_with_the_word_of_an_add_before_the_group_removes_nothing() {
    let computer = computer_with_records_for_staging_and_without_an_environment();
    let before = added_keys_of(&computer);

    let removed = said(&computer, "--only-here key remove records");

    assert_eq!(removed, refused("--only-here"));
    assert_eq!(added_keys_of(&computer), before);
}

#[test]
fn a_refused_lock_leaves_the_keys_open_and_a_refused_enrollment_asks_nothing() {
    let open = ComputerWithKeys::with_open_keys();
    let not_enrolled = ComputerWithKeys::new();

    let locked = said(&open, "--environment staging key lock");
    let shown = not_enrolled.shown_in_a_terminal(&format!(
        "'{}' --environment staging key enroll",
        not_enrolled.vault().display()
    ));

    assert_eq!(locked, refused("--environment"));
    assert!(open.has_a_process_that_holds_the_keys());
    assert!(shown.contains("알 수 없는 옵션: --environment"), "{shown}");
    assert!(!shown.contains("비밀번호"), "{shown}");
    assert!(!not_enrolled.places().presence_file.exists());
}

#[test]
fn the_help_of_the_group_and_a_word_that_is_no_act_are_answered_as_without_the_option() {
    let computer = ComputerWithKeys::without_the_helper();
    for line in [
        "--environment staging key",
        "--scheme bearer key help",
        "--yes key --help",
        "--environment staging key run --help",
        "--environment staging key run -h",
    ] {
        let said = said_by(computer.started(&computer.vault()).args(words_of(line)));

        assert_eq!((said.status, said.error.as_str()), (0, ""), "{line}");
        assert_holds_the_forms_of_the_keys(&said.output);
    }

    let no_act = said(&computer, "--environment staging key show");
    assert_eq!((no_act.status, no_act.output.as_str()), (64, ""));
    assert_holds_the_forms_of_the_keys(&no_act.error);
}
