#![cfg(test)]

use crate::device_that_answers::key_from_a_device;
use crate::mac_of_two_accounts::FurtherAccount;
use crate::permissions_that_are_kept::is_of_a_look;
use crate::run_that_asks::ConnectedMac;
use crate::server_of_approvals::{Kept, Received, ServerOfTheTests};
use crate::support::value_of;
use vault_key::keys_of_a_device::KeyOfADevice;
use zeroize::Zeroizing;

impl Kept {
    pub fn seal_again(&mut self, key: &KeyOfADevice) {
        let before = self.allowed.pop().unwrap();
        let of = (
            before.id.as_str(),
            before.entry.as_str(),
            before.version + 1,
        );
        let permission = self.device.permission_of(key, of);
        self.allowed.push(permission);
    }
}

pub fn value_that_is_allowed(name: &str) -> String {
    value_of(&format!("{name} that is allowed"))
}

impl ServerOfTheTests {
    pub fn requests_about_approvals(&self) -> Vec<String> {
        self.with(|kept| {
            kept.received
                .iter()
                .filter(|received| !is_of_a_look(&received.request))
                .map(Received::line)
                .collect()
        })
    }

    pub fn looks_for_permissions(&self) -> usize {
        self.with(|kept| {
            let line = format!("GET {}", kept.path_of_the_permissions());
            kept.lines("GET")
                .iter()
                .filter(|sent| **sent == line)
                .count()
        })
    }

    pub fn copies_that_were_read(&self) -> usize {
        self.with(|kept| {
            let start = format!("GET {}/", kept.path_of_the_permissions());
            kept.lines("GET")
                .iter()
                .filter(|sent| sent.starts_with(&start))
                .count()
        })
    }
}

impl ConnectedMac {
    pub fn key_that_is_allowed(&self, name: &str) -> KeyOfADevice {
        KeyOfADevice {
            password: Zeroizing::new(value_that_is_allowed(name)),
            ..key_from_a_device(name, &self.address_of_the_keys)
        }
    }

    pub fn may_use(&self, name: &str) {
        self.server.allow(self.key_that_is_allowed(name));
    }
}

impl FurtherAccount {
    pub fn allows(&self, name: &str) {
        self.server.allow(self.key(name));
    }
}
