#![cfg(test)]

use crate::connected_mac::presence_of_the_tests;
use crate::folder_of_a_test;
use crate::vault_on_disk::{add_a_passkey_to, take_the_master_password_out_of};
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey};
use rustls::pki_types::{CertificateDer, PrivatePkcs8KeyDer};
use rustls::{ServerConfig, ServerConnection, StreamOwned};
use sha2::Sha256;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{Shutdown, TcpListener, TcpStream};
use std::ops::{Range, RangeInclusive};
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime};
use time::OffsetDateTime;
use vault_key::agent;
use vault_key::asking::{self, AskerOfARun};
use vault_key::asking_a_device::Asker;
use vault_key::client::{self, Failure, Look, Order, Surroundings};
use vault_key::enclave::{self, Agreement, Enclave, EnclaveKey, HelperProgram};
use vault_key::enroll;
use vault_key::escapes::hex_of;
use vault_key::hold;
use vault_key::http::{
    length_in, read_head, read_head_of_an_answer, values_of, write_head, BodyInChunks,
};
use vault_key::news::News;
use vault_key::open_files;
use vault_key::parts::Parts;
use vault_key::places::{presence_file_of, Places};
use vault_key::presence;
use vault_key::protocol::{Act, Answer, Ask, Names, Why};
use vault_key::record::{EndLine, FirstLine};
use vault_key::sealed::{random_bytes, seal};
use vault_key::sender::Sender;
use vault_key::vault_file::VaultKey;
use zeroize::Zeroizing;

pub const PASSWORD: &str = "correct horse battery";
pub const RECOVERY_KEY: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
const BYTES_OF_THE_RECOVERY_KEY: [u8; 20] = [
    0x00, 0x44, 0x32, 0x14, 0xc7, 0x42, 0x54, 0xb6, 0x35, 0xcf, 0x84, 0x65, 0x3a, 0x56, 0xd7, 0xc6,
    0x75, 0xbe, 0x77, 0xdf,
];
pub const SECONDS_AT_THE_START: u64 = 1_800_000_000;
pub const LINE_OF_OPEN_KEYS: &str = "키를 열었습니다.\n";
pub const LINE_OF_THE_COMMANDS_OF_KEYS: &str =
    "키를 쓰는 명령은 vault key 로 칩니다. vault key --help 로 볼 수 있습니다.";
const ITERATIONS: u32 = 100_000;
const MOST_TIME_OF_A_PAUSE: Duration = Duration::from_millis(50);
const MOST_TIME_A_PROMPT_IS_HELD: Duration = Duration::from_secs(30);
const TIME_TO_SEE_IT: Duration = Duration::from_secs(10);
const MOST_TIME_UNTIL_A_COPIED_PROGRAM_ACTS: Duration = Duration::from_secs(60);
const PORTS_BELOW_THE_ONES_OF_CONNECTIONS: Range<u16> = 20_000..32_768;

pub struct World {
    pub folder: PathBuf,
    pub id: String,
    pub vault_key: [u8; 32],
}

pub struct SoftwareEnclave {
    pub folder: PathBuf,
}

impl Enclave for SoftwareEnclave {
    fn new_key(&self) -> Result<EnclaveKey, enclave::Failure> {
        let scalar = random_bytes::<32>().unwrap();
        let secret = SecretKey::from_slice(&scalar).unwrap();
        Ok(EnclaveKey {
            handle: scalar.to_vec(),
            public_key: secret.public_key().to_sec1_bytes().to_vec(),
        })
    }

    fn shared_secret(&self, agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, enclave::Failure> {
        let mut prompts = OpenOptions::new()
            .create(true)
            .append(true)
            .open(self.folder.join("prompts"))
            .unwrap();
        writeln!(prompts, "{}", agreement.reason).unwrap();
        let held = self.folder.join("held-prompts");
        let deadline = Instant::now() + MOST_TIME_A_PROMPT_IS_HELD;
        while held.exists() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(10));
        }
        let seconds_of_the_person: u64 =
            fs::read_to_string(self.folder.join("seconds-of-a-prompt"))
                .ok()
                .and_then(|text| text.parse().ok())
                .unwrap_or(0);
        thread::sleep(Duration::from_secs(seconds_of_the_person));
        let is_refused_for_its_reason = fs::read_to_string(self.folder.join("refused-reasons"))
            .is_ok_and(|word| agreement.reason.contains(&word));
        if self.folder.join("refuse").exists() || is_refused_for_its_reason {
            return Err(enclave::Failure::Refused);
        }
        if self.folder.join("end-without-the-person").exists() {
            return Err(enclave::Failure::HelperFailed(String::from(
                "the prompt ended without the person",
            )));
        }
        let secret = SecretKey::from_slice(&agreement.handle).unwrap();
        let peer = PublicKey::from_sec1_bytes(&agreement.public_key_of_the_peer).unwrap();
        enclave::secret_from_what_two_keys_agree_on(
            secret.diffie_hellman(&peer).raw_secret_bytes().as_slice(),
        )
    }
}

pub fn value_of(name: &str) -> String {
    format!("{}5ecret5ecret", hex_of(name.as_bytes()))
}

