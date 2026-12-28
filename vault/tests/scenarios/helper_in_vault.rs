#![cfg(test)]

use crate::support::{output_of, refusal, said_by, said_with, Said, World, PROGRAM};
use std::io::{pipe, PipeReader, Read, Write};
use std::process::Command;

const LINE_OF_A_MISUSE: &str = "usage: make | agree | make-asking-keys | sign | open\n";

fn pipe_that_holds(text: &str) -> PipeReader {
    let (reader, mut writer) = pipe().unwrap();
    writer.write_all(text.as_bytes()).unwrap();
    reader
}

fn said_of(option: &str) -> String {
    let output = output_of(Command::new("/usr/bin/otool").arg(option).arg(PROGRAM));
    assert!(output.status.success());
    String::from_utf8(output.stdout).unwrap()
}

#[test]
fn a_word_that_is_no_act_of_the_helper_ends_with_the_names_of_the_acts() {
    let world = World::new();
    for words in [
        &["part", "presence"][..],
        &["part", "presence", "show"],
        &["part", "presence", "Make"],
    ] {
        assert_eq!(
            said_by(&mut world.command(words)),
            Said {
                status: 2,
                output: String::new(),
                error: LINE_OF_A_MISUSE.to_owned(),
            },
            "{words:?}"
        );
    }
}

#[test]
fn each_act_that_takes_a_request_refuses_one_that_is_not_of_the_form() {
    let world = World::new();
    for act in ["agree", "sign", "open"] {
        for request in ["", "no JSON\n", "{}"] {
            let said = said_with(
                pipe_that_holds(request),
                &mut world.command(&["part", "presence", act]),
            );

            assert_eq!((said.status, said.output.as_str()), (2, ""), "{act}");
            assert!(
                said.error
                    .starts_with("the request is not the JSON that the act takes: "),
                "{act}: {}",
                said.error
            );
        }
    }
}

#[test]
fn other_first_words_reach_no_act_of_the_helper_and_leave_the_input_unread() {
    let world = World::new();
    for (words, unknown) in [
        (&["presence", "sign"][..], "presence"),
        (&["part", "Presence", "sign"], "part"),
        (&["Part", "presence", "sign"], "Part"),
        (&["other", "part", "presence", "sign"], "other"),
    ] {
        let mut input = pipe_that_holds("a text");

        let said = said_with(input.try_clone().unwrap(), &mut world.command(words));

        let mut left = String::new();
        input.read_to_string(&mut left).unwrap();
        assert_eq!(left, "a text", "{words:?}");
        assert_eq!(
            said,
            refusal(
                64,
                &format!("알 수 없는 명령 \"{unknown}\". vault help 를 보세요.")
            ),
            "{words:?}"
        );
    }
}

#[test]
fn a_command_of_a_person_answers_as_without_the_helper_and_leaves_the_input_unread() {
    let world = World::new();
    let mut input = pipe_that_holds("a text");

    let said = said_with(input.try_clone().unwrap(), &mut world.command(&["version"]));

    let mut left = String::new();
    input.read_to_string(&mut left).unwrap();
    assert_eq!(left, "a text");
    assert_eq!((said.status, said.error.as_str()), (0, ""));
    assert_eq!(said.output.lines().count(), 1, "{}", said.output);
}

#[test]
fn the_program_is_built_for_macos_11_with_the_swift_of_macos() {
    let commands = said_of("-l");
    let lowest: Vec<&str> = commands
        .lines()
        .filter_map(|line| line.trim().strip_prefix("minos "))
        .collect();

    assert_eq!(lowest, ["11.0"]);
    let libraries = said_of("-L");
    assert!(libraries.contains("/usr/lib/swift/libswiftCore.dylib"));
    assert!(!libraries.contains("@rpath"), "{libraries}");
}
