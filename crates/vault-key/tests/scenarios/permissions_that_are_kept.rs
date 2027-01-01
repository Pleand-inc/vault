#![cfg(test)]

use crate::asking_device::AskingDevice;
use crate::server_of_approvals::{
    bytes_sealed, key_agreed_with, new_pair, Kept, Recorded, Reply, ServerOfTheTests,
};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use vault_key::keys_of_a_device::KeyOfADevice;

const NAME_OF_A_COPY: &str = "pleand-vault/allowed-key/v1";
const NAME_OF_A_DESCRIPTION: &str = "pleand-vault/allowed-key/description/v1";

#[derive(Clone)]
pub struct Permission {
    pub id: String,
    pub entry: String,
    pub version: u64,
    pub description: Vec<u8>,
    pub sealed_key: Vec<u8>,
}

impl Permission {
    fn in_the_list(&self) -> String {
        format!(
            r#"{{"id":"{}","entry":"{}","version":{},"allowedAt":"2026-12-31T00:00:00Z","description":"{}"}}"#,
            self.id,
            self.entry,
            self.version,
            URL_SAFE_NO_PAD.encode(&self.description)
        )
    }

    pub fn with_its_copy(&self) -> String {
        let listed = self.in_the_list();
        format!(
            r#"{},"sealedKey":"{}"}}"#,
            listed.strip_suffix('}').unwrap(),
            URL_SAFE_NO_PAD.encode(&self.sealed_key)
        )
    }
}

pub fn plaintext_of(key: &KeyOfADevice) -> String {
    serde_json::to_string(key).unwrap()
}

impl AskingDevice {
    pub fn described(&self, key: &KeyOfADevice, of: (&str, &str, u64)) -> Vec<u8> {
        let (id, entry, version) = of;
        let bound = [
            NAME_OF_A_DESCRIPTION,
            &self.person,
            &self.device,
            id,
            entry,
            &version.to_string(),
        ]
        .join("\n");
        let plaintext = format!(
            r#"{{"name":"{}","environment":{}}}"#,
            key.name,
            serde_json::to_string(&key.environment).unwrap()
        );
        let sealed = bytes_sealed(
            &self.bytes_of_the_key_of_the_questions(),
            plaintext.as_bytes(),
            bound.as_bytes(),
        );
        [&[1], sealed.as_slice()].concat()
    }

    pub fn copied(&self, plaintext: &str, of: (&str, &str, u64)) -> Vec<u8> {
        let (id, entry, version) = of;
        let (ephemeral, peer) = new_pair();
        let asking = STANDARD.decode(&self.encryption_public_key).unwrap();
        let name = [NAME_OF_A_COPY, id, entry, &version.to_string()].join("\n");
        let salt = self.bytes_of_the_key_of_the_questions();
        let key = key_agreed_with(&asking, &ephemeral, (&salt, &name));
        [
            &[1],
            peer.as_slice(),
            &bytes_sealed(&key, plaintext.as_bytes(), b""),
        ]
        .concat()
    }

    pub fn permission_of(&self, key: &KeyOfADevice, of: (&str, &str, u64)) -> Permission {
        let (id, entry, version) = of;
        Permission {
            id: id.to_owned(),
            entry: entry.to_owned(),
            version,
            description: self.described(key, of),
            sealed_key: self.copied(&plaintext_of(key), of),
        }
    }
}

impl Kept {
    pub fn path_of_the_permissions(&self) -> String {
        format!("/api/asking-devices/{}/allowed-keys", self.device.device)
    }

    pub fn allow(&mut self, key: &KeyOfADevice) {
        let number = self.allowed.len();
        let id = format!("aaaaaaaa-0000-4000-8000-{number:012}");
        let entry = format!("eeeeeeee-0000-4000-8000-{number:012}");
        let permission = self.device.permission_of(key, (&id, &entry, 1));
        self.allowed.push(permission);
    }

    pub fn reply_about_the_permissions(&self, request: &Recorded) -> Option<Reply> {
        let after = request
            .target
            .strip_prefix(&self.path_of_the_permissions())?;
        if request.method != "GET" {
            return None;
        }
        if after.is_empty() {
            let listed: Vec<String> = self.allowed.iter().map(Permission::in_the_list).collect();
            return Some(Reply::of(
                200,
                &format!(r#"{{"value":[{}]}}"#, listed.join(",")),
            ));
        }
        let asked = after.strip_prefix('/')?;
        self.allowed
            .iter()
            .find(|permission| permission.id == asked)
            .map(|permission| Reply::of(200, &permission.with_its_copy()))
    }
}

pub fn is_of_a_look(request: &Recorded) -> bool {
    request.target.starts_with("/api/asking-devices/")
}

impl ServerOfTheTests {
    pub fn allow(&self, key: KeyOfADevice) {
        self.with(move |kept| kept.allow(&key));
    }
}
