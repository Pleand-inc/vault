#![cfg(test)]

use crate::support::{key_entry, no_service, start_agent_in, when, World};
use std::env;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use vault_key::client::{self, State};
use vault_key::protocol::{Answer, Ask};

const FOLDER_WHOSE_KEYS_IT_HOLDS: &str = "FOLDER_WHOSE_KEYS_THIS_PROCESS_HOLDS";
const TEST_THAT_HOLDS_THE_KEYS: &str =
    "process_of_another_file::a_file_named_vault_key_holds_the_keys_of_the_folder_that_it_is_given";

pub struct ProcessOfAnotherFile {
    child: Child,
    socket: PathBuf,
}

impl World {
    pub fn a_file_named_vault_key_holds_the_keys(&self) -> ProcessOfAnotherFile {
        let program = self.folder.join("vault-key");
        let copied = Command::new("cp")
            .args([&env::current_exe().unwrap(), &program])
            .status()
            .unwrap();
        assert!(copied.success());
        let child = Command::new(program)
            .args([TEST_THAT_HOLDS_THE_KEYS, "--exact"])
            .env(FOLDER_WHOSE_KEYS_IT_HOLDS, &self.folder)
            .stdout(Stdio::null())
            .spawn()
            .unwrap();
        let socket = self.places().socket;
        when(|| UnixStream::connect(&socket).is_ok());
        ProcessOfAnotherFile { child, socket }
    }
}

impl ProcessOfAnotherFile {
    pub fn goes_on(&mut self) -> bool {
        self.child.try_wait().unwrap().is_none()
    }

    pub fn ends_at_a_lock(mut self) {
        client::lock(&self.socket).unwrap();
        assert!(self.child.wait().unwrap().success());
    }
}

#[test]
fn a_file_named_vault_key_holds_the_keys_of_the_folder_that_it_is_given() {
    if let Some(folder) = env::var_os(FOLDER_WHOSE_KEYS_IT_HOLDS) {
        start_agent_in(PathBuf::from(folder), no_service())
            .join()
            .unwrap();
        return;
    }
    let world = World::with_keys(&[key_entry("first", "https://localhost:1/", "bearer")]);
    let mut process = world.a_file_named_vault_key_holds_the_keys();
    let open_first = Ask::Open {
        name: String::from("first"),
    };
    assert_eq!(world.ask(&open_first), Answer::Opened);

    let state = client::state(&world.places().socket).unwrap();

    assert!(matches!(state, State::Open { .. }));
    assert!(process.goes_on());
    process.ends_at_a_lock();
}
