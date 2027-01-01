#![cfg(test)]

use crate::connected_mac::ScreenOfAMac;
use crate::file_of_the_added_keys::{labels_in, value_that_opens_in};
use crate::helper_that_notes_its_acts::{
    acts_of_the_helper_in, helper_in, write_a_helper_that_notes_its_acts,
};
use crate::support::{asker_in, free_port, parts_in, request, send, when, Got, World};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs::{self, Permissions};
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime};
use vault_key::added_keys::{
    self, day_in_utc_of, day_of, text_of_a_day, Fields, SchemeOfAnAddedKey,
};
use vault_key::added_run::{self, OrderOfAValue, Runner};
use vault_key::adding::{self, lines_of_the_keys, AddedKeysHere, Adder, Named};
use vault_key::asking::AskerOfARun;
use vault_key::asking_a_device::Asker;
use vault_key::client::{Order, Stand, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::escapes::hex_of;
use vault_key::news::News;
use vault_key::offers::Sent;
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

fn screen_under(folder: &Path) -> ScreenOfAMac {
    let of_the_screen = folder.join("screen");
    fs::create_dir(&of_the_screen).unwrap();
    ScreenOfAMac::with_its_presence_in(&of_the_screen)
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

    pub fn line_that_says_where_it_stands(&self) -> String {
        let line = self.told.recv_timeout(TIME_TO_SEE_IT).unwrap();
        assert!(line.contains(&self.address()), "{line}");
        line
    }

    pub fn until_it_stands(&self) {
        self.line_that_says_where_it_stands();
    }

    pub fn lines_until_it_is_told_to_end(mut self) -> Vec<String> {
        let ending = self.ending.take().unwrap();
        let sign_to_end = sign_to_end_in(&self.folder);
        fs::write(&sign_to_end, "").unwrap();
        let failure = ending.join().unwrap();
        fs::remove_file(sign_to_end).unwrap();
        self.told.try_iter().chain([failure.to_string()]).collect()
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
        write_a_helper_that_notes_its_acts(&world.folder, &screen.presence().program);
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
            keys: AddedKeysHere {
                file: places.added_keys_file,
                record_file: places.record_file,
                now: self.world.now(),
                program: program.map(str::to_owned),
            },
            helper: self.helper(),
            offer: None,
        }
    }

    pub fn add_the_bytes(
        &self,
        fields: &Fields,
        mut value: &[u8],
    ) -> Result<String, adding::Failure> {
        self.adder_started_by(None)
            .add(fields, &mut value)
            .map(|added| added.line((None, &Sent::default())))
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
        let named = Named {
            name: name.to_owned(),
            environment: environment.map(str::to_owned),
        };
        self.adder_started_by(None)
            .keys
            .remove(&named)
            .map(|removed| removed.line(&Sent::default()))
    }

    pub fn labels_in_the_file(&self) -> Vec<String> {
        labels_in(&self.file())
    }

    pub fn value_that_opens(&self, name: &str, environment: Option<&str>) -> Option<String> {
        value_that_opens_in(&self.file(), &self.helper(), (name, environment))
    }

    pub fn lines_of_the_added_keys(&self, now: SystemTime) -> Vec<String> {
        lines_of_the_keys(&added_keys::of_the_form_in(&self.file()), Vec::new(), now)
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

pub fn order_of_a_value(names: Names, variable: &str, script: &str) -> OrderOfAValue {
    OrderOfAValue {
        names,
        variable: variable.to_owned(),
        command: vec![String::from("sh"), String::from("-c"), script.to_owned()],
    }
}
