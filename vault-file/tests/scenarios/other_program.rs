#![cfg(test)]

use crate::support::entries_from;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::env;
use std::io::{self, BufRead, BufReader, Write};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use vault_file::changing::with_entries;
use vault_file::lock;
use vault_file::opening::entries_of;
use vault_file::stored::{vault_in, write_the_vault};
use vault_file::unlocking::VaultKey;
use vault_file::write::write_whole;

const WORK: &str = "VAULT_FILE_WORK_OF_THE_OTHER_PROGRAM";
const FILE: &str = "VAULT_FILE_FILE_OF_THE_OTHER_PROGRAM";
const VALUE: &str = "VAULT_FILE_VALUE_OF_THE_OTHER_PROGRAM";
const LINE_OF_A_HELD_LOCK: &str = "the lock is held";
pub const WRITES: usize = 200;
const BYTES_OF_A_WRITE: usize = 100_000;

pub struct Work {
    name: &'static str,
    value: String,
}

impl Work {
    pub fn add_an_entry(key: &VaultKey, id: &str) -> Self {
        Self {
            name: "add an entry",
            value: format!("{} {id}", STANDARD.encode(key.bytes())),
        }
    }

    pub fn hold_the_lock() -> Self {
        Self {
            name: "hold the lock",
            value: String::new(),
        }
    }

    pub fn write_again_and_again() -> Self {
        Self {
            name: "write again and again",
            value: String::new(),
        }
    }

    pub fn start_on(&self, file: &Path) -> Child {
        Command::new(env::current_exe().unwrap())
            .args([
                "other_program::the_work_of_the_other_program",
                "--exact",
                "--ignored",
                "--nocapture",
            ])
            .env(WORK, self.name)
            .env(FILE, file)
            .env(VALUE, &self.value)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap()
    }
}

pub fn text_of_a_write(number: usize) -> String {
    format!("{:03}", number % 1000).repeat(BYTES_OF_A_WRITE)
}

pub fn wait_for_a_line(program: &mut Child, line: &str) {
    let output = program.stdout.as_mut().unwrap();
    let was_said = BufReader::new(output)
        .lines()
        .any(|said| said.unwrap().ends_with(line));
    assert!(was_said, "the other program ended before it said: {line}");
}

pub fn wait_for_the_lock(program: &mut Child) {
    wait_for_a_line(program, LINE_OF_A_HELD_LOCK);
}

fn add_an_entry(file: &Path, value: &str) {
    let (key, id) = value.split_once(' ').unwrap();
    let key = VaultKey::from_bytes(&STANDARD.decode(key).unwrap()).unwrap();
    lock::holding(file, || {
        let vault = vault_in(file).unwrap().unwrap();
        let mut entries = entries_of(&vault, &key).unwrap();
        entries.extend(entries_from(&format!(r#"[{{"id":"{id}"}}]"#)));
        write_the_vault(file, &with_entries(vault, &key, &entries).unwrap()).unwrap();
    })
    .unwrap();
}

fn hold_the_lock_until_a_line_comes(file: &Path) {
    lock::holding(file, || {
        println!("{LINE_OF_A_HELD_LOCK}");
        io::stdout().flush().unwrap();
        io::stdin().read_line(&mut String::new()).unwrap();
    })
    .unwrap();
}

#[test]
#[ignore = "other tests start it as a program of its own"]
fn the_work_of_the_other_program() {
    let file = env::var_os(FILE).unwrap();
    let file = Path::new(&file);
    match env::var(WORK).unwrap().as_str() {
        "add an entry" => add_an_entry(file, &env::var(VALUE).unwrap()),
        "hold the lock" => hold_the_lock_until_a_line_comes(file),
        "write again and again" => (0..WRITES)
            .for_each(|number| write_whole(file, text_of_a_write(number).as_bytes()).unwrap()),
        other => panic!("no work of this name: {other}"),
    }
}
