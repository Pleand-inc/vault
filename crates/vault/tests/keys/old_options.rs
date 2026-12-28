#![cfg(test)]

use crate::commands::{error_of, input_of, text_of};
use crate::mac_with_added_keys::Mac;
use crate::standing::{has_no_listener, home_with_a_standing};
use std::io::Seek;

const LINE_OF_IN: &str = "--in 은 --environment 로 바뀌었습니다\n";
const LINE_OF_KEY: &str = "--key 는 --scheme 으로 바뀌었습니다\n";
const RECORDS_OF_PRODUCTION: [&str; 7] = [
    "records",
    "--scheme",
    "bearer",
    "--url",
    "https://example.com",
    "--environment",
    "production",
];

struct MacWithAKeyAndAPort {
    mac: Mac,
    port: u16,
}

impl MacWithAKeyAndAPort {
    fn new() -> Self {
        let (home, port) = home_with_a_standing();
        let mac = Mac::of(home);
        let added = mac.add(&RECORDS_OF_PRODUCTION, "the-value");
        assert!(added.status.success(), "{}", error_of(&added));
        Self { mac, port }
    }

    fn assert_that_an_act_ends_with(&self, line: &str, words: &[&str]) {
        let made = self.mac.home.folder.join("made");
        let mut value = input_of(&self.mac.home, "another-value");
        let mut command = self.mac.command(words);
        command.stdin(value.try_clone().unwrap());
        if words.first() == Some(&"run") {
            command.args(["--", "touch"]).arg(&made);
        }

        let output = command.output().unwrap();

        assert_eq!(output.status.code(), Some(2), "{words:?}");
        assert_eq!(error_of(&output), line, "{words:?}");
        assert_eq!(output.stdout, b"", "{words:?}");
        assert_eq!(value.stream_position().unwrap(), 0, "{words:?}");
        assert!(!made.exists(), "{words:?}");
        assert!(has_no_listener(self.port), "{words:?}");
        assert_eq!(self.mac.labels_in_the_file(), ["records (production)"]);
    }
}

#[test]
fn the_old_option_of_the_environment_ends_each_act_that_takes_one_with_its_new_name() {
    let on_a_mac = MacWithAKeyAndAPort::new();
    let acts: [&[&str]; 5] = [
        &["run", "records", "--in", "production", "ADDRESS", "TOKEN"],
        &[
            "run",
            "records",
            "--then",
            "other",
            "--in",
            "production",
            "ADDRESS",
            "TOKEN",
        ],
        &["remove", "records", "--in", "production"],
        &["stand", "records", "--in", "production"],
        &[
            "add",
            "records",
            "--scheme",
            "bearer",
            "--url",
            "https://example.com",
            "--in",
            "production",
        ],
    ];

    for act in acts {
        on_a_mac.assert_that_an_act_ends_with(LINE_OF_IN, act);
    }
}

#[test]
fn the_old_option_of_the_scheme_ends_each_act_with_its_new_name() {
    let on_a_mac = MacWithAKeyAndAPort::new();
    let acts: [&[&str]; 4] = [
        &[
            "add",
            "records",
            "--key",
            "bearer",
            "--url",
            "https://example.com",
        ],
        &["remove", "records", "--key", "bearer"],
        &["run", "records", "--key", "bearer", "ADDRESS", "TOKEN"],
        &["stand", "records", "--key", "bearer"],
    ];

    for act in acts {
        on_a_mac.assert_that_an_act_ends_with(LINE_OF_KEY, act);
    }
}

#[test]
fn both_old_options_end_an_add_with_the_line_of_in_and_then_the_line_of_key() {
    let on_a_mac = MacWithAKeyAndAPort::new();

    on_a_mac.assert_that_an_act_ends_with(
        &format!("{LINE_OF_IN}{LINE_OF_KEY}"),
        &[
            "add",
            "records",
            "--key",
            "bearer",
            "--url",
            "https://example.com",
            "--in",
            "production",
        ],
    );
}

#[test]
fn an_old_option_with_its_value_in_one_word_ends_with_the_same_line() {
    let on_a_mac = MacWithAKeyAndAPort::new();

    on_a_mac.assert_that_an_act_ends_with(
        LINE_OF_IN,
        &["run", "records", "--in=production", "ADDRESS", "TOKEN"],
    );
    on_a_mac.assert_that_an_act_ends_with(
        LINE_OF_KEY,
        &[
            "add",
            "records",
            "--key=bearer",
            "--url",
            "https://example.com",
        ],
    );
}

#[test]
fn old_options_among_the_words_of_the_command_of_a_run_are_its_words() {
    let mac = Mac::new();
    let added = mac.add(&["signer", "--scheme", "variable"], "the-value");

    let run = mac.output(&[
        "run",
        "signer",
        "VALUE",
        "--",
        "sh",
        "-c",
        r#"echo "$1" "$2""#,
        "sh",
        "--in",
        "--key",
    ]);

    assert_eq!(added.status.code(), Some(0));
    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert_eq!(text_of(&run.stdout), "--in --key\n");
}
