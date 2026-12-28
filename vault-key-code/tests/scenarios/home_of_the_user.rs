#![cfg(test)]

use crate::folder_of_a_test;
use crate::support::{
    base64_of, write_entries_sealed_with, FIXTURE_OF_THE_VAULT, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use crate::written_program::write_a_program;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader};
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdout, Command, Output, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::client::{self, GrantedRun, Order, State, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::login_of_a_device::HandedLogin;
use vault_key::news::News;
use vault_key::parts::Parts;
use vault_key::places::{places, Places};
use vault_key::protocol::Names;
use vault_key::sender::Sender;

pub const BUILT_PROGRAM: &str = env!("CARGO_BIN_EXE_vault-key-code");
pub const LINE_OF_OPEN_KEYS: &str = "키를 열었습니다.\n";
pub const VALUE_OF_THE_KEY: &str = "the-value-of-first-5ecret";
const TIME_TO_ACT: Duration = Duration::from_secs(60);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);

pub fn copy_the_built_program_to(copy: &Path) {
    let copied = Command::new("cp")
        .args([Path::new(BUILT_PROGRAM), copy])
        .status()
        .unwrap();
    assert!(copied.success());
}

pub fn line_of(vault_key: &[u8]) -> String {
    format!("{}\n", base64_of(vault_key))
}

