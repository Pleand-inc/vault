#![cfg(test)]

use crate::folder_of_a_test;
use crate::process_of_the_keys::{
    connection_to_the_process_at, until_no_process_holds_the_keys_at,
};
use crate::world::{entries_of, key_entry, SoftwareEnclave, World};
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fs;
use std::io::{self, BufReader};
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::mpsc;
use std::thread::{self, JoinHandle};
use std::time::SystemTime;
use vault_key::agent;
use vault_key::enclave::{self, Agreement, Enclave, EnclaveKey};
use vault_key::hold;
use vault_key::parts::Parts;
use vault_key::places::{places, places_with, Places};
use vault_key::presence;
use vault_key::sender::Sender;
use vault_key::vault_file::VaultKey;
use zeroize::Zeroizing;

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
        let home = Self { folder, world };
        let copied = Command::new("cp")
            .arg(env!("CARGO_BIN_EXE_vault"))
            .arg(home.vault())
            .status()
            .unwrap();
        assert!(copied.success());
        home.starts_as_its_helper(&format!(
            "cat > /dev/null\ntouch '{}'\nexit 3",
            home.mark_of_an_asked_presence().display()
        ));
        home
    }

    pub fn vault(&self) -> PathBuf {
        self.folder.join("vault")
    }

    pub fn helper(&self) -> PathBuf {
        self.folder.join("vault-key-presence")
    }

    pub fn starts_as_its_helper(&self, script: &str) {
        write_a_program(&self.helper(), script);
    }

    fn mark_of_an_asked_presence(&self) -> PathBuf {
        self.folder.join("presence-asked")
    }

    pub fn was_asked_for_a_presence(&self) -> bool {
        self.mark_of_an_asked_presence().exists()
    }

    pub fn is_given_each_presence(&self) {
        self.world.enroll();
        self.starts_as_its_helper(&format!(
            r#"cd '{folder}' || exit 1
reason=$(sed -n 's/.*"reason":"\([^"]*\)".*/\1/p')
printf '%s\n' "$reason" >> prompts
while [ -e held-prompts ]; do sleep 0.02; done
if [ -e refuse ]; then exit 3; fi
printf '{{"secret":"{secret}"}}'"#,
            folder = self.world.folder.display(),
            secret = secret_of_the_enrollment(&self.world)
        ));
    }

    pub fn places(&self) -> Places {
        places(&self.folder, self.world.places().vault_file.to_str()).unwrap()
    }

    pub fn settings_file(&self) -> PathBuf {
        self.places().settings_file
    }

    pub fn connection_file(&self) -> PathBuf {
        self.places().of_the_first_account.connection_file
    }

    pub fn record_file(&self) -> PathBuf {
        self.places().record_file
    }

    pub fn added_keys_file(&self) -> PathBuf {
        self.places().added_keys_file
    }

    pub fn socket(&self) -> PathBuf {
        self.places().socket
    }

    pub fn connect(&self) -> BufReader<UnixStream> {
        connection_to_the_process_at(&self.socket())
    }

    pub fn has_a_process_that_holds_the_keys(&self) -> bool {
        UnixStream::connect(self.socket()).is_ok()
    }

    pub fn starts_a_process_without_an_open_key(&self) -> JoinHandle<()> {
        let listener = agent::listener_at(&self.socket()).unwrap().unwrap();
        let places = self.places();
        let enclave = self.world.enclave();
        thread::spawn(move || {
            let parts = Parts {
                places,
                enclave: Box::new(enclave),
                sender: Sender::with_roots(Vec::new()).unwrap(),
                clock: Box::new(SystemTime::now),
            };
            agent::serve(&listener, &parts, &mut io::sink()).unwrap();
        })
    }

    pub fn opens_its_keys_as_a_code_does(&self) {
        self.opens_the_keys_of(&self.world, |parts| parts);
    }

    pub fn opens_the_keys_of(
        &self,
        vault: &World,
        with: impl FnOnce(Parts) -> Parts + Send + 'static,
    ) -> JoinHandle<()> {
        let listener = agent::listener_at(&self.socket()).unwrap().unwrap();
        let places = places_with(vault.places().vault_file, &self.folder);
        let enclave = vault.enclave();
        let key = VaultKey::from_bytes(&vault.vault_key).unwrap();
        thread::spawn(move || {
            let parts = with(Parts {
                places,
                enclave: Box::new(enclave),
                sender: Sender::with_roots(Vec::new()).unwrap(),
                clock: Box::new(SystemTime::now),
            });
            let open = hold::opened_by(&key, &parts).unwrap();
            agent::hold(&listener, open, &parts).unwrap();
        })
    }
}
