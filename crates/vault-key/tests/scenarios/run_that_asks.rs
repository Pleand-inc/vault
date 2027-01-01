#![cfg(test)]

pub use crate::device_that_answers::{AN_ADDRESS, LINE_OF_ANOTHER_RUN, LINE_OF_THE_SERVER};

use crate::connected_mac::{connect_the_commands, ScreenOfAMac};
use crate::device_that_answers::{vault_of_a_device, vault_of_the_mac};
use crate::server_of_the_tests::{Approval, Doing, Kept, ServerOfTheTests};
use crate::support::{
    asker_in, names_in, names_of, order_of, parts_in, start_agent_in, time_in, when, Recorded,
    Service, SurroundingsOfARun, ToldOfARun, World,
};
use rustls::pki_types::CertificateDer;
use std::fs;
use std::mem;
use std::path::PathBuf;
use std::sync::mpsc::{self, Receiver};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::added_run::Runner;
use vault_key::asking::AskerOfARun;
use vault_key::asking_a_device::Asker;
use vault_key::client::{self, Order};
use vault_key::escapes::hex_of;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::protocol::Names;
use vault_key::sealed::random_bytes;
use vault_key::sender::Sender;
use vault_key::signals::Heard;

pub const LINE_OF_AN_ENDED_CONNECTION: &str = "이 컴퓨터의 명령 연결이 끊겨 이 컴퓨터의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.";
pub const EACH_USE: &str = r#"{"each":"use"}"#;
const TIME_IN_WHICH_A_RUN_ENDS: Duration = Duration::from_secs(40);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const FILE_OF_A_SLOW_START: &str = "slow-start";
const TIME_OF_A_SLOW_START: Duration = Duration::from_millis(400);

pub struct ConnectedMac {
    pub server: ServerOfTheTests,
    pub world: World,
    pub screen: ScreenOfAMac,
    pub address_of_the_keys: String,
    pub roots: Vec<CertificateDer<'static>>,
}

pub struct RunThatGoesOn {
    run: JoinHandle<Result<u8, String>>,
    pub started: PathBuf,
    told: Receiver<ToldOfARun>,
    lines: Vec<String>,
    signals_by_its_end: mpsc::Sender<()>,
    answered_for: Receiver<()>,
}

pub struct EndedRun {
    pub status: Result<u8, String>,
    pub lines: Vec<String>,
    pub started: PathBuf,
}

impl EndedRun {
    pub fn failed_with(&self, message: &str) {
        assert_eq!(self.status, Err(message.to_owned()));
        assert!(!self.started.exists());
    }

    pub fn succeeded(&self) {
        assert_eq!(self.status, Ok(0));
        assert!(self.started.exists());
    }
}

impl RunThatGoesOn {
    pub fn goes_on(&self) -> bool {
        !self.run.is_finished()
    }

    pub fn has_told(&mut self, line: &str) -> bool {
        self.lines
            .extend(self.told.try_iter().map(|told| told.text()));
        self.lines.iter().any(|told| told == line)
    }

    pub fn until_it_told(&mut self, line: &str) {
        when(|| self.has_told(line));
    }

    pub fn ended(self) -> EndedRun {
        let deadline = Instant::now() + TIME_IN_WHICH_A_RUN_ENDS;
        while self.goes_on() {
            assert!(Instant::now() < deadline, "the run goes on");
            thread::sleep(PAUSE_BETWEEN_LOOKS);
        }
        let status = self.run.join().unwrap();
        let told = self.told.try_iter().map(|told| told.text());
        EndedRun {
            status,
            lines: self.lines.into_iter().chain(told).collect(),
            started: self.started,
        }
    }

    pub fn cut(mut self) -> EndedRun {
        let (_no_signal, nothing) = mpsc::channel();
        self.signals_by_its_end = mpsc::channel().0;
        let answered_for = mem::replace(&mut self.answered_for, nothing);
        let ended = self.ended();
        answered_for.recv().unwrap();
        ended
    }
}

pub fn as_always(_request: &Recorded) -> Doing {
    Doing::AsAlways
}

impl ConnectedMac {
    fn with_the_keys_at(address: &str, roots: Vec<CertificateDer<'static>>) -> Self {
        let world = World::with_keys(&vault_of_the_mac(address));
        let folder = world.folder.clone();
        let server = ServerOfTheTests::with_the_clock(move || time_in(&folder));
        connect_the_commands(&world.connection_file(), &server.address());
        Self {
            server,
            screen: ScreenOfAMac::with_its_presence_in(&world.folder),
            world,
            address_of_the_keys: address.to_owned(),
            roots,
        }
    }

    pub fn new() -> Self {
        Self::with_the_keys_at(AN_ADDRESS, Vec::new())
    }

    pub fn for_the(service: &Service) -> Self {
        Self::with_the_keys_at(&service.address("/v1/"), vec![service.certificate.clone()])
    }

    pub fn is_connected(&self) -> bool {
        self.world.connection_file().exists()
    }

    pub fn let_the_process_of_the_keys_start_slowly(&self) {
        fs::write(self.world.folder.join(FILE_OF_A_SLOW_START), "").unwrap();
    }

    pub fn lock(&self) {
        client::lock(&self.world.places().socket).unwrap();
    }

    pub fn vault_of_the_device(&self) -> Vec<KeyOfADevice> {
        vault_of_a_device(&self.address_of_the_keys)
    }

