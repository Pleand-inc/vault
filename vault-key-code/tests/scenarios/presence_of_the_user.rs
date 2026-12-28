#![cfg(test)]

use crate::asking_a_device::public_key_of_the_tests;
use crate::home_of_the_user::{parts_without_a_helper, Home};
use crate::support::{id_of_the_vault_in, VAULT_KEY_OF_A_WRITTEN_ENROLLMENT};
use std::fs;
use std::io;
use std::path::PathBuf;
use std::thread;
use std::time::SystemTime;
use vault_key::agent;
use vault_key::client;
use vault_key::enclave::{Agreement, Enclave, EnclaveKey, Failure};
use vault_key::parts::Parts;
use vault_key::presence;
use vault_key::protocol::Why;
use vault_key::vault_file::VaultKey;
use zeroize::Zeroizing;

struct EnclaveOfAPersonWhoRefuses {
    mark_of_a_presence: PathBuf,
}

impl Enclave for EnclaveOfAPersonWhoRefuses {
    fn new_key(&self) -> Result<EnclaveKey, Failure> {
        Ok(EnclaveKey {
            handle: Vec::new(),
            public_key: public_key_of_the_tests(),
        })
    }

    fn shared_secret(&self, _agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, Failure> {
        fs::write(&self.mark_of_a_presence, "").unwrap();
        Err(Failure::Refused)
    }
}

impl Home {
    fn enclave(&self) -> EnclaveOfAPersonWhoRefuses {
        EnclaveOfAPersonWhoRefuses {
            mark_of_a_presence: self.mark_of_a_presence(),
        }
    }

    pub fn enroll_a_presence(&self) {
        let vault_id = id_of_the_vault_in(self.vault_file.to_str().unwrap());
        let key = VaultKey::from_bytes(&VAULT_KEY_OF_A_WRITTEN_ENROLLMENT).unwrap();
        let file = presence::wrap(&vault_id, &key, &self.enclave()).unwrap();
        presence::write(&self.places().presence_file, &file).unwrap();
    }

    pub fn a_run_asks_for_a_presence(&self) -> bool {
        let places = self.places();
        let listener = agent::listener_at(&places.socket)
            .unwrap()
            .expect("a process holds the keys");
        let enclave = self.enclave();
        thread::spawn(move || {
            let parts = Parts {
                enclave: Box::new(enclave),
                ..parts_without_a_helper(places, SystemTime::now)
            };
            agent::serve(&listener, &parts, &mut io::sink()).unwrap();
        });
        let was_refused = matches!(
            self.granted_run(),
            Err(client::Failure::Refused(Why::PresenceRefused))
        );
        was_refused && self.presence_was_asked()
    }
}
