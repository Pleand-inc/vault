#![cfg(test)]

use crate::support::{
    copy_the_program_to, said_by, said_with, vault_with, wait_for, Said, World, PASSWORD, PROGRAM,
};
use crate::written_program::write_a_program;
use std::env;
use std::ffi::OsStr;
use std::fs;
use std::io::{pipe, PipeReader, Read, Write};
use std::os::unix::fs::symlink;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{ChildStdout, Command, Stdio};
use vault_key::client;
use vault_key::enclave::HelperProgram;
use vault_key::enroll::enroll;
use vault_key::places::{places, Places};

pub const NAME_OF_THE_HELPER: &str = "vault-key-presence";
pub const RUN_OF_PRODUCTION: [&str; 6] = [
    "run",
    "records",
    "--environment",
    "production",
    "ADDRESS",
    "TOKEN",
];
const STARTS_WITHOUT_A_TERMINAL: &str = "use POSIX; POSIX::setsid() > 0 or die; exec @ARGV or die";
const KEY_OF_PRODUCTION: &str = r#"[{"id":"33333333-3333-4333-8333-333333333333","title":"records","url":"https://localhost:1/","username":"","password":"the value of production","notes":"","createdAt":"2026-09-22T00:00:00.000Z","updatedAt":"2026-09-22T00:00:00.000Z","kind":"key","scheme":"bearer","environment":"production"}]"#;
const NOTES_ITS_ACT_AND_WHO_ASKED: &str = r#"printf '%s\n' "$1" >> "${0%/*}/acts"
ps -ww -o args= -p "$PPID" >> "${0%/*}/askers""#;

pub fn presence_of_the_tests() -> PathBuf {
    let helper = Path::new(PROGRAM).with_file_name("examples/presence_of_the_tests");
    assert!(
        helper.is_file(),
        "{} is not built: cargo build --package vault-key --example presence_of_the_tests",
        helper.display()
    );
    helper
}

pub fn pipe_that_holds(text: &str) -> PipeReader {
    let (reader, mut writer) = pipe().unwrap();
    writer.write_all(text.as_bytes()).unwrap();
    reader
}

pub fn put_a_script_in_the_place_of(vault: &Path, script: &str) {
    let next = vault.with_file_name("next");
    write_a_program(&next, script);
    fs::rename(vault, vault.with_file_name("vault-of-before")).unwrap();
    fs::rename(next, vault).unwrap();
}

fn lines_of(file: &Path) -> Vec<String> {
    fs::read_to_string(file)
        .unwrap_or_default()
        .lines()
        .map(str::to_owned)
        .collect()
}

fn show_until(prompt: &str, (output, shown): (&mut ChildStdout, &mut Vec<u8>)) {
    let mut next = [0];
    loop {
        assert_ne!(
            output.read(&mut next).unwrap(),
            0,
            "{prompt:?} was not shown:\n{}",
            String::from_utf8_lossy(shown)
        );
        shown.extend(next);
        if shown.ends_with(prompt.as_bytes()) {
            return;
        }
    }
}

pub struct ComputerWithKeys {
    pub world: World,
    pub programs: PathBuf,
}

impl Drop for ComputerWithKeys {
    fn drop(&mut self) {
        let socket = self.places().socket;
        let is_there = || UnixStream::connect(&socket).is_ok();
        wait_for(
            || (!is_there() || (client::lock(&socket).is_ok() && !is_there())).then_some(()),
            || String::from("the process that holds the keys did not end"),
        );
    }
}

impl ComputerWithKeys {
    pub fn without_the_helper() -> Self {
        let world = World::under(&Path::new("/tmp").canonicalize().unwrap());
        let programs = world.folder.join("programs");
        fs::create_dir(&programs).unwrap();
        copy_the_program_to(&programs.join("vault"));
        Self { world, programs }
    }

    pub fn new() -> Self {
        let computer = Self::without_the_helper();
        write_a_program(
            &computer.helper(),
            &format!(
                "{NOTES_ITS_ACT_AND_WHO_ASKED}\nexec '{}' \"$@\"",
                presence_of_the_tests().display()
            ),
        );
        computer
    }

    pub fn with_a_key_of_the_vault() -> Self {
        let computer = Self::new();
        computer.world.write(&vault_with(KEY_OF_PRODUCTION).vault);
        let helper = HelperProgram {
            program: presence_of_the_tests(),
            words: Vec::new(),
        };
        fs::create_dir_all(computer.places().added_keys_file.parent().unwrap()).unwrap();
        enroll(&computer.places(), &helper, &|_prompt| {
            Ok(PASSWORD.to_owned())
        })
        .unwrap();
        computer
    }

    pub fn with_open_keys() -> Self {
        let computer = Self::with_a_key_of_the_vault();
        let opening = computer.said(&[&RUN_OF_PRODUCTION[..], &["--", "true"]].concat());
        assert_eq!(opening.status, 0, "{}", opening.error);
        computer
    }