pub fn key_entry_with_the_value(
    name: &str,
    address: &str,
    scheme_and_value: (&str, &str),
) -> String {
    let (scheme, value) = scheme_and_value;
    format!(
        r#"{{"id":"{name}","title":"{name}","url":"{address}","username":"access-key-id-of-{name}","password":"{value}","kind":"key","scheme":"{scheme}"}}"#
    )
}

pub fn key_entry(name: &str, address: &str, scheme: &str) -> String {
    key_entry_with_the_value(name, address, (scheme, &value_of(name)))
}

pub fn with_fields(entry: &str, fields: &str) -> String {
    format!("{},{fields}}}", entry.strip_suffix('}').unwrap())
}

pub fn asked(entry: &str) -> String {
    with_fields(entry, r#""level":"asked""#)
}

pub fn maker(entry: &str) -> String {
    with_fields(entry, r#""level":"maker""#)
}

pub fn value_in(environment: &str, name: &str) -> String {
    value_of(&format!("{name} of {environment}"))
}

pub fn key_entry_in(environment: &str, name: &str, address: &str) -> String {
    with_fields(
        &key_entry_with_the_value(name, address, ("bearer", &value_in(environment, name))),
        &format!(r#""environment":"{environment}""#),
    )
}

pub fn names_of(names: &[&str]) -> Names {
    let (name, then) = names.split_first().unwrap();
    Names {
        name: (*name).to_owned(),
        then: then.iter().map(|later| (*later).to_owned()).collect(),
        environment: None,
    }
}

pub fn names_in(environment: &str, names: &[&str]) -> Names {
    Names {
        environment: Some(environment.to_owned()),
        ..names_of(names)
    }
}

pub fn order_of(names: Names, script: &str) -> Order {
    Order {
        names,
        variable_of_the_address: String::from("ADDRESS"),
        variable_of_the_token: String::from("TOKEN"),
        command: vec![String::from("sh"), String::from("-c"), script.to_owned()],
        added_keys: Vec::new(),
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum ToldOfARun {
    KeysClosedByTheUpdate,
    EndNotRecorded(String),
    OfAnotherDevice(String),
}

impl ToldOfARun {
    pub fn text(&self) -> String {
        match self {
            Self::KeysClosedByTheUpdate => News::KeysClosedByTheUpdate.to_string(),
            Self::EndNotRecorded(text) | Self::OfAnotherDevice(text) => text.clone(),
        }
    }
}

pub struct SurroundingsOfARun<Start> {
    pub start: Start,
    pub told: mpsc::Sender<ToldOfARun>,
}

impl<Start: Fn() -> io::Result<()> + Sync> Surroundings for SurroundingsOfARun<Start> {
    fn start_the_agent(&self) -> io::Result<()> {
        (self.start)()
    }

    fn tell(&self, news: &News) {
        let told = match news {
            News::KeysClosedByTheUpdate => ToldOfARun::KeysClosedByTheUpdate,
            News::EndNotRecorded { message } => ToldOfARun::EndNotRecorded(message.clone()),
            News::WaitsForAnotherRun
            | News::WaitsForAnApproval { .. }
            | News::LoginWaitsForItsTurn
            | News::LoginWaitsForAnApproval
            | News::ServerNotReached
            | News::ConnectionEnded
            | News::RunNotRecorded { .. } => ToldOfARun::OfAnotherDevice(news.to_string()),
            News::Stands { .. }
            | News::KeysClosed { .. }
            | News::AskingAgain { .. }
            | News::NotPassed { .. } => panic!("a run told of a standing address"),
        };
        self.told.send(told).unwrap();
    }

    fn wait(&self, pause: Duration, _goes_on: &dyn Fn() -> bool) {
        thread::sleep(pause.min(MOST_TIME_OF_A_PAUSE));
    }

    fn is_told_to_end(&self) -> bool {
        false
    }
}

pub fn parts_of_8_characters(secret: &str) -> Vec<String> {
    let characters: Vec<char> = secret.chars().collect();
    characters
        .windows(8)
        .map(|part| part.iter().collect())
        .collect()
}

pub fn entries_of(entries: &[String]) -> String {
    format!("[{}]", entries.join(","))
}

fn until_no_process_holds_the_keys_at(socket: &Path) {
    let deadline = Instant::now() + TIME_TO_SEE_IT;
    while UnixStream::connect(socket).is_ok() && Instant::now() < deadline {
        if client::lock(socket).is_err() {
            thread::sleep(Duration::from_millis(10));
        }
    }
}

impl Drop for World {
    fn drop(&mut self) {
        if self.folder.join("held-prompts").exists() {
            self.let_the_held_prompts_end();
        }
        until_no_process_holds_the_keys_at(&self.places().socket);
        folder_of_a_test::remove(&self.folder);
    }
}

impl World {
    pub fn new() -> Self {
        open_files::raise_the_limit();
        Self {
            folder: folder_of_a_test::new_folder_in(&std::env::temp_dir(), "vk-"),
            id: STANDARD.encode(random_bytes::<16>().unwrap()),
            vault_key: random_bytes::<32>().unwrap(),
        }
    }

    pub fn with_keys(entries: &[String]) -> Self {
        let world = Self::new();
        world.write_vault(&entries_of(entries));
        world.enroll();
        world
    }

    pub fn places(&self) -> Places {
        places_in(&self.folder)
    }

    fn aad(&self, purpose: &str) -> String {
        format!("chrome-vault/v1/{}/{purpose}", self.id)
    }

    fn recovery_slot_of(&self, vault_key: &[u8; 32]) -> String {
        let salt = random_bytes::<16>().unwrap();
        let mut wrapping_key = [0_u8; 32];
        Hkdf::<Sha256>::new(Some(&salt), &BYTES_OF_THE_RECOVERY_KEY)
            .expand(b"chrome-vault/recovery-kek/v1", &mut wrapping_key)
            .unwrap();
        let wrapped = seal(&wrapping_key, vault_key, &self.aad("dek/recovery")).unwrap();
        format!(
            r#"{{"kdf":"HKDF-SHA256","salt":"{}","wrapped":{}}}"#,
            STANDARD.encode(salt),
            serde_json::to_string(&wrapped).unwrap(),
        )
    }

    pub fn add_a_passkey(&self) {
        add_a_passkey_to(&self.places().vault_file);
    }

    pub fn take_the_master_password_out(&self) {
        take_the_master_password_out_of(&self.places().vault_file);
    }

    pub fn write_vault_with(&self, vault_key: &[u8; 32], entries: &str) {
        let salt = random_bytes::<16>().unwrap();
        let wrapping_key =
            pbkdf2::pbkdf2_hmac_array::<Sha256, 32>(PASSWORD.as_bytes(), &salt, ITERATIONS);
        let wrapped = seal(&wrapping_key, vault_key, &self.aad("dek/password")).unwrap();
        let data = seal(vault_key, entries.as_bytes(), &self.aad("data")).unwrap();
        let text = format!(
            r#"{{"format":"chrome-vault","version":1,"id":"{}","createdAt":"","updatedAt":"","password":{{"kdf":"PBKDF2-SHA256","iterations":{ITERATIONS},"salt":"{}","wrapped":{}}},"recovery":{},"data":{}}}"#,
            self.id,
            STANDARD.encode(salt),
            serde_json::to_string(&wrapped).unwrap(),
            self.recovery_slot_of(vault_key),
            serde_json::to_string(&data).unwrap(),
        );
        fs::write(self.places().vault_file, text).unwrap();
    }

    pub fn write_vault(&self, entries: &str) {
        self.write_vault_with(&self.vault_key, entries);
    }

    pub fn enclave(&self) -> SoftwareEnclave {
        SoftwareEnclave {
            folder: self.folder.clone(),
        }
    }

    pub fn enroll(&self) {
        self.enroll_with(PASSWORD).unwrap();
    }

    pub fn enroll_with(&self, typed: &str) -> Result<(), enroll::Failure> {
        enroll::enroll(&self.places(), &self.enclave(), &|_prompt| {
            Ok(typed.to_owned())
        })
    }

    pub fn prompts(&self) -> Vec<String> {
        fs::read_to_string(self.folder.join("prompts"))
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    pub fn refuse_the_next_prompts(&self) {
        fs::write(self.folder.join("refuse"), "").unwrap();
    }

    pub fn refuse_the_prompts_that_name(&self, word: &str) {
        fs::write(self.folder.join("refused-reasons"), word).unwrap();
    }

    pub fn end_the_next_prompts_without_the_person(&self) {
        fs::write(self.folder.join("end-without-the-person"), "").unwrap();
    }

    pub fn let_the_person_answer_the_next_prompts(&self) {
        for ending_without_the_person in ["refuse", "end-without-the-person"] {
            let file = self.folder.join(ending_without_the_person);
            if file.exists() {
                fs::remove_file(file).unwrap();
            }
        }
    }

    pub fn hold_the_next_prompts(&self) {
        fs::write(self.folder.join("held-prompts"), "").unwrap();
    }

    pub fn let_the_held_prompts_end(&self) {
        fs::remove_file(self.folder.join("held-prompts")).unwrap();
    }

    pub fn answer_the_next_prompts_after(&self, seconds: u64) {
        fs::write(self.folder.join("seconds-of-a-prompt"), seconds.to_string()).unwrap();
    }

    pub fn set_seconds_after_the_start(&self, seconds: u64) {
        self.set_the_clock(SECONDS_AT_THE_START + seconds);
    }

    pub fn set_minutes_after_the_start(&self, minutes: u64) {
        self.set_seconds_after_the_start(minutes * 60);
    }

    pub fn set_the_time(&self, moment: OffsetDateTime) {
        self.set_the_clock(u64::try_from(moment.unix_timestamp()).unwrap());
    }

    fn set_the_clock(&self, seconds: u64) {
        let written = self.folder.join("clock-being-written");
        fs::write(&written, seconds.to_string()).unwrap();
        fs::rename(written, self.folder.join("clock")).unwrap();
    }

    pub fn write_the_settings(&self, settings: &str) {
        fs::write(self.places().settings_file, settings).unwrap();
    }

    pub fn set_key_minutes(&self, minutes: i64) {
        self.write_the_settings(&format!(r#"{{"keyMinutes":{minutes}}}"#));
    }

    pub fn now(&self) -> SystemTime {
        time_in(&self.folder)
    }

    pub fn start_agent(&self, sender: Sender) -> JoinHandle<()> {
        start_agent_in(self.folder.clone(), sender)
    }

    pub fn start_holding(&self, sender: Sender) -> JoinHandle<()> {
        let listener = agent::listener_at(&self.places().socket).unwrap().unwrap();
        let key = VaultKey::from_bytes(&self.vault_key).unwrap();
        let open = hold::opened_by(&key, &parts_in(self.folder.clone(), no_service())).unwrap();
        let folder = self.folder.clone();
        thread::spawn(move || agent::hold(&listener, open, &parts_in(folder, sender)).unwrap())
    }

    pub fn clear_the_socket_of(&self, ended: JoinHandle<()>) {
        ended.join().unwrap();
        fs::remove_file(self.places().socket).unwrap();
    }

    pub fn start_agent_after(&self, ended: JoinHandle<()>, sender: Sender) -> JoinHandle<()> {
        self.clear_the_socket_of(ended);
        self.start_agent(sender)
    }

    pub fn start_agent_for(&self, service: &Service) -> JoinHandle<()> {
        self.start_agent(sender_to(service))
    }

    pub fn run_that_starts(
        &self,
        order: &Order,
        start: impl Fn() -> io::Result<()> + Sync,
    ) -> (Result<u8, Failure>, Vec<ToldOfARun>) {
        let (told, told_of_the_run) = mpsc::channel();
        let hears_nothing = || Err(io::Error::other("no signal is to be heard"));
        let asker = AskerOfARun {
            asker: asker_in(&self.folder),
            hear_signals: Box::new(hears_nothing),
        };
        let status = asker
            .run(order, &SurroundingsOfARun { start, told })
            .map_err(|failure| match failure {
                asking::Failure::Client(failure) => failure,
                asking::Failure::Ended(_) | asking::Failure::Fault(_) => {
                    panic!("a run asked another device: {failure}")
                }
            });
        (status, told_of_the_run.try_iter().collect())
    }

    pub fn look_of_a_run(&self, names: &Names) -> Result<Look, Failure> {
        let (told, _told_of_the_run) = mpsc::channel();
        let surroundings = SurroundingsOfARun {
            start: || Err(io::Error::other("no process is to be started")),
            told,
        };
        client::run_without_a_person(
            &self.places().socket,
            &order_of(names.clone(), "true"),
            (&surroundings, &|| true),
        )
    }

    pub fn run(&self, order: &Order) -> Result<u8, Failure> {
        self.run_that_starts(order, || {
            Err(io::Error::other("no process is to be started"))
        })
        .0
    }

    pub fn connect(&self) -> BufReader<UnixStream> {
        BufReader::new(UnixStream::connect(self.places().socket).unwrap())
    }

    pub fn ask(&self, ask: &Ask) -> Answer {
        ask_on(&mut self.connect(), ask)
    }

    pub fn grant(&self, name: &str) -> Granted {
        self.grant_of_keys(name, &[])
    }

    pub fn grant_of_keys(&self, name: &str, then: &[&str]) -> Granted {
        let mut connection = self.connect();
        let name = name.to_owned();
        assert_eq!(
            ask_on(&mut connection, &Ask::Open { name: name.clone() }),
            Answer::Opened
        );
        let ask = if then.is_empty() {
            Ask::Run { name }
        } else {
            let then = then.iter().map(|later| (*later).to_owned()).collect();
            Ask::RunOfKeys { name, then }
        };
        granted_on(connection, &ask).unwrap()
    }

    pub fn open_for_a_run(&self, names: &Names) -> (BufReader<UnixStream>, Answer) {
        let mut connection = self.connect();
        let opening = Ask::OpenFor {
            act: Act::Run,
            names: names.clone(),
            program: Some(String::from("/usr/bin/a-program")),
        };
        let answer = ask_on(&mut connection, &opening);
        (connection, answer)
    }

    pub fn grant_of(&self, names: &Names) -> Result<Granted, Why> {
        let (connection, opened) = self.open_for_a_run(names);
        if let Answer::Refused { why } = opened {
            return Err(why);
        }
        assert_eq!(opened, Answer::Opened);
        let run = Ask::RunOfNames {
            names: names.clone(),
            program: Some(String::from("/usr/bin/a-program")),
        };
        granted_on(connection, &run)
    }

    pub fn lines_of_the_record(&self) -> Vec<String> {
        fs::read_to_string(self.places().record_file)
            .unwrap_or_default()
            .lines()
            .map(str::to_owned)
            .collect()
    }

    pub fn first_lines(&self) -> Vec<FirstLine> {
        self.lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    pub fn end_lines(&self) -> Vec<EndLine> {
        self.lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }
}

pub fn granted_on(mut connection: BufReader<UnixStream>, ask: &Ask) -> Result<Granted, Why> {
    let answer = ask_on(&mut connection, ask);
    if let Answer::Refused { why } = answer {
        return Err(why);
    }
    let Answer::Run { address, token } = answer else {
        panic!("neither a run nor a refusal: {answer:?}");
    };
    Ok(Granted {
        address: address.strip_prefix("http://").unwrap().to_owned(),
        token,
        going_while_it_is_held: connection,
    })
}

pub fn numbered_lines(numbers: RangeInclusive<usize>) -> String {
    let lines: Vec<String> = numbers.map(|number| format!("line {number}")).collect();
    format!("{}\n", lines.join("\n"))
}

pub fn when(mut condition: impl FnMut() -> bool) {
    let deadline = Instant::now() + MOST_TIME_UNTIL_A_COPIED_PROGRAM_ACTS;
    while !condition() {
        assert!(Instant::now() < deadline, "it did not come to be");
        thread::sleep(Duration::from_millis(10));
    }
}

pub fn start_agent_in(folder: PathBuf, sender: Sender) -> JoinHandle<()> {
    let listener = agent::listener_at(&places_in(&folder).socket)
        .unwrap()
        .unwrap();
    thread::spawn(move || {
        let parts = parts_in(folder.clone(), sender);
        let mut log = OpenOptions::new()
            .create(true)
            .append(true)
            .open(folder.join("log"))
            .unwrap();
        agent::serve(&listener, &parts, &mut log).unwrap();
    })
}

pub struct Home {
    pub folder: PathBuf,
    pub world: World,
}

impl Drop for Home {
    fn drop(&mut self) {
        until_no_process_holds_the_keys_at(&self.socket());
        folder_of_a_test::remove(&self.folder);
    }
}

impl Home {
    pub fn with_a_vault() -> Self {
        let folder = folder_of_a_test::new_folder_in(Path::new("/tmp"), "vk-");
        fs::create_dir_all(folder.join("Library/Application Support/vault")).unwrap();
        let world = World::new();
        world.write_vault(&entries_of(&[key_entry(
            "measuring-1",
            "https://localhost:1/v1/",
            "x-api-key",
        )]));
        Self { folder, world }
    }

    pub fn settings_file(&self) -> PathBuf {
        self.folder
            .join("Library/Application Support/vault/vault-key.json")
    }

    pub fn connection_file(&self) -> PathBuf {
        self.folder
            .join("Library/Application Support/vault/vault-key-connection.json")
    }

    pub fn record_file(&self) -> PathBuf {
        self.folder
            .join("Library/Application Support/vault/vault-key-record.jsonl")
    }

    pub fn socket(&self) -> PathBuf {
        self.folder
            .join("Library/Application Support/vault/key/agent.sock")
    }

    pub fn has_a_process_that_holds_the_keys(&self) -> bool {
        UnixStream::connect(self.socket()).is_ok()
    }
}

pub fn command_of_the_program_at(program: &Path, home: &Home, arguments: &[&str]) -> Command {
    let mut command = Command::new(program);
    command
        .args(arguments)
        .env("HOME", &home.folder)
        .env("VAULT_FILE", home.world.places().vault_file)
        .stdin(Stdio::null());
    command
}

pub fn command_of_vault_key(home: &Home, arguments: &[&str]) -> Command {
    command_of_the_program_at(Path::new(env!("CARGO_BIN_EXE_vault-key")), home, arguments)
}

pub fn vault_key(home: &Home, arguments: &[&str]) -> Output {
    command_of_vault_key(home, arguments).output().unwrap()
}

pub fn command_of_the_part_at(program: &Path, home: &Home, act: &[&str]) -> Command {
    command_of_the_program_at(program, home, &[&["part"], act].concat())
}

pub fn command_of_the_part(home: &Home, act: &[&str]) -> Command {
    command_of_the_part_at(Path::new(env!("CARGO_BIN_EXE_vault-key")), home, act)
}

pub fn output_of_the_part(home: &Home, act: &[&str]) -> Output {
    command_of_the_part(home, act).output().unwrap()
}

pub fn copy_a_program(program: &Path, copy: &Path) {
    let copied = Command::new("cp").args([program, copy]).status().unwrap();
    assert!(copied.success());
}

pub fn copy_of_vault_key_in(folder: &Path) -> PathBuf {
    let copy = folder.join("vault-key");
    copy_a_program(Path::new(env!("CARGO_BIN_EXE_vault-key")), &copy);
    copy
}

pub fn script_at_a_terminal(home: &Home, script: &str) -> Command {
    let shell = home.folder.join("shell-of-the-terminal");
    write_a_program(&shell, script);
    let mut terminal = command_of_the_program_at(Path::new("script"), home, &["-q", "/dev/null"]);
    terminal.env("SHELL", shell).stdout(Stdio::piped());
    terminal
}

pub fn error_of(output: &Output) -> String {
    String::from_utf8_lossy(&output.stderr).into_owned()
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

pub struct MarkingProgram {
    pub program: PathBuf,
    pub asked: PathBuf,
}

pub fn program_whose_presence_marks_a_file(home: &Home) -> MarkingProgram {
    let asked = home.folder.join("presence-asked");
    write_a_program(
        &home.folder.join("vault-key-presence"),
        &format!("cat > /dev/null\ntouch '{}'\nexit 3", asked.display()),
    );
    MarkingProgram {
        program: copy_of_vault_key_in(&home.folder),
        asked,
    }
}

struct EnclaveThatTellsItsSecret {
    enclave: SoftwareEnclave,
    secrets: mpsc::Sender<String>,
}

impl Enclave for EnclaveThatTellsItsSecret {
    fn new_key(&self) -> Result<EnclaveKey, enclave::Failure> {
        self.enclave.new_key()
    }

    fn shared_secret(&self, agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, enclave::Failure> {
        let secret = self.enclave.shared_secret(agreement)?;
        self.secrets
            .send(STANDARD.encode(secret.as_slice()))
            .unwrap();
        Ok(secret)
    }
}

fn secret_of_the_enrollment(world: &World) -> String {
    let file = presence::read(&world.places().presence_file)
        .unwrap()
        .unwrap();
    let (secrets, secret) = mpsc::channel();
    let telling = EnclaveThatTellsItsSecret {
        enclave: world.enclave(),
        secrets,
    };
    presence::unwrap(&file, &telling, "a prompt of the test itself").unwrap();
    fs::remove_file(world.folder.join("prompts")).unwrap();
    secret.recv().unwrap()
}

pub struct GivingProgram {
    pub program: PathBuf,
    socket: PathBuf,
}

impl GivingProgram {
    pub fn helper(&self) -> PathBuf {
        self.program.with_file_name("vault-key-presence")
    }

    pub fn output(&self, home: &Home, act: &[&str]) -> Output {
        command_of_the_part_at(&self.program, home, act)
            .output()
            .unwrap()
    }
}

impl Drop for GivingProgram {
    fn drop(&mut self) {
        when(|| client::lock(&self.socket).is_ok());
    }
}

pub fn program_whose_presence_is_given(home: &Home) -> GivingProgram {
    home.world.enroll();
    let secret = secret_of_the_enrollment(&home.world);
    let giving = GivingProgram {
        program: copy_of_vault_key_in(&home.folder),
        socket: home.socket(),
    };
    write_a_program(
        &giving.helper(),
        &format!(
            r#"cd '{folder}' || exit 1
reason=$(sed -n 's/.*"reason":"\([^"]*\)".*/\1/p')
printf '%s\n' "$reason" >> prompts
while [ -e held-prompts ]; do sleep 0.02; done
if [ -e refuse ]; then exit 3; fi
printf '{{"secret":"{secret}"}}'"#,
            folder = home.world.folder.display()
        ),
    );
    giving
}

pub fn line_of_the_key(home: &Home) -> String {
    format!("{}\n", STANDARD.encode(home.world.vault_key))
}

pub fn input_of(home: &Home, text: &str) -> File {
    let input = home.folder.join("input");
    fs::write(&input, text).unwrap();
    File::open(input).unwrap()
}

pub fn program_under_a_limit(home: &Home, program: &Path, limit: &str) -> PathBuf {
    let script = home.folder.join(format!(
        "under-a-limit-{}",
        hex_of(&random_bytes::<6>().unwrap())
    ));
    write_a_program(
        &script,
        &format!(
            "ulimit {limit} || exit 125\nexec '{}' \"$@\"",
            program.display()
        ),
    );
    script
}

pub fn holding_with_its_line(home: &Home) -> (Holding, String) {
    holding_by_the_program_at(Path::new(env!("CARGO_BIN_EXE_vault-key")), home)
}

pub fn holding_by_the_program_at(program: &Path, home: &Home) -> (Holding, String) {
    let mut child = command_of_the_program_at(program, home, &["hold"])
        .stdin(input_of(home, &line_of_the_key(home)))
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    (Holding { child }, line)
}

fn places_in(folder: &Path) -> Places {
    let vault_file = folder.join("the-vault.json");
    Places {
        presence_file: presence_file_of(&vault_file),
        vault_file,
        settings_file: folder.join("vault-key.json"),
        record_file: folder.join("vault-key-record.jsonl"),
        connection_file: folder.join("vault-key-connection.json"),
        waiting_keys_file: folder.join("vault-key-waiting-keys.json"),
        turn_file: folder.join("vault-key-turn-to-ask.lock"),
        added_keys_file: folder.join("added-keys.json"),
        socket: folder.join("agent.sock"),
    }
}

pub fn free_port() -> u16 {
    let count = PORTS_BELOW_THE_ONES_OF_CONNECTIONS.end - PORTS_BELOW_THE_ONES_OF_CONNECTIONS.start;
    loop {
        let picked = u16::from_be_bytes(random_bytes::<2>().unwrap());
        let port = PORTS_BELOW_THE_ONES_OF_CONNECTIONS.start + picked % count;
        if TcpStream::connect(("127.0.0.1", port)).is_err() {
            return port;
        }
    }
}

pub fn sender_to(service: &Service) -> Sender {
    Sender::with_roots(vec![service.certificate.clone()]).unwrap()
}

pub fn no_service() -> Sender {
    Sender::with_roots(Vec::new()).unwrap()
}

pub fn asker_in(folder: &Path) -> Asker {
    let of_the_clock = folder.to_owned();
    Asker {
        places: places_in(folder),
        helper: HelperProgram {
            program: presence_of_the_tests(),
            words: Vec::new(),
        },
        sender: no_service(),
        clock: Box::new(move || time_in(&of_the_clock)),
    }
}

pub fn parts_in(folder: PathBuf, sender: Sender) -> Parts {
    Parts {
        places: places_in(&folder),
        enclave: Box::new(SoftwareEnclave {
            folder: folder.clone(),
        }),
        sender,
        clock: Box::new(move || time_in(&folder)),
    }
}

pub fn time_in(folder: &Path) -> SystemTime {
    let seconds: u64 = fs::read_to_string(folder.join("clock"))
        .ok()
        .and_then(|text| text.trim().parse().ok())
        .unwrap_or(SECONDS_AT_THE_START);
    SystemTime::UNIX_EPOCH + Duration::from_secs(seconds)
}

pub fn ask_on(connection: &mut BufReader<UnixStream>, ask: &Ask) -> Answer {
    answer_to_a_line(connection, &serde_json::to_string(ask).unwrap())
}

pub fn text_of_the_answer_to(connection: &mut BufReader<UnixStream>, line: &str) -> String {
    connection
        .get_mut()
        .write_all(format!("{line}\n").as_bytes())
        .unwrap();
    let mut answer = String::new();
    connection.read_line(&mut answer).unwrap();
    answer
}

pub fn answer_to_a_line(connection: &mut BufReader<UnixStream>, line: &str) -> Answer {
    serde_json::from_str(&text_of_the_answer_to(connection, line)).unwrap()
}

pub struct Granted {
    pub address: String,
    pub token: String,
    pub going_while_it_is_held: BufReader<UnixStream>,
}

impl Granted {
    pub fn sends_after_bearer(&self, target: &str) -> Option<Got> {
        let bearer = format!("Bearer {}", self.token);
        send(
            &self.address,
            &request(
                "GET",
                target,
                &[("host", &self.address), ("authorization", &bearer)],
            ),
        )
    }

    pub fn end_with(&mut self, status: u8) -> Answer {
        ask_on(
            &mut self.going_while_it_is_held,
            &Ask::EndRun {
                status: Some(status),
            },
        )
    }
}

pub struct Got {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
    pub first_part_at: Instant,
}

impl Got {
    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }

    pub fn header(&self, name: &str) -> String {
        values_of(&self.headers, name).join(",")
    }
}

pub fn request(method: &str, target: &str, headers: &[(&str, &str)]) -> Vec<u8> {
    request_with_a_body(&format!("{method} {target}"), headers, b"")
}

pub fn request_with_a_body(
    method_and_target: &str,
    headers: &[(&str, &str)],
    body: &[u8],
) -> Vec<u8> {
    let mut headers: Vec<(String, String)> = headers
        .iter()
        .map(|(name, value)| ((*name).to_owned(), (*value).to_owned()))
        .collect();
    if !body.is_empty() {
        headers.push((String::from("content-length"), body.len().to_string()));
    }
    let mut bytes = Vec::new();
    write_head(
        &mut bytes,
        &format!("{method_and_target} HTTP/1.1"),
        &headers,
    )
    .unwrap();
    bytes.extend_from_slice(body);
    bytes
}

pub fn send(address: &str, request: &[u8]) -> Option<Got> {
    let mut connection = TcpStream::connect(address).ok()?;
    connection.write_all(request).ok()?;
    answer_on(connection)
}

pub fn answer_on(connection: TcpStream) -> Option<Got> {
    let mut reader = BufReader::new(connection);
    let head = read_head_of_an_answer(&mut reader).ok()?;
    let mut body = Vec::new();
    let mut first = [0_u8; 1];
    let is_in_chunks = !values_of(&head.headers, "transfer-encoding").is_empty();
    let mut rest: Box<dyn Read> = if is_in_chunks {
        Box::new(BodyInChunks::new(reader))
    } else {
        Box::new(reader)
    };
    let count = rest.read(&mut first).ok()?;
    let first_part_at = Instant::now();
    body.extend_from_slice(&first[..count]);
    rest.read_to_end(&mut body).ok()?;
    Some(Got {
        status: head.status,
        headers: head.headers,
        body,
        first_part_at,
    })
}

#[derive(Debug)]
pub struct Recorded {
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Recorded {
    pub fn header(&self, name: &str) -> String {
        values_of(&self.headers, name).join(",")
    }

    pub fn holds(&self, text: &str) -> bool {
        self.headers.iter().any(|(_, value)| value.contains(text))
    }
}

pub struct Reply {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub parts: Vec<Vec<u8>>,
    pub pause: Duration,
}

impl Reply {
    pub fn of(status: u16, body: &str) -> Self {
        Self {
            status,
            headers: Vec::new(),
            parts: vec![body.as_bytes().to_vec()],
            pause: Duration::ZERO,
        }
    }
}

pub struct Service {
    pub port: u16,
    pub certificate: CertificateDer<'static>,
    pub pem: String,
    pub requests: Receiver<Recorded>,
    pub last_parts_sent_at: Receiver<Instant>,
}

impl Service {
    pub fn host(&self) -> String {
        format!("localhost:{}", self.port)
    }

    pub fn address(&self, path: &str) -> String {
        format!("https://{}{path}", self.host())
    }

    pub fn received(&self) -> Recorded {
        self.requests
            .recv_timeout(Duration::from_secs(5))
            .expect("the service received no request")
    }

    pub fn received_nothing(&self) -> bool {
        self.requests
            .recv_timeout(Duration::from_millis(200))
            .is_err()
    }
}

type StreamOfTheService = StreamOwned<ServerConnection, TcpStream>;

fn request_on(
    connection: TcpStream,
    config: &ServerConfig,
) -> Option<(BufReader<StreamOfTheService>, Recorded)> {
    let session = ServerConnection::new(config.clone().into()).ok()?;
    let mut reader = BufReader::new(StreamOwned::new(session, connection));
    let head = read_head(&mut reader).ok()?;
    let length = length_in(&head.headers).ok()?.unwrap_or(0);
    let mut body = Vec::new();
    (&mut reader).take(length).read_to_end(&mut body).ok()?;
    let recorded = Recorded {
        method: head.method,
        target: head.target,
        headers: head.headers,
        body,
    };
    Some((reader, recorded))
}

fn write_the_reply(
    stream: &mut StreamOfTheService,
    reply: &Reply,
    method: &str,
) -> Option<Instant> {
    let first_line = format!("HTTP/1.1 {} OK", reply.status);
    let mut headers = reply.headers.clone();
    headers.push((String::from("connection"), String::from("close")));
    if method == "HEAD" {
        write_head(stream, &first_line, &headers).ok()?;
        stream.flush().ok()?;
        thread::sleep(reply.pause);
    } else if let [only] = reply.parts.as_slice() {
        headers.push((String::from("content-length"), only.len().to_string()));
        write_head(stream, &first_line, &headers).ok()?;
        stream.write_all(only).ok()?;
    } else {
        headers.push((String::from("transfer-encoding"), String::from("chunked")));
        write_head(stream, &first_line, &headers).ok()?;
        for part in &reply.parts {
            stream
                .write_all(format!("{:x}\r\n", part.len()).as_bytes())
                .ok()?;
            stream.write_all(part).ok()?;
            stream.write_all(b"\r\n").ok()?;
            stream.flush().ok()?;
            thread::sleep(reply.pause);
        }
        stream.write_all(b"0\r\n\r\n").ok()?;
    }
    stream.flush().ok()?;
    let sent_at = Instant::now();
    stream.conn.send_close_notify();
    stream.flush().ok()?;
    Some(sent_at)
}

pub struct SilentAtFirst {
    pub port: u16,
    pub held: Receiver<()>,
}

impl SilentAtFirst {
    pub fn address(&self, path: &str) -> String {
        format!("https://localhost:{}{path}", self.port)
    }

    pub fn until_it_holds_a_connection(&self) {
        self.held.recv_timeout(Duration::from_secs(5)).unwrap();
    }
}

fn passed_on(from: TcpStream, to: TcpStream) {
    thread::spawn(move || {
        let mut reader = &from;
        let mut writer = &to;
        if io::copy(&mut reader, &mut writer).is_ok() {
            to.shutdown(Shutdown::Write).unwrap();
        }
    });
}

pub struct HoldingEachConnection {
    pub port: u16,
    pub held: Receiver<TcpStream>,
}

impl HoldingEachConnection {
    pub fn address(&self, path: &str) -> String {
        format!("https://localhost:{}{path}", self.port)
    }
}

pub fn service_that_holds_each_connection() -> HoldingEachConnection {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (held_sender, held) = mpsc::channel();
    thread::spawn(move || {
        for connection in listener.incoming().flatten() {
            if held_sender.send(connection).is_err() {
                return;
            }
        }
    });
    HoldingEachConnection { port, held }
}

pub fn service_whose_first_connection_gets_no_answer(service: &Service) -> SilentAtFirst {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let behind = service.port;
    let (held_sender, held) = mpsc::channel();
    thread::spawn(move || {
        let mut connections = listener.incoming().flatten();
        let Some(_held_without_an_answer) = connections.next() else {
            return;
        };
        if held_sender.send(()).is_err() {
            return;
        }
        for connection in connections {
            let to_the_service = TcpStream::connect(("127.0.0.1", behind)).unwrap();
            passed_on(
                connection.try_clone().unwrap(),
                to_the_service.try_clone().unwrap(),
            );
            passed_on(to_the_service, connection);
        }
    });
    SilentAtFirst { port, held }
}

pub fn service(reply: impl Fn(&Recorded) -> Reply + Send + 'static) -> Service {
    service_that_may_drop(move |request| Some(reply(request)))
}

pub fn service_that_may_drop(
    reply: impl Fn(&Recorded) -> Option<Reply> + Send + 'static,
) -> Service {
    let certified = rcgen::generate_simple_self_signed(vec![String::from("localhost")]).unwrap();
    let certificate = certified.cert.der().clone();
    let key = PrivatePkcs8KeyDer::from(certified.signing_key.serialize_der());
    let config =
        ServerConfig::builder_with_provider(rustls::crypto::aws_lc_rs::default_provider().into())
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_no_client_auth()
            .with_single_cert(vec![certificate.clone()], key.into())
            .unwrap();
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = listener.local_addr().unwrap().port();
    let (request_sender, requests) = mpsc::channel();
    let (sent_sender, last_parts_sent_at) = mpsc::channel();
    thread::spawn(move || {
        for connection in listener.incoming().flatten() {
            let Some((mut reader, recorded)) = request_on(connection, &config) else {
                continue;
            };
            let reply = reply(&recorded);
            let method = recorded.method.clone();
            if request_sender.send(recorded).is_err() {
                return;
            }
            let sent_at =
                reply.and_then(|reply| write_the_reply(reader.get_mut(), &reply, &method));
            if sent_at.is_some_and(|sent_at| sent_sender.send(sent_at).is_err()) {
                return;
            }
        }
    });
    Service {
        port,
        certificate,
        pem: certified.cert.pem(),
        requests,
        last_parts_sent_at,
    }
}
