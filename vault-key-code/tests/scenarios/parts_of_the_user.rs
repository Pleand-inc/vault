#![cfg(test)]

use crate::home_of_the_user::{output_while_it_has_time, Home, LINE_OF_OPEN_KEYS};
use crate::support::{text_of, World};
use std::fs::{self, DirEntry};
use std::path::{Path, PathBuf};
use std::process::Command;

const FOLDERS_OF_THE_PROGRAMS: [&str; 3] = ["vault/src", "vault-key/src", "vault-key-code/src"];

fn put_pipes_in_the_place_of_the_enrollment_and_the_rule(world: &World) {
    let places = world.places();
    fs::create_dir(&places.enrollment_folder).unwrap();
    fs::write(&places.lock, "").unwrap();
    let made = Command::new("mkfifo")
        .args([places.enrollment_file, world.rule_file()])
        .status()
        .unwrap();
    assert!(made.success());
}

#[test]
fn part_lock_of_an_ordinary_user_closes_the_keys_and_reads_neither_the_enrollment_nor_the_rule() {
    let home = Home::with_a_vault();
    let world = World::with_the_built_program_for(&home);
    put_pipes_in_the_place_of_the_enrollment_and_the_rule(&world);
    let (mut holding, _line) = home.holding();
    assert!(home.keys_are_open());

    let locked = output_while_it_has_time(
        home.command_at(&world.program, &["part", "lock"])
            .env("VAULT_KEY_CODE_RULE_FOLDER", &world.rule_folder),
    );

    assert_eq!(locked.status.code(), Some(0), "{}", text_of(&locked.stderr));
    assert!(!home.keys_are_open());
    assert_eq!(holding.child.wait().unwrap().code(), Some(0));
}

#[test]
fn part_hold_of_an_ordinary_user_opens_the_vault_of_the_variable_and_reads_neither_of_the_two() {
    let home = Home::with_a_vault();
    home.write_another_vault_where_the_user_keeps_theirs();
    let world = World::with_the_built_program_for(&home);
    put_pipes_in_the_place_of_the_enrollment_and_the_rule(&world);

    let (_holding, line) = home.holding_at(&world.program);

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.status_of_a_run().unwrap(), 0);
}

#[test]
fn words_that_it_does_not_take_end_with_2_name_no_part_and_leave_the_keys_open() {
    let home = Home::with_a_vault();
    let (_holding, _line) = home.holding();

    for words in [
        &["part"][..],
        &["part", "agent"],
        &["part", "open", "123456"],
        &["part", "lock", "now"],
        &["lock"],
    ] {
        let output = output_while_it_has_time(&mut home.command(words));

        let message = text_of(&output.stderr);
        assert_eq!(output.status.code(), Some(2), "{words:?}");
        for form in [
            "vault otp enroll\n",
            "vault otp open <6자리 코드>\n",
            "vault otp forget\n",
        ] {
            assert!(message.contains(form), "{message}");
        }
        assert!(!message.contains("vault-key-code part"), "{message}");
    }
    assert!(home.keys_are_open());
}

fn files_under(folder: &Path) -> Vec<PathBuf> {
    fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.as_ref().map(DirEntry::path).unwrap())
        .flat_map(|path| {
            if path.is_dir() {
                files_under(&path)
            } else {
                vec![path]
            }
        })
        .collect()
}

fn holds_hangul(line: &str) -> bool {
    line.chars()
        .any(|character| ('가'..='힣').contains(&character))
}

#[test]
fn only_the_two_lines_on_a_hold_that_failed_name_a_part_to_a_person() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();

    let mut lines: Vec<String> = FOLDERS_OF_THE_PROGRAMS
        .iter()
        .flat_map(|folder| files_under(&root.join(folder)))
        .filter(|file| file.extension().is_some_and(|extension| extension == "rs"))
        .flat_map(|file| {
            fs::read_to_string(file)
                .unwrap()
                .lines()
                .filter(|line| holds_hangul(line))
                .filter(|line| line.contains("part lock") || line.contains("part hold"))
                .map(|line| line.trim().to_owned())
                .collect::<Vec<String>>()
        })
        .collect();
    lines.sort();

    assert_eq!(
        lines,
        [
            r#""vault-key-code part hold 가 키를 열지 못했습니다: {what_it_wrote}""#,
            r#""vault-key-code part hold 의 답을 읽지 못했습니다: {cause}""#,
        ]
    );
}