    pub fn places(&self) -> Places {
        places(&self.world.home(), self.world.vault_file().to_str()).unwrap()
    }

    pub fn vault(&self) -> PathBuf {
        self.programs.join("vault")
    }

    pub fn helper(&self) -> PathBuf {
        self.programs.join(NAME_OF_THE_HELPER)
    }

    pub fn started(&self, program: &Path) -> Command {
        let mut command = Command::new(program);
        self.world.surround(&mut command);
        command.stdin(Stdio::null());
        command
    }

    pub fn command<Word: AsRef<OsStr>>(&self, words: &[Word]) -> Command {
        let mut command = self.started(&self.vault());
        command.arg("key").args(words);
        command
    }

    pub fn said(&self, words: &[&str]) -> Said {
        said_by(&mut self.command(words))
    }

    pub fn add_a_value(&self, name: &str) {
        let said = said_with(
            pipe_that_holds("the value"),
            &mut self.command(&["add", name, "--scheme", "variable"]),
        );
        assert_eq!(said.status, 0, "{}", said.error);
    }

    pub fn acts_of_the_helper(&self) -> Vec<String> {
        lines_of(&self.programs.join("acts"))
    }

    pub fn askers_of_the_helper(&self) -> Vec<String> {
        lines_of(&self.programs.join("askers"))
    }

    pub fn has_a_process_that_holds_the_keys(&self) -> bool {
        UnixStream::connect(self.places().socket).is_ok()
    }

    pub fn has_started_another_program(&self) -> bool {
        self.world.folder.join("another-program").exists()
    }

    fn put_another_program(&self, file: &Path) {
        let mark = self.world.folder.join("another-program");
        write_a_program(file, &format!("echo \"$0\" >> '{}'", mark.display()));
    }

    pub fn put_links_beside_other_programs(&self) {
        let [first, second] = ["first", "second"].map(|name| self.world.folder.join(name));
        for folder in [&first, &second] {
            fs::create_dir(folder).unwrap();
            for name in ["vault-key", "vault-key-code", NAME_OF_THE_HELPER] {
                self.put_another_program(&folder.join(name));
            }
        }
        for name in ["vault-key", "vault-key-code"] {
            self.put_another_program(&self.programs.join(name));
        }
        symlink(self.vault(), second.join("vault")).unwrap();
        symlink(second.join("vault"), first.join("vault")).unwrap();
    }

    pub fn link(&self) -> PathBuf {
        self.world.folder.join("first/vault")
    }

    pub fn put_a_link_beside_another_vault(&self) -> PathBuf {
        let folder = self.world.folder.join("folder-of-another-vault");
        fs::create_dir(&folder).unwrap();
        for name in ["vault", "vault-key"] {
            self.put_another_program(&folder.join(name));
        }
        let link = folder.join("link");
        symlink(self.vault(), &link).unwrap();
        link
    }

    pub fn command_by_its_name(&self, words: &[&str]) -> Command {
        let of_the_test = env::var_os("PATH").unwrap();
        let folder = self.link().with_file_name("");
        let search_path =
            env::join_paths([folder].into_iter().chain(env::split_paths(&of_the_test))).unwrap();
        let mut command = self.started(Path::new("/bin/sh"));
        command
            .args(["-c", r#"exec vault "$@""#, "sh", "key"])
            .args(words)
            .env("PATH", search_path);
        command
    }

    pub fn without_a_terminal(&self, words: &[&str]) -> Command {
        let mut command = self.started(Path::new("perl"));
        command
            .args(["-e", STARTS_WITHOUT_A_TERMINAL])
            .arg(self.vault())
            .args(words);
        command
    }

    fn terminal(&self, script: &str) -> Command {
        let shell = self.world.folder.join("shell");
        write_a_program(&shell, script);
        let mut terminal = self.started(Path::new("script"));
        terminal.args(["-q", "/dev/null"]).env("SHELL", shell);
        terminal
    }

    pub fn shown_in_a_terminal(&self, script: &str) -> String {
        said_by(&mut self.terminal(script)).output
    }

    pub fn shown_to_a_person_who_answers(
        &self,
        script: &str,
        answers_to_prompts: &[(&str, &str)],
    ) -> String {
        let mut terminal = self
            .terminal(script)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut keys = terminal.stdin.take().unwrap();
        let mut output = terminal.stdout.take().unwrap();
        let mut shown = Vec::new();
        for (prompt, answer) in answers_to_prompts {
            show_until(prompt, (&mut output, &mut shown));
            write!(keys, "{answer}\r").unwrap();
        }
        output.read_to_end(&mut shown).unwrap();
        terminal.wait().unwrap();
        String::from_utf8(shown).unwrap()
    }
}