    pub fn starts_the_order(&self, order: Order, started: PathBuf) -> RunThatGoesOn {
        let folder = self.world.folder.clone();
        let helper = self.screen.presence();
        let roots = self.roots.clone();
        let (signals_by_its_end, told_by_an_end) = mpsc::channel();
        let (answers_for_it, answered_for) = mpsc::channel();
        let (heard_sender, heard) = mpsc::channel();
        heard_sender
            .send(Heard {
                told_by_an_end,
                answered_for: answers_for_it,
            })
            .unwrap();
        let (tells, told) = mpsc::channel();
        let run = thread::spawn(move || {
            let hear = move || Ok(heard.try_recv().unwrap());
            let start = || {
                if folder.join(FILE_OF_A_SLOW_START).exists() {
                    thread::sleep(TIME_OF_A_SLOW_START);
                }
                start_agent_in(folder.clone(), Sender::with_roots(roots.clone()).unwrap());
                Ok(())
            };
            let runner = Runner {
                asker: AskerOfARun {
                    asker: Asker {
                        helper,
                        ..asker_in(&folder)
                    },
                    hear_signals: Box::new(hear),
                },
                parts: parts_in(folder.clone(), Sender::with_roots(roots.clone()).unwrap()),
            };
            runner
                .run(order, &SurroundingsOfARun { start, told: tells })
                .map_err(|failure| failure.to_string())
        });
        RunThatGoesOn {
            run,
            started,
            told,
            lines: Vec::new(),
            signals_by_its_end,
            answered_for,
        }
    }

    pub fn file_of_a_command(&self) -> PathBuf {
        let number = random_bytes::<8>().unwrap();
        self.world
            .folder
            .join(format!("started-{}", hex_of(&number)))
    }

    pub fn starts_a_script(&self, names: Names, script: &str) -> RunThatGoesOn {
        let started = self.file_of_a_command();
        let script = format!("touch '{}'; {script}", started.display());
        self.starts_the_order(order_of(names, &script), started)
    }

    pub fn starts_a_run_of(&self, names: Names) -> RunThatGoesOn {
        self.starts_a_script(names, "true")
    }

    pub fn starts(&self, names: &[&str]) -> RunThatGoesOn {
        self.starts_a_run_of(names_of(names))
    }

    pub fn starts_the_asked_key(&self) -> RunThatGoesOn {
        self.starts_a_run_of(names_in("production", &["records"]))
    }

    pub fn names_that_wait(&self) -> Vec<String> {
        self.server.names_that_wait()
    }

    pub fn until_an_approval_of(&self, names: &[&str]) {
        self.server.until_an_approval_of(names);
    }

    pub fn press_yes_with(&self, vault: Vec<KeyOfADevice>) {
        self.server.answer_from_the(vault);
    }

    pub fn press_yes(&self) {
        self.press_yes_with(self.vault_of_the_device());
    }

    pub fn press_yes_at(&self, names: &[&str]) {
        self.until_an_approval_of(names);
        self.press_yes();
    }

    pub fn press_no_at(&self, names: &[&str]) {
        self.until_an_approval_of(names);
        self.server.with(Kept::refuse);
    }

    pub fn answer_at(&self, names: &[&str], plaintext: &str) {
        self.until_an_approval_of(names);
        let plaintext = plaintext.to_owned();
        self.server.with(move |kept| kept.answer_with(&plaintext));
    }

    pub fn press_yes_that_opens_for(&self, times: &[(&str, &str)]) {
        let vault = self.vault_of_the_device();
        let keys: Vec<String> = times
            .iter()
            .map(|(name, opens_for)| {
                let key = vault.iter().find(|key| key.name == *name).unwrap();
                let fields = serde_json::to_string(key).unwrap();
                let fields = fields.strip_suffix('}').unwrap();
                format!(r#"{fields},"opensFor":{opens_for}}}"#)
            })
            .collect();
        let names: Vec<&str> = times.iter().map(|(name, _)| *name).collect();
        self.answer_at(&names, &format!(r#"{{"keys":[{}]}}"#, keys.join(",")));
    }

    pub fn is_given(&self, names: &[&str]) {
        let run = self.starts(names);
        self.press_yes_at(names);
        run.ended().succeeded();
    }

    pub fn is_given_the_asked_key(&self) {
        let run = self.starts_the_asked_key();
        self.press_yes_at(&["records"]);
        run.ended().succeeded();
    }

    pub fn asks_a_device_for(&self, names: Names) -> bool {
        let asked: Vec<String> = [&names.name]
            .into_iter()
            .chain(&names.then)
            .cloned()
            .collect();
        let run = self.starts_a_run_of(names);
        while run.goes_on() && self.names_that_wait() != asked {
            thread::sleep(PAUSE_BETWEEN_LOOKS);
        }
        let asks = run.goes_on();
        if asks {
            run.cut();
        } else {
            run.ended().succeeded();
        }
        asks
    }

    pub fn ask_and_withdraw(&self, names: Names) {
        assert!(self.asks_a_device_for(names));
    }

    pub fn leave_an_approval_of(&self, names: &[&str]) {
        self.server.does(|_request| Doing::DoneAndHeld);
        let run = self.starts(names);
        self.until_an_approval_of(names);
        run.cut();
        self.server.does(as_always);
    }

    pub fn approvals(&self) -> Vec<Approval> {
        self.server.with(|kept| kept.approvals.clone())
    }
}