pub fn output_while_it_has_time(command: &mut Command) -> Output {
    let mut child = command
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let deadline = Instant::now() + TIME_TO_ACT;
    while child.try_wait().unwrap().is_none() && Instant::now() < deadline {
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
    let ended = child.try_wait().unwrap().is_some();
    if !ended {
        child.kill().unwrap();
    }
    let output = child.wait_with_output().unwrap();
    assert!(ended, "the program did not end");
    output
}

pub fn read_while_it_has_time(
    mut output: ChildStdout,
    read: impl FnOnce(&mut ChildStdout) -> io::Result<String> + Send + 'static,
) -> String {
    let (sender, text) = mpsc::channel();
    thread::spawn(move || sender.send(read(&mut output)));
    text.recv_timeout(TIME_TO_ACT).unwrap().unwrap()
}

fn first_line_in(output: &mut ChildStdout) -> io::Result<String> {
    let mut line = String::new();
    BufReader::new(output).read_line(&mut line)?;
    Ok(line)
}

pub struct Holding {
    pub child: Child,
}

impl Drop for Holding {
    fn drop(&mut self) {
        if self.child.try_wait().unwrap().is_none() {
            self.child.kill().unwrap();
            self.child.wait().unwrap();
        }
    }
}

struct NoOtherProcess;

impl Surroundings for NoOtherProcess {
    fn start_the_agent(&self) -> io::Result<()> {
        Err(io::Error::other("no process is to be started"))
    }

    fn tell(&self, news: &News) {
        panic!("a run told: {news}");
    }

    fn wait(&self, _pause: Duration, _goes_on: &dyn Fn() -> bool) {}

    fn is_told_to_end(&self) -> bool {
        false
    }
}

fn nothing_ends_it() -> bool {
    true
}

fn order_of(name: &str) -> Order {
    Order {
        names: Names {
            name: name.to_owned(),
            then: Vec::new(),
            environment: None,
        },
        variable_of_the_address: String::from("ADDRESS"),
        variable_of_the_token: String::from("TOKEN"),
        command: vec![String::from("true")],
        added_keys: Vec::new(),
    }
}

pub fn parts_without_a_helper(
    places: Places,
    clock: impl Fn() -> SystemTime + Sync + 'static,
) -> Parts {
    Parts {
        enclave: Box::new(HelperProgram {
            program: places.vault_file.with_file_name("no-helper"),
            words: Vec::new(),
        }),
        places,
        sender: Sender::with_roots(Vec::new()).unwrap(),
        clock: Box::new(clock),
    }
}

pub struct Home {
    pub folder: PathBuf,
    pub vault_file: PathBuf,
}

impl Drop for Home {
    fn drop(&mut self) {
        let socket = self.places().socket;
        let deadline = Instant::now() + TIME_TO_ACT;
        while UnixStream::connect(&socket).is_ok() && Instant::now() < deadline {
            if client::lock(&socket).is_err() {
                thread::sleep(PAUSE_BETWEEN_LOOKS);
            }
        }
        folder_of_a_test::remove(&self.folder);
    }
}

impl Home {
    pub fn with_a_vault() -> Self {
        let folder =
            folder_of_a_test::new_folder_in(&Path::new("/tmp").canonicalize().unwrap(), "vkc-");
        fs::create_dir_all(folder.join("Library/Application Support/vault")).unwrap();
        let home = Self {
            vault_file: folder.join("the-vault.json"),
            folder,
        };
        home.write_a_vault_with_the_key(&home.vault_file, &VAULT_KEY_OF_A_WRITTEN_ENROLLMENT);
        home
    }

    fn write_a_vault_with_the_key(&self, file: &Path, vault_key: &[u8; 32]) {
        assert!(file.starts_with(&self.folder));
        fs::copy(FIXTURE_OF_THE_VAULT, file).unwrap();
        write_entries_sealed_with(
            vault_key,
            file.to_str().unwrap(),
            &format!(
                r#"[{{"id":"1","title":"first","url":"https://localhost:1/","username":"","password":"{VALUE_OF_THE_KEY}","kind":"key","scheme":"bearer"}}]"#
            ),
        );
    }

    pub fn write_another_vault_where_the_user_keeps_theirs(&self) {
        let of_the_user = places(&self.folder, None).unwrap().vault_file;
        self.write_a_vault_with_the_key(&of_the_user, &[7; 32]);
    }

    pub fn write_the_settings(&self, settings: &str) {
        fs::write(self.places().settings_file, settings).unwrap();
    }

    pub fn places(&self) -> Places {
        places(&self.folder, self.vault_file.to_str()).unwrap()
    }

    pub fn copy_beside_a_helper_that_marks_a_presence(&self) -> PathBuf {
        let program = self.folder.join("vault-key-code");
        copy_the_built_program_to(&program);
        write_a_program(
            &self.folder.join("vault-key-presence"),
            &format!(
                "/bin/cat > /dev/null\ntouch '{}'\nexit 3",
                self.mark_of_a_presence().display()
            ),
        );
        program
    }

    fn mark_of_a_presence(&self) -> PathBuf {
        self.folder.join("presence-asked")
    }

    pub fn presence_was_asked(&self) -> bool {
        self.mark_of_a_presence().exists()
    }

    pub fn command_at(&self, program: &Path, words: &[&str]) -> Command {
        let mut command = Command::new(program);
        command
            .args(words)
            .env("HOME", &self.folder)
            .env("VAULT_FILE", &self.vault_file)
            .stdin(Stdio::null());
        command
    }

    pub fn command(&self, words: &[&str]) -> Command {
        self.command_at(Path::new(BUILT_PROGRAM), words)
    }

    pub fn input_of(&self, text: &str) -> File {
        let input = self.folder.join("input");
        fs::write(&input, text).unwrap();
        File::open(input).unwrap()
    }

    pub fn output_of_a_hold_given(&self, line: &str) -> Output {
        output_while_it_has_time(self.command(&["part", "hold"]).stdin(self.input_of(line)))
    }

    pub fn holding_at(&self, program: &Path) -> (Holding, String) {
        let errors = File::create(self.folder.join("errors-of-the-hold")).unwrap();
        let mut child = self
            .command_at(program, &["part", "hold"])
            .stdin(self.input_of(&line_of(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT)))
            .stdout(Stdio::piped())
            .stderr(errors)
            .spawn()
            .unwrap();
        let output = child.stdout.take().unwrap();
        let holding = Holding { child };
        let line = read_while_it_has_time(output, first_line_in);
        (holding, line)
    }

    pub fn holding(&self) -> (Holding, String) {
        self.holding_at(Path::new(BUILT_PROGRAM))
    }

    pub fn errors_of_the_hold(&self) -> String {
        fs::read_to_string(self.folder.join("errors-of-the-hold")).unwrap()
    }

    pub fn has_a_process_that_holds_the_keys(&self) -> bool {
        UnixStream::connect(self.places().socket).is_ok()
    }

    pub fn keys_are_open(&self) -> bool {
        matches!(
            client::state(&self.places().socket).unwrap(),
            State::Open {
                window: Some(_),
                ..
            }
        )
    }

    pub fn hand_over_the_login(&self, handed: HandedLogin) {
        client::hand_over_a_login(
            &self.places().socket,
            handed,
            (&NoOtherProcess, &nothing_ends_it),
        )
        .unwrap();
    }

    pub fn holds_a_login_of(&self, page: &str) -> bool {
        client::held_login(&self.places().socket, page, &nothing_ends_it)
            .unwrap()
            .is_some()
    }

    pub fn granted_run(&self) -> Result<GrantedRun, client::Failure> {
        client::run_at_the_mac(&self.places().socket, &order_of("first"), &NoOtherProcess)
    }

    pub fn status_of_a_run(&self) -> Result<u8, client::Failure> {
        client::status_of_the_command(&order_of("first"), self.granted_run()?, &NoOtherProcess)
    }
}
