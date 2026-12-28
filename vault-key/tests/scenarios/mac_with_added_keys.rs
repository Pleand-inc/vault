#![cfg(test)]

use crate::connected_mac::ScreenOfAMac;
use crate::support::{
    asker_in, command_of_the_part_at, copy_of_vault_key_in, free_port, parts_in, request, send,
    when, Got, Home, World,
};
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs::{self, File, Permissions};
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime};
use vault_key::added_keys::{
    self, day_in_utc_of, day_of, text_of_a_day, Fields, SchemeOfAnAddedKey,
};
use vault_key::added_run::{self, OrderOfAValue, Runner};
use vault_key::adding::{self, lines_of_the_added_keys, Adder, Named};
use vault_key::asking::AskerOfARun;
use vault_key::asking_a_device::Asker;
use vault_key::client::{Order, Stand, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::escapes::hex_of;
use vault_key::news::News;
use vault_key::protocol::Names;
use vault_key::record::LineOfAnAddedKey;
use vault_key::sealed::random_bytes;
use vault_key::sender::Sender;
use vault_key::standing::Standing;

pub const SENDS_ONE_REQUEST: &str =
    r#"curl -s -o /dev/null -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#;
const MOST_TIME_OF_A_PAUSE: Duration = Duration::from_millis(50);
const TIME_TO_SEE_IT: Duration = Duration::from_secs(10);
const SECONDS_OF_A_DAY: u64 = 86_400;
const NAME_OF_THE_HELPER: &str = "vault-key-presence";

pub struct Mac {
    pub world: World,
    pub screen: ScreenOfAMac,
}

pub struct SurroundingsOfAMac {
    folder: PathBuf,
    told: mpsc::Sender<String>,
}

fn sign_to_end_in(folder: &Path) -> PathBuf {
    folder.join("told-to-end")
}

impl Surroundings for SurroundingsOfAMac {
    fn start_the_agent(&self) -> io::Result<()> {
        Err(io::Error::other("no process is to be started"))
    }

    fn tell(&self, news: &News) {
        self.told.send(news.to_string()).unwrap();
    }

    fn wait(&self, pause: Duration, _goes_on: &dyn Fn() -> bool) {
        thread::sleep(pause.min(MOST_TIME_OF_A_PAUSE));
    }

    fn is_told_to_end(&self) -> bool {
        sign_to_end_in(&self.folder).exists()
    }
}

pub fn key_of(scheme: &str, name: &str, address: &str) -> Fields {
    Fields {
        name: name.to_owned(),
        environment: None,
        scheme: SchemeOfAnAddedKey::of_the_name(scheme).unwrap(),
        address: Some(address.to_owned()),
        access_key_id: None,
        until: None,
    }
}

pub fn bearer(name: &str, address: &str) -> Fields {
    key_of("bearer", name, address)
}

pub fn a_value(name: &str) -> Fields {
    Fields {
        name: name.to_owned(),
        environment: None,
        scheme: SchemeOfAnAddedKey::Variable,
        address: None,
        access_key_id: None,
        until: None,
    }
}

pub fn of_the(environment: &str, fields: Fields) -> Fields {
    Fields {
        environment: Some(environment.to_owned()),
        ..fields
    }
}

pub fn until(day: &str, fields: Fields) -> Fields {
    Fields {
        until: Some(day_of(day).unwrap()),
        ..fields
    }
}

pub fn written_key(name: &str, day_of_its_end: Option<&str>) -> String {
    let until = day_of_its_end.map_or_else(|| String::from("null"), |day| format!(r#""{day}""#));
    format!(
        r#"{{"name":"{name}","environment":null,"scheme":"variable","address":null,"accessKeyId":null,"until":{until},"added":"2026-01-01","sealed":"AQ=="}}"#
    )
}

pub fn script_that_marks(file: &Path) -> String {
    format!("touch '{}'", file.display())
}

fn helper_in(folder: &Path) -> HelperProgram {
    HelperProgram {
        program: folder.join(NAME_OF_THE_HELPER),
        words: Vec::new(),
    }
}

fn runner_in(folder: &Path, sender: Sender) -> Runner {
    let hears_nothing = || Err(io::Error::other("no signal is to be heard"));
    Runner {
        asker: AskerOfARun {
            asker: Asker {
                helper: helper_in(folder),
                ..asker_in(folder)
            },
            hear_signals: Box::new(hears_nothing),
        },
        parts: parts_in(folder.to_owned(), sender),
    }
}

pub fn write_a_helper_that_notes_its_acts(folder: &Path, screen: &ScreenOfAMac) {
    write_a_program(
        &folder.join(NAME_OF_THE_HELPER),
        &format!(
            r#"printf '%s\n' "$1" >> '{folder}/acts'
if [ "$1" = make-asking-keys ] && [ -e '{folder}/makes-no-key' ]; then exit 1; fi
exec '{helper}' "$@""#,
            folder = folder.display(),
            helper = screen.presence().program.display()
        ),
    );
}

pub fn screen_under(folder: &Path) -> ScreenOfAMac {
    let of_the_screen = folder.join("screen");
    fs::create_dir(&of_the_screen).unwrap();
    ScreenOfAMac::with_its_presence_in(&of_the_screen)
}

pub fn acts_of_the_helper_in(folder: &Path) -> Vec<String> {
    fs::read_to_string(folder.join("acts"))
        .unwrap_or_default()
        .lines()
        .map(str::to_owned)
        .collect()
}

fn labels_in(file: &Path) -> Vec<String> {
    let mut labels: Vec<String> = added_keys::of_the_form_in(file)
        .each_of_the_form()
        .iter()
        .map(|key| match &key.fields.environment {
            Some(environment) => format!("{} ({environment})", key.fields.name),
            None => key.fields.name.clone(),
        })
        .collect();
    labels.sort();
    labels
}

fn value_that_opens_in(
    file: &Path,
    helper: &HelperProgram,
    (name, environment): (&str, Option<&str>),
) -> Option<String> {
    let keys = added_keys::of_the_form_in(file);
    let key = keys.named(name, environment)?;
    key.value_opened_by(helper, keys.key_of_the_mac()?)
        .ok()
        .map(|value| value.to_string())
}

pub struct Stood {
    pub port: u16,
    pub token: String,
    folder: PathBuf,
    told: Receiver<String>,
    ending: Option<JoinHandle<added_run::Failure>>,
}

impl Drop for Stood {
    fn drop(&mut self) {
        if let Some(ending) = self.ending.take() {
            fs::write(sign_to_end_in(&self.folder), "").unwrap();
            assert!(ending.join().is_ok() || thread::panicking());
            fs::remove_file(sign_to_end_in(&self.folder)).unwrap();
        }
    }
}

impl Stood {
    pub fn address(&self) -> String {
        format!("127.0.0.1:{}", self.port)
    }

    pub fn until_it_stands(&self) {
        let line = self.told.recv_timeout(TIME_TO_SEE_IT).unwrap();
        assert!(line.contains(&self.address()), "{line}");
    }

    pub fn send_with_the_token(&self, target: &str) -> Option<Got> {
        let address = self.address();
        let bearer = format!("Bearer {}", self.token);
        send(
            &address,
            &request(
                "GET",
                target,
                &[("host", &address), ("authorization", &bearer)],
            ),
        )
    }

    pub fn ended(mut self) -> added_run::Failure {
        let ending = self.ending.take().unwrap();
        when(|| ending.is_finished());
        ending.join().unwrap()
    }
}

impl Mac {
    fn of(world: World) -> Self {
        let screen = screen_under(&world.folder);
        write_a_helper_that_notes_its_acts(&world.folder, &screen);
        Self { world, screen }
    }

    pub fn new() -> Self {
        Self::of(World::new())
    }

    pub fn with_keys_of_the_vault(entries: &[String]) -> Self {
        Self::of(World::with_keys(entries))
    }

    pub fn helper(&self) -> HelperProgram {
        helper_in(&self.world.folder)
    }

    pub fn acts_of_the_helper(&self) -> Vec<String> {
        acts_of_the_helper_in(&self.world.folder)
    }

    pub fn makes_no_key(&self) {
        fs::write(self.world.folder.join("makes-no-key"), "").unwrap();
    }

    pub fn file(&self) -> PathBuf {
        self.world.places().added_keys_file
    }

    pub fn text_of_the_file(&self) -> String {
        fs::read_to_string(self.file()).unwrap()
    }

    pub fn change_the_file(&self, from: &str, to: &str) {
        let text = self.text_of_the_file();
        assert_eq!(text.matches(from).count(), 1, "{from} in {text}");
        fs::write(self.file(), text.replace(from, to)).unwrap();
    }

    pub fn put_into_the_file(&self, written_keys: &[String]) {
        let start = r#""keys": ["#;
        self.change_the_file(start, &format!("{start}{},", written_keys.join(",")));
    }

    pub fn day_before(&self, days: u64) -> String {
        let moment = self.world.now() - Duration::from_secs(days * SECONDS_OF_A_DAY);
        text_of_a_day(day_in_utc_of(moment))
    }

    pub fn set_days_after_the_start(&self, days: u64) {
        self.world
            .set_seconds_after_the_start(days * SECONDS_OF_A_DAY);
    }

    pub fn adder_started_by(&self, program: Option<&str>) -> Adder {
        let places = self.world.places();
        Adder {
            file: places.added_keys_file,
            record_file: places.record_file,
            helper: self.helper(),
            now: self.world.now(),
            program: program.map(str::to_owned),
        }
    }

    pub fn add_the_bytes(
        &self,
        fields: &Fields,
        mut value: &[u8],
    ) -> Result<String, adding::Failure> {
        self.adder_started_by(None).add(fields, &mut value)
    }

    pub fn add(&self, fields: &Fields, value: &str) -> Result<String, adding::Failure> {
        self.add_the_bytes(fields, value.as_bytes())
    }

    pub fn take_the_file_to_another_mac(&self) {
        let keys = added_keys::read(&self.file()).unwrap();
        let of_this_mac = keys.key_of_the_mac().unwrap().key.clone();
        self.change_the_file(&of_this_mac, &STANDARD.encode([9_u8; 32]));
    }

    pub fn keep_the_file_from_being_replaced(&self) {
        fs::set_permissions(&self.world.folder, Permissions::from_mode(0o500)).unwrap();
    }

    pub fn let_the_file_be_replaced(&self) {
        fs::set_permissions(&self.world.folder, Permissions::from_mode(0o700)).unwrap();
    }

    pub fn lines_of_its_adds_and_removals(&self) -> Vec<LineOfAnAddedKey> {
        self.world
            .lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    pub fn remove(&self, name: &str, environment: Option<&str>) -> Result<String, adding::Failure> {
        self.adder_started_by(None).remove(&Named {
            name: name.to_owned(),
            environment: environment.map(str::to_owned),
        })
    }

    pub fn labels_in_the_file(&self) -> Vec<String> {
        labels_in(&self.file())
    }

    pub fn value_that_opens(&self, name: &str, environment: Option<&str>) -> Option<String> {
        value_that_opens_in(&self.file(), &self.helper(), (name, environment))
    }

    pub fn lines_of_the_added_keys(&self, now: SystemTime) -> Vec<String> {
        lines_of_the_added_keys(&added_keys::of_the_form_in(&self.file()), now)
    }

    fn surroundings(&self) -> (SurroundingsOfAMac, Receiver<String>) {
        let (told, told_of_the_test) = mpsc::channel();
        let surroundings = SurroundingsOfAMac {
            folder: self.world.folder.clone(),
            told,
        };
        (surroundings, told_of_the_test)
    }

    pub fn run(&self, order: Order, sender: Sender) -> Result<u8, added_run::Failure> {
        let (surroundings, told) = self.surroundings();
        let status = runner_in(&self.world.folder, sender).run(order, &surroundings);
        drop(told);
        status
    }

    pub fn run_of_a_value(
        &self,
        order: &OrderOfAValue,
    ) -> (Result<u8, added_run::Failure>, Vec<String>) {
        let (surroundings, told) = self.surroundings();
        let sender = Sender::with_roots(Vec::new()).unwrap();
        let status = runner_in(&self.world.folder, sender).run_of_a_value(order, &surroundings);
        (status, told.try_iter().collect())
    }

    pub fn stand(&self, names: Names, sender: Sender) -> Stood {
        let port = free_port();
        let token = hex_of(&random_bytes::<16>().unwrap());
        let order = Stand {
            names,
            standing: Standing {
                port,
                token: token.clone(),
            },
            added_keys: Vec::new(),
        };
        let (surroundings, told) = self.surroundings();
        let folder = self.world.folder.clone();
        let ending = thread::spawn(move || runner_in(&folder, sender).stand(order, &surroundings));
        Stood {
            port,
            token,
            folder: self.world.folder.clone(),
            told,
            ending: Some(ending),
        }
    }
}

pub struct ProgramOnAMac {
    pub home: Home,
    pub program: PathBuf,
}

pub fn program_on_a_mac() -> ProgramOnAMac {
    program_on_the_mac_of(Home::with_a_vault())
}

pub fn program_on_the_mac_of(home: Home) -> ProgramOnAMac {
    let program = copy_of_vault_key_in(&home.folder);
    write_a_helper_that_notes_its_acts(&home.folder, &screen_under(&home.folder));
    ProgramOnAMac { home, program }
}

impl ProgramOnAMac {
    pub fn command(&self, act: &[&str]) -> Command {
        command_of_the_part_at(&self.program, &self.home, act)
    }

    pub fn output(&self, act: &[&str]) -> Output {
        self.command(act).output().unwrap()
    }

    pub fn input_of(&self, text: &str) -> File {
        let name = format!("input-{}", hex_of(&random_bytes::<6>().unwrap()));
        let input = self.home.folder.join(name);
        fs::write(&input, text).unwrap();
        File::open(input).unwrap()
    }

    pub fn adding(&self, arguments: &[&str], value: &str) -> Command {
        let mut command = self.command(&[&["add"], arguments].concat());
        command.stdin(self.input_of(value));
        command
    }

    pub fn add(&self, arguments: &[&str], value: &str) -> Output {
        self.adding(arguments, value).output().unwrap()
    }

    pub fn file(&self) -> PathBuf {
        self.home
            .folder
            .join("Library/Application Support/vault")
            .join(added_keys::NAME_OF_THE_FILE)
    }

    pub fn helper(&self) -> HelperProgram {
        helper_in(&self.home.folder)
    }

    pub fn acts_of_the_helper(&self) -> Vec<String> {
        acts_of_the_helper_in(&self.home.folder)
    }

    pub fn lines_of_its_adds_and_removals(&self) -> Vec<LineOfAnAddedKey> {
        fs::read_to_string(self.home.record_file())
            .unwrap_or_default()
            .lines()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    pub fn text_of_the_record(&self) -> String {
        fs::read_to_string(self.home.record_file()).unwrap_or_default()
    }

    pub fn labels_in_the_file(&self) -> Vec<String> {
        labels_in(&self.file())
    }

    pub fn value_that_opens(&self, name: &str, environment: Option<&str>) -> Option<String> {
        value_that_opens_in(&self.file(), &self.helper(), (name, environment))
    }
}

pub fn text_of(output: &[u8]) -> String {
    String::from_utf8_lossy(output).into_owned()
}

pub fn order_of_a_value(names: Names, variable: &str, script: &str) -> OrderOfAValue {
    OrderOfAValue {
        names,
        variable: variable.to_owned(),
        command: vec![String::from("sh"), String::from("-c"), script.to_owned()],
    }
}
