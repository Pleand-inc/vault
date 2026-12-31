#![cfg(test)]

use crate::commands::{
    command_of_a_run_that_touches, command_of_the_part, command_of_the_program_at, error_of,
    text_of, vault_key,
};
use crate::home::Home;
use crate::process_of_the_keys::when;
use crate::starting_a_hold::{line_of, output_when_it_ended};
use crate::world::{entries_of, key_entry, World};
use std::fs::{self, DirEntry};
use std::path::{Path, PathBuf};
use std::process::Command;

const PARTS_OF_ROOT: [&str; 5] = [
    "part lock",
    "part hold",
    "part code",
    "part install",
    "part update",
];

fn folders_whose_enrollment_and_rules_are_pipes(home: &Home) -> [(&'static str, PathBuf); 2] {
    let [code_folder, rule_folder] = ["code", "rules"].map(|name| home.folder.join(name));
    let enrollment_folder = code_folder.join("enrollment");
    fs::create_dir_all(&enrollment_folder).unwrap();
    fs::create_dir(&rule_folder).unwrap();
    let made = Command::new("mkfifo")
        .arg(enrollment_folder.join("enrollment.json"))
        .arg(rule_folder.join("vault-key-code"))
        .status()
        .unwrap();
    assert!(made.success());
    [
        ("VAULT_OTP_CODE_FOLDER", code_folder),
        ("VAULT_OTP_RULE_FOLDER", rule_folder),
    ]
}

#[test]
fn part_lock_of_an_ordinary_user_closes_the_keys_and_reads_neither_the_enrollment_nor_the_rules() {
    let home = Home::with_a_vault();
    let folders = folders_whose_enrollment_and_rules_are_pipes(&home);
    let mut holding = home.holds_its_keys();
    assert!(home.keys_are_open());

    let locked = output_when_it_ended(command_of_the_part(&home, &["lock"]).envs(folders));
    let state = vault_key(&home, &["state"]);

    assert_eq!(locked.status.code(), Some(0), "{}", error_of(&locked));
    assert_eq!(text_of(&locked.stdout), "키를 닫았습니다.\n");
    assert_eq!(state.status.code(), Some(3));
    assert_eq!(text_of(&state.stdout), "키가 닫혀 있습니다.\n");
    when(|| holding.process.child.try_wait().unwrap().is_some());
    assert_eq!(holding.process.child.wait().unwrap().code(), Some(0));
}

#[test]
fn part_hold_of_an_ordinary_user_opens_another_vault_and_reads_neither_of_the_two() {
    let home = Home::with_a_vault();
    home.world.enroll();
    let folders = folders_whose_enrollment_and_rules_are_pipes(&home);
    let another = World::new();
    another.write_vault(&entries_of(&[key_entry(
        "measuring-1",
        "https://localhost:1/",
        "bearer",
    )]));

    let _holding = home.holds_by(
        home.command_of_a_hold_of(&another, &line_of(&another.vault_key))
            .envs(folders),
    );
    let run = command_of_a_run_that_touches(&home.folder.join("started"), &home)
        .env("VAULT_FILE", another.places().vault_file)
        .output()
        .unwrap();

    assert_eq!(run.status.code(), Some(0), "{}", error_of(&run));
    assert!(home.folder.join("started").exists());
    assert!(!home.was_asked_for_a_presence());
}

#[test]
fn words_that_vault_does_not_take_name_no_part_of_root_and_leave_the_keys_open() {
    let home = Home::with_a_vault();
    let _holding = home.holds_its_keys();

    for words in [
        &["part", "code", "hold"][..],
        &["part", "open", "123456"],
        &["part", "lock", "now"],
        &["lock"],
    ] {
        let output =
            output_when_it_ended(&mut command_of_the_program_at(&home.vault(), &home, words));

        assert!(!output.status.success(), "{words:?}");
        for part in PARTS_OF_ROOT {
            assert!(!error_of(&output).contains(part), "{}", error_of(&output));
        }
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
fn no_line_for_a_person_names_a_part_of_root() {
    let crate_of_vault = Path::new(env!("CARGO_MANIFEST_DIR"));

    let lines: Vec<String> = [
        crate_of_vault.join("src"),
        crate_of_vault.with_file_name("vault-key").join("src"),
        crate_of_vault.with_file_name("vault-update").join("src"),
    ]
    .iter()
    .flat_map(|folder| files_under(folder))
    .filter(|file| file.extension().is_some_and(|extension| extension == "rs"))
    .flat_map(|file| {
        fs::read_to_string(file)
            .unwrap()
            .lines()
            .filter(|line| holds_hangul(line))
            .map(str::to_owned)
            .collect::<Vec<String>>()
    })
    .collect();

    assert_ne!(lines, Vec::<String>::new());
    let that_name_a_part: Vec<&String> = lines
        .iter()
        .filter(|line| PARTS_OF_ROOT.iter().any(|part| line.contains(part)))
        .collect();
    assert_eq!(that_name_a_part, Vec::<&String>::new());
}
