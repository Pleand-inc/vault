use crate::added_keys::{Allowed, OpenedAddedKey};
use crate::answer_of_a_device::ciphertext_for_the_asking_device;
use crate::approvals::{Approvals, EndOfALook, SigningDevice};
use crate::asking_a_device::{Asker, Ending, Failure};
use crate::asking_keys::{AskingKey, Ciphertext};
use crate::connection::{self, key_of_the_questions, ConnectedAccount, KeyOfTheQuestions};
use crate::enclave;
use crate::keys::Level;
use crate::keys_of_a_device::KeyOfADevice;
use crate::question::NamedKey;
use crate::sealed::{self, Sealed};
use ::vault_file::sealed::IV_BYTES;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::Deserialize;
use zeroize::Zeroizing;

const VERSION_OF_THE_LAYOUT: [u8; 1] = [1];
const NAME_OF_A_COPY: &str = "pleand-vault/allowed-key/v1";
const NAME_OF_A_DESCRIPTION: &str = "pleand-vault/allowed-key/description/v1";

#[derive(Deserialize)]
struct Permission {
    id: String,
    entry: String,
    version: u64,
    description: String,
}

#[derive(Deserialize)]
struct Permissions {
    value: Vec<Permission>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SealedCopy {
    entry: String,
    version: u64,
    sealed_key: String,
}

struct Described {
    id: String,
    key: NamedKey,
}

pub enum Look {
    Found(Vec<OpenedAddedKey>),
    DeviceEnded,
}

impl Permission {
    fn described_with(&self, key: &KeyOfTheQuestions) -> Option<Described> {
        let bytes = URL_SAFE_NO_PAD.decode(&self.description).ok()?;
        let (version, after_the_version) = bytes.split_first_chunk()?;
        let (iv, ciphertext) = after_the_version.split_first_chunk::<IV_BYTES>()?;
        if *version != VERSION_OF_THE_LAYOUT {
            return None;
        }
        let sealed = Sealed {
            iv: STANDARD.encode(iv),
            ct: STANDARD.encode(ciphertext),
        };
        let bound = [
            NAME_OF_A_DESCRIPTION,
            &key.person,
            &key.device,
            &self.id,
            &self.entry,
            &self.version.to_string(),
        ]
        .join("\n");
        let opened = sealed::open(&key.bytes, &sealed, &bound).ok()?;
        Some(Described {
            id: self.id.clone(),
            key: serde_json::from_slice(&opened).ok()?,
        })
    }
}

impl SealedCopy {
    fn ciphertext(&self, id: &str, opened_with: (&AskingKey, &[u8])) -> Option<Ciphertext> {
        let name = [NAME_OF_A_COPY, id, &self.entry, &self.version.to_string()].join("\n");
        ciphertext_for_the_asking_device(&self.sealed_key, &name, opened_with)
    }
}

fn the_one_permission_for(asked: &NamedKey, described: &[Described]) -> Option<String> {
    let mut of_the_name = described.iter().filter(|described| described.key == *asked);
    let first = of_the_name.next()?;
    of_the_name.next().is_none().then(|| first.id.clone())
}

fn key_in_the_copy(
    opened: &[u8],
    asked: &NamedKey,
    account: Option<&String>,
) -> Option<OpenedAddedKey> {
    let key: KeyOfADevice = serde_json::from_slice(opened).ok()?;
    let may_be_used = asked.names(&key) && key.level == Level::Open && key.as_a_key().is_some();
    may_be_used.then(|| OpenedAddedKey {
        name: key.name,
        environment: key.environment,
        scheme: key.scheme,
        address: key.url,
        access_key_id: key.username.unwrap_or_default(),
        unix_time_of_its_end: None,
        allowed: Some(Allowed {
            account: account.cloned(),
        }),
        value: key.password,
    })
}

impl Asker {
    fn opened_copy(
        &self,
        (approvals, id): (&mut Approvals, &str),
        opened_with: (&AskingKey, &[u8]),
    ) -> Result<Option<Zeroizing<Vec<u8>>>, EndOfALook> {
        let copy: Option<SealedCopy> =
            approvals.allowed_key(id, (self.clock.as_ref(), &|| true))?;
        let Some(ciphertext) = copy.and_then(|copy| copy.ciphertext(id, opened_with)) else {
            return Ok(None);
        };
        match self.helper.opened(&ciphertext) {
            Ok(opened) => Ok(Some(opened)),
            Err(enclave::Failure::ScreenLocked(_)) => Err(EndOfALook::ScreenLocked),
            Err(_another_failure) => Ok(None),
        }
    }

    fn found_in(
        &self,
        account: &ConnectedAccount,
        (key, asked): (&KeyOfTheQuestions, &[NamedKey]),
    ) -> Result<Vec<OpenedAddedKey>, EndOfALook> {
        let connection = &account.connection;
        let device = SigningDevice::of(connection, self.helper.clone(), self.sender.clone());
        let mut approvals = Approvals::of(device);
        let permissions: Option<Permissions> =
            approvals.allowed_keys((self.clock.as_ref(), &|| true))?;
        let described: Vec<Described> = permissions
            .map_or_else(Vec::new, |permissions| permissions.value)
            .iter()
            .filter_map(|permission| permission.described_with(key))
            .collect();
        let opened_with = (&connection.keys.encryption, key.bytes.as_slice());
        let mut found = Vec::new();
        for asked in asked {
            if let Some(id) = the_one_permission_for(asked, &described) {
                let opened = self.opened_copy((&mut approvals, &id), opened_with)?;
                found.extend(opened.and_then(|opened| {
                    key_in_the_copy(&opened, asked, connection.account.as_ref())
                }));
            }
        }
        Ok(found)
    }

    pub fn allowed_keys_of(
        &self,
        account: &ConnectedAccount,
        asked: &[NamedKey],
    ) -> Result<Look, Failure> {
        let key = match key_of_the_questions(&account.connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Err(Failure::Ended(Ending::ScreenLocked));
            }
            Err(_another_failure) => return Ok(Look::Found(Vec::new())),
        };
        match self.found_in(account, (&key, asked)) {
            Ok(found) => Ok(Look::Found(found)),
            Err(EndOfALook::ScreenLocked) => Err(Failure::Ended(Ending::ScreenLocked)),
            Err(EndOfALook::DeviceNotRecognized) => {
                self.take_away(account)?;
                Ok(Look::DeviceEnded)
            }
        }
    }
}
