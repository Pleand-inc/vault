#![cfg(test)]

use crate::home::Home;
use crate::written_program::write_a_program;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};
use vault_key::escapes::hex_of;
use vault_key::sealed::random_bytes;

pub fn command_of_the_program_at(program: &Path, home: &Home, words: &[&str]) -> Command {
    let mut command = Command::new(program);
    command
        .args(words)
        .env("HOME", &home.folder)
        .env("VAULT_FILE", home.world.places().vault_file)
        .stdin(Stdio::null());
    command
}

pub fn command_of_vault_key(home: &Home, act: &[&str]) -> Command {
    command_of_the_program_at(&home.vault(), home, &[&["key"], act].concat())
}

pub fn vault_key(home: &Home, act: &[&str]) -> Output {
    command_of_vault_key(home, act).output().unwrap()
}

pub fn command_of_a_run_that_touches(file: &Path, home: &Home) -> Command {
    let run = ["run", "measuring-1", "ADDRESS", "TOKEN", "--", "touch"];
    let mut command = command_of_vault_key(home, &run);
    command.arg(file);
    command
}

pub fn command_of_the_part(home: &Home, words: &[&str]) -> Command {
    command_of_the_program_at(&home.vault(), home, &[&["part"], words].concat())
}

pub fn output_of_the_part(home: &Home, words: &[&str]) -> Output {
    command_of_the_part(home, words).output().unwrap()
}

pub fn script_at_a_terminal(home: &Home, script: &str) -> Command {
    let shell = home.folder.join("shell-of-the-terminal");
    write_a_program(&shell, script);
    let mut terminal = command_of_the_program_at(Path::new("script"), home, &["-q", "/dev/null"]);
    terminal.env("SHELL", shell).stdout(Stdio::piped());
    terminal
}

pub fn vault_after(home: &Home, words_of_the_shell: &str) -> PathBuf {
    let script = home.folder.join(format!(
        "vault-in-a-shell-{}",
        hex_of(&random_bytes::<6>().unwrap())
    ));
    write_a_program(
        &script,
        &format!(
            "{words_of_the_shell} || exit 125\nexec '{}' \"$@\"",
            home.vault().display()
        ),
    );
    script
}

pub fn input_of(home: &Home, text: &str) -> File {
    let input = home
        .folder
        .join(format!("input-{}", hex_of(&random_bytes::<6>().unwrap())));
    fs::write(&input, text).unwrap();
    File::open(input).unwrap()
}

pub fn text_of(output: &[u8]) -> String {
    String::from_utf8_lossy(output).into_owned()
}

pub fn error_of(output: &Output) -> String {
    text_of(&output.stderr)
}

pub struct Started {
    pub child: Child,
}

impl Drop for Started {
    fn drop(&mut self) {
        if self.child.try_wait().unwrap().is_none() {
            self.child.kill().unwrap();
            self.child.wait().unwrap();
        }
    }
}
