#![cfg(test)]

use crate::command_lines::WAYS_TO_THE_HELP_OF_THE_CODES;
use crate::support::{list_of, output_of, refusal, said_by, Said, World, MAIL, PASSWORD, PROGRAM};
use std::fs::{self, File};
use std::io::Read;
use std::process::Command;

pub const STARTS_WITHOUT_A_TERMINAL: &str =
    "use POSIX; POSIX::setsid() > 0 or die; exec @ARGV or die";
pub const NO_TERMINAL: &str = "터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다";

fn without_a_terminal(world: &World, arguments: &[&str]) -> Command {
    let mut command = Command::new("/usr/bin/perl");
    world.surround(&mut command);
    command
        .args(["-e", STARTS_WITHOUT_A_TERMINAL, PROGRAM])
        .args(arguments);
    command
}

#[test]
fn a_command_of_the_vault_reads_no_password_from_a_pipe() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let file = world.folder.join("password.txt");
    fs::write(&file, format!("{PASSWORD}\n")).unwrap();
    let mut read_on = File::open(file).unwrap();

    let output = output_of(
        without_a_terminal(&world, &["login", "list"]).stdin(read_on.try_clone().unwrap()),
    );

    let said = Said {
        status: output.status.code().unwrap(),
        output: String::from_utf8(output.stdout).unwrap(),
        error: String::from_utf8(output.stderr).unwrap(),
    };
    assert_eq!(said, refusal(2, NO_TERMINAL));
    let mut left = String::new();
    read_on.read_to_string(&mut left).unwrap();
    assert_eq!(left, format!("{PASSWORD}\n"));
}

#[test]
fn each_command_of_the_vault_needs_a_terminal() {
    let world = World::new();
    for line in [
        &["file", "init"][..],
        &["login", "add", "New"],
        &["login", "remove", "Mail"],
        &["key", "add", "records", "--vault", "--scheme", "bearer"],
        &["key", "list", "--vault"],
        &["key", "remove", "records", "--vault"],
        &["master", "change"],
        &["master", "recover"],
        &["master", "recovery-key"],
    ] {
        assert_eq!(
            said_by(&mut without_a_terminal(&world, line)),
            refusal(2, NO_TERMINAL),
            "{line:?}"
        );
    }
}

#[test]
fn a_wrong_command_line_opens_neither_the_terminal_nor_the_file() {
    let world = World::new();
    let made = Command::new("/usr/bin/mkfifo")
        .arg(world.vault_file())
        .status()
        .unwrap();
    assert!(made.success());

    for line in [
        &["show", "Mail"][..],
        &["login", "add", "Mail", "--password", "old"],
        &["login", "add", "Mail", "--url"],
    ] {
        let said = said_by(&mut without_a_terminal(&world, line));

        assert_eq!(said.status, 64, "{line:?}");
        assert!(!said.error.contains("터미널"), "{}", said.error);
    }
}

#[test]
fn the_help_needs_no_terminal() {
    let world = World::new();
    for line in [&[][..], &["help"], &["show", "--help"], &["show", "-h"]] {
        assert_eq!(
            said_by(&mut without_a_terminal(&world, line)),
            said_by(&mut world.command(&["help"])),
            "{line:?}"
        );
    }
    for line in WAYS_TO_THE_HELP_OF_THE_CODES {
        assert_eq!(
            said_by(&mut without_a_terminal(&world, line)),
            said_by(&mut world.command(&["otp"])),
            "{line:?}"
        );
    }
}
