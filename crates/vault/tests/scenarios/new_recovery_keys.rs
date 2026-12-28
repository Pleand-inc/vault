#![cfg(test)]

use crate::support::{list_of, names_in, World, MAIL, PASSWORD};
use crate::terminal::{
    last_characters_of, Terminal, CLEARED, OTHER_SCREEN, QUESTION_FOR_A_FOLDER,
    QUESTION_FOR_THE_LAST_CHARACTERS, SCREEN_OF_BEFORE,
};
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use time::{Duration, OffsetDateTime};
use vault_file::changing::NewVault;

const NOTICE: &str = include_str!("../../../../extension/src/recovery-readme.md");
const SAYS_THAT_THE_NOTICE_IS_THERE: &str =
    "같은 폴더에 AI 에이전트 접근 금지 안내문(README.md)을 두었습니다.";
const SAYS_THAT_NO_NOTICE_WAS_WRITTEN: &str =
    "이 폴더에는 이미 다른 README.md 가 있어 AI 접근 금지 안내문을 쓰지 않았습니다.";

pub const FILE_INIT: [&str; 2] = ["file", "init"];

pub type CommandThatShowsANewKey = ([&'static str; 2], fn(&mut Terminal, &str));

pub const COMMANDS_THAT_SHOW_A_NEW_KEY: [CommandThatShowsANewKey; 3] = [
    (["master", "recovery-key"], |terminal, _| terminal.unlock()),
    (["master", "recover"], |terminal, key| {
        terminal.answer("복구 키 (입력은 화면에 보이지 않음): ", key);
        terminal.answer_twice("새 마스터 비밀번호", PASSWORD);
    }),
    (FILE_INIT, |terminal, _| {
        terminal.answer_twice("마스터 비밀번호 (10자 이상)", PASSWORD);
    }),
];

fn vault_with_mail() -> (World, NewVault) {
    World::with_a_vault_of(&list_of(&[MAIL]))
}

fn is_a_file_of_a_key(name: &str) -> bool {
    name.starts_with("vault-recovery-key-")
        && Path::new(name).extension().is_some_and(|e| e == "txt")
}

pub fn files_of_keys_in(folder: &Path) -> Vec<PathBuf> {
    if !folder.exists() {
        return Vec::new();
    }
    names_in(folder)
        .into_iter()
        .filter(|name| is_a_file_of_a_key(name))
        .map(|name| folder.join(name))
        .collect()
}

fn the_file_of_a_key_in(folder: &Path) -> PathBuf {
    let files = files_of_keys_in(folder);
    assert_eq!(files.len(), 1, "{files:?}");
    files[0].clone()
}

fn asks_for_a_folder(world: &World) -> (Terminal, String) {
    let mut terminal = world.runs(&["master", "recovery-key"]);
    terminal.unlock();
    let key = terminal.see_the_new_recovery_key();
    terminal.type_line("");
    (terminal, key)
}

fn holds_the_key_on_the_other_screen_alone(world: &World, terminal: &Terminal, key: &str) {
    let screen = terminal.screen();
    let (before, on_the_other) = screen.split_once(OTHER_SCREEN).unwrap();
    let (on_the_other, afterwards) = on_the_other.split_once(SCREEN_OF_BEFORE).unwrap();
    assert!(on_the_other.contains(key));
    assert!(on_the_other.ends_with(CLEARED));
    let output = fs::read_to_string(world.folder.join("output.txt")).unwrap();
    let error = fs::read_to_string(world.folder.join("error.txt")).unwrap();
    for elsewhere in [before, afterwards, &output, &error] {
        for group in key.split('-') {
            assert!(!elsewhere.contains(group), "{group}: {elsewhere}");
        }
    }
}

#[test]
fn a_new_key_is_on_the_other_screen_alone_which_is_cleared_before_it_closes() {
    let (world, made) = vault_with_mail();
    let mut last_key = made.recovery_key.to_string();
    for (command, answers) in COMMANDS_THAT_SHOW_A_NEW_KEY {
        if command == FILE_INIT {
            fs::remove_file(world.vault_file()).unwrap();
        }
        let command = command.join(" ");
        let mut terminal =
            world.runs_in_a_shell(&format!(r#""$0" {command} >output.txt 2>error.txt"#));
        answers(&mut terminal, &last_key);
        last_key = terminal.save_the_new_recovery_key_into(&format!("~/keys of {command}"));
        terminal.ends_with(0);

        holds_the_key_on_the_other_screen_alone(&world, &terminal, &last_key);
    }
}

#[test]
fn enter_takes_the_folder_of_the_recovery_keys_in_the_documents() {
    let (world, _made) = vault_with_mail();
    let folder = world.home().join("Documents").join("vault-recovery");
    let (mut terminal, key) = asks_for_a_folder(&world);

    terminal.expect(&format!("{QUESTION_FOR_A_FOLDER}{}] ", folder.display()));
    terminal.type_line("");
    terminal.answer("저장할까요? (y/N) ", "y");
    terminal.ends_with(0);

    let file = the_file_of_a_key_in(&folder);
    assert!(fs::read_to_string(&file)
        .unwrap()
        .lines()
        .any(|line| line == key));
    let screen = terminal.screen();
    assert!(screen.contains(&format!("저장했습니다: {}\r\n", file.display())));
    assert!(!screen.contains(QUESTION_FOR_THE_LAST_CHARACTERS));
}

#[test]
fn a_folder_of_the_home_folder_is_named_with_a_tilde() {
    let (world, _made) = vault_with_mail();
    let (mut terminal, _key) = asks_for_a_folder(&world);
    terminal.save_the_recovery_key_into("~/keys");
    terminal.ends_with(0);
    the_file_of_a_key_in(&world.home().join("keys"));
    assert!(!world.folder.join("~").exists());
}

#[test]
fn after_a_no_another_folder_is_taken_and_offered_the_next_time() {
    let (world, _made) = vault_with_mail();
    let (mut terminal, _key) = asks_for_a_folder(&world);
    terminal.answer(QUESTION_FOR_A_FOLDER, "~/first");
    terminal.answer("저장할까요? (y/N) ", "n");
    terminal.save_the_recovery_key_into("~/second");
    terminal.ends_with(0);
    assert!(!world.home().join("first").exists());
    the_file_of_a_key_in(&world.home().join("second"));

    let (mut terminal, _key) = asks_for_a_folder(&world);

    terminal.expect(&format!(
        "{QUESTION_FOR_A_FOLDER}{}] ",
        world.home().join("second").display()
    ));
}

#[test]
fn a_folder_that_cannot_be_written_is_told_and_another_one_is_asked_for() {
    let (world, _made) = vault_with_mail();
    let locked = world.home().join("locked");
    fs::create_dir(&locked).unwrap();
    fs::set_permissions(&locked, Permissions::from_mode(0o500)).unwrap();
    let (mut terminal, _key) = asks_for_a_folder(&world);

    terminal.save_the_recovery_key_into("~/locked");

    terminal.expect("저장하지 못했습니다: ");
    terminal.save_the_recovery_key_into("~/keys");
    terminal.ends_with(0);
    assert!(terminal
        .screen_after("저장하지 못했습니다: ")
        .lines()
        .next()
        .is_some_and(|reason| !reason.is_empty()));
    assert_eq!(names_in(&locked), [""; 0]);
    the_file_of_a_key_in(&world.home().join("keys"));
}

#[test]
fn the_last_characters_are_taken_in_lower_case_and_no_file_holds_the_key() {
    let world = World::new();
    let mut terminal = world.runs(&FILE_INIT);
    terminal.answer_twice("마스터 비밀번호 (10자 이상)", PASSWORD);
    let key = terminal.see_the_new_recovery_key();
    terminal.type_line("");
    terminal.answer(QUESTION_FOR_A_FOLDER, "-");
    terminal.answer(
        QUESTION_FOR_THE_LAST_CHARACTERS,
        &last_characters_of(&key).to_lowercase(),
    );
    terminal.ends_with(0);
    assert!(world.vault_file().exists());
    assert_eq!(names_in(&world.home()), [""; 0]);
}

#[test]
fn three_wrong_answers_show_the_key_again_each_time_and_write_nothing() {
    let (world, _made) = vault_with_mail();
    let before = world.bytes();
    let (mut terminal, key) = asks_for_a_folder(&world);
    terminal.answer(QUESTION_FOR_A_FOLDER, "-");
    for _ in 0..3 {
        terminal.answer(QUESTION_FOR_THE_LAST_CHARACTERS, "0000");
        terminal.expect("맞지 않습니다. 복구 키를 다시 보여드립니다.");
        assert_eq!(terminal.see_the_new_recovery_key(), key);
        terminal.type_line("");
    }
    terminal.expect("취소했습니다.");
    terminal.ends_with(130);
    assert!(before == world.bytes());
}

fn names_of_the_minutes_around_now(numbers: &[u32]) -> Vec<String> {
    let now = OffsetDateTime::now_local().unwrap();
    (0..5)
        .flat_map(|minutes| {
            let moment = now + Duration::minutes(minutes);
            numbers.iter().map(move |number| {
                format!(
                    "vault-recovery-key-{:04}{:02}{:02}-{:02}{:02}{}.txt",
                    moment.year(),
                    u8::from(moment.month()),
                    moment.day(),
                    moment.hour(),
                    moment.minute(),
                    if *number == 1 {
                        String::new()
                    } else {
                        format!("-{number}")
                    }
                )
            })
        })
        .collect()
}

fn take_the_names_up_to(last: u32, folder: &Path) -> Vec<String> {
    fs::create_dir(folder).unwrap();
    let numbers: Vec<u32> = (1..=last).collect();
    let taken = names_of_the_minutes_around_now(&numbers);
    for name in &taken {
        fs::write(folder.join(name), "taken").unwrap();
    }
    taken
}

fn assert_that_they_stay(taken: &[String], folder: &Path) {
    for name in taken {
        assert_eq!(fs::read(folder.join(name)).unwrap(), b"taken");
    }
}

#[test]
fn a_name_that_is_taken_gets_a_number_up_to_99() {
    let (world, _made) = vault_with_mail();
    let folder = world.home().join("keys");
    let taken = take_the_names_up_to(98, &folder);
    let (mut terminal, _key) = asks_for_a_folder(&world);

    terminal.save_the_recovery_key_into("~/keys");

    terminal.expect("저장했습니다: ");
    terminal.ends_with(0);
    let new: Vec<PathBuf> = files_of_keys_in(&folder)
        .into_iter()
        .filter(|file| !taken.iter().any(|name| file.ends_with(name)))
        .collect();
    assert_eq!(new.len(), 1);
    assert!(new[0].to_str().unwrap().ends_with("-99.txt"));
    assert_that_they_stay(&taken, &folder);
}

#[test]
fn a_folder_in_which_each_name_is_taken_is_told_and_another_one_is_asked_for() {
    let (world, _made) = vault_with_mail();
    let folder = world.home().join("keys");
    let taken = take_the_names_up_to(99, &folder);
    let (mut terminal, _key) = asks_for_a_folder(&world);

    terminal.save_the_recovery_key_into("~/keys");

    terminal.expect("저장하지 못했습니다: ");
    terminal.expect(folder.to_str().unwrap());
    terminal.save_the_recovery_key_into("~/other");
    terminal.ends_with(0);
    assert_that_they_stay(&taken, &folder);
    assert_eq!(files_of_keys_in(&folder).len(), taken.len());
}

#[test]
fn a_key_counts_as_saved_when_the_configuration_cannot_be_written() {
    let (world, _made) = vault_with_mail();
    let configuration = world.folders().of_the_configuration;
    fs::create_dir_all(&configuration).unwrap();
    fs::set_permissions(&configuration, Permissions::from_mode(0o500)).unwrap();
    let (mut terminal, key) = asks_for_a_folder(&world);

    terminal.save_the_recovery_key_into("~/keys");
    terminal.ends_with(0);

    let file = the_file_of_a_key_in(&world.home().join("keys"));
    assert_eq!(
        terminal.screen_after("저장할까요? (y/N) y\r\n"),
        format!(
            "저장했습니다: {}\r\n{SAYS_THAT_THE_NOTICE_IS_THERE}\r\n복구 키를 새로 발급했습니다.\r\n",
            file.display()
        )
    );
    assert!(!world.configuration_file().exists());
    assert!(world.opens_with_the_recovery_key(&key));
}

fn notice_after_a_key_is_saved_beside(readme: Option<&str>, sentence: &str) -> String {
    let (world, _made) = vault_with_mail();
    let folder = world.home().join("keys");
    fs::create_dir(&folder).unwrap();
    if let Some(text) = readme {
        fs::write(folder.join("README.md"), text).unwrap();
    }
    let (mut terminal, _key) = asks_for_a_folder(&world);
    terminal.save_the_recovery_key_into("~/keys");
    terminal.expect(sentence);
    terminal.ends_with(0);
    fs::read_to_string(folder.join("README.md")).unwrap()
}

#[test]
fn an_empty_folder_gets_the_notice_of_the_extension() {
    assert_eq!(
        notice_after_a_key_is_saved_beside(None, SAYS_THAT_THE_NOTICE_IS_THERE),
        NOTICE
    );
}

#[test]
fn a_notice_with_other_words_stays() {
    let notice = "<!-- vault-recovery-folder -->\n# other words\n";
    assert_eq!(
        notice_after_a_key_is_saved_beside(Some(notice), SAYS_THAT_THE_NOTICE_IS_THERE),
        notice
    );
}

#[test]
fn a_readme_of_the_person_stays_and_no_notice_is_written() {
    assert_eq!(
        notice_after_a_key_is_saved_beside(Some("# mine"), SAYS_THAT_NO_NOTICE_WAS_WRITTEN),
        "# mine"
    );
}

#[test]
fn the_extension_opens_the_vault_with_the_line_of_the_key_in_its_file() {
    let (world, _made) = vault_with_mail();
    let (mut terminal, _key) = asks_for_a_folder(&world);
    terminal.save_the_recovery_key_into("~/keys");
    terminal.ends_with(0);
    let text = fs::read_to_string(the_file_of_a_key_in(&world.home().join("keys"))).unwrap();
    let line = text.lines().nth(4).unwrap();

    let opened = Command::new("node")
        .arg(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../extension/test/xlang.ts"
        ))
        .arg("open-rk")
        .arg(world.vault_file())
        .arg(line)
        .output()
        .unwrap();

    assert!(
        opened.status.success(),
        "{}",
        String::from_utf8_lossy(&opened.stderr)
    );
    assert!(String::from_utf8(opened.stdout).unwrap().contains("Mail"));
}
