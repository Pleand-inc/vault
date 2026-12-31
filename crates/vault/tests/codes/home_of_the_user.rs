#![cfg(test)]

use crate::folder_of_a_test;
use crate::support::{
    write_entries_sealed_with, FIXTURE_OF_THE_VAULT, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT,
};
use std::fs;
use std::io;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::client::{self, Order, State, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::news::News;
use vault_key::parts::Parts;
use vault_key::places::{places, Places};
use vault_key::protocol::Names;
use vault_key::sender::Sender;

const TIME_TO_ACT: Duration = Duration::from_secs(60);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);
const A_KEY: &str = r#"[{"id":"1","title":"first","url":"https://localhost:1/","username":"","password":"the-value-of-first","kind":"key","scheme":"bearer"}]"#;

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
        fs::copy(FIXTURE_OF_THE_VAULT, &home.vault_file).unwrap();
        write_entries_sealed_with(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT, &home.vault_file, A_KEY);
        home
    }

    pub fn places(&self) -> Places {
        places(&self.folder, self.vault_file.to_str()).unwrap()
    }

    pub fn has_a_process_that_holds_the_keys(&self) -> bool {
        UnixStream::connect(self.places().socket).is_ok()
    }

    pub fn state_of_the_keys(&self) -> State {
        client::state(&self.places().socket).unwrap()
    }

    pub fn assert_a_run_starts_with_no_presence(&self) {
        let order = Order {
            names: Names {
                name: String::from("first"),
                then: Vec::new(),
                environment: None,
            },
            variable_of_the_address: String::from("ADDRESS"),
            variable_of_the_token: String::from("TOKEN"),
            command: vec![String::from("true")],
            added_keys: Vec::new(),
        };
        let granted = client::run_at_the_mac(
            &self.places().socket,
            (&order, &[], None),
            (&NoOtherProcess, &|| true),
        )
        .unwrap();
        let status = client::status_of_the_command(&order, granted, &NoOtherProcess).unwrap();
        assert_eq!(status, 0);
    }
}
