use crate::added_keys::{
    Allowed, OpenedAddedKey, MOST_BYTES_OF_A_VALUE, NAME_OF_THE_SCHEME_OF_A_VALUE,
};
use crate::answer_of_a_device::ciphertext_for_the_asking_device;
use crate::approvals::{AnswerToALook, Approvals, EndOfALook, SigningDevice};
use crate::asking_a_device::{Asker, Ending, Failure, Fault};
use crate::asking_keys::{AskingKey, Ciphertext};
use crate::connection::{
    self, key_of_the_questions, ConnectedAccount, Connection, KeyOfTheQuestions,
};
use crate::enclave;
use crate::kept_copies::{self, KeptCopy, Permission, SealedCopy};
use crate::keys::Level;
use crate::keys_of_a_device::KeyOfADevice;
use crate::open::unix_time_of;
use crate::question::NamedKey;
use crate::sealed::{self, Sealed};
use ::vault_file::keys::KIND_OF_A_KEY;
use ::vault_file::sealed::IV_BYTES;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::Deserialize;

const VERSION_OF_THE_LAYOUT: [u8; 1] = [1];
const NAME_OF_A_COPY: &str = "pleand-vault/allowed-key/v1";
const NAME_OF_A_DESCRIPTION: &str = "pleand-vault/allowed-key/description/v1";

#[derive(Deserialize)]
struct Permissions {
    value: Vec<Permission>,
}

struct Described {
    permission: Permission,
    key: NamedKey,
}

#[derive(Default)]
pub struct FoundKeys {
    pub keys: Vec<OpenedAddedKey>,
    pub of_kept_copies: Vec<NamedKey>,
    pub server_was_away: bool,
}

pub enum Look {
    Found(FoundKeys),
    DeviceEnded,
}

#[derive(Default)]
pub struct NamesOfAnAccount {
    pub keys: Vec<NamedKey>,
    pub server_was_away: bool,
}

pub enum LookForNames {
    Found(NamesOfAnAccount),
    DeviceEnded,
    ScreenLocked,
}

struct Told {
    permissions: Vec<Described>,
    taken: Vec<SealedCopy>,
    not_given: Vec<String>,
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
            permission: self.clone(),
            key: serde_json::from_slice(&opened).ok()?,
        })
    }
}

impl SealedCopy {
    fn ciphertext(&self, opened_with: (&AskingKey, &[u8])) -> Option<Ciphertext> {
        let Permission {
            id, entry, version, ..
        } = &self.permission;
        let name = [NAME_OF_A_COPY, id, entry, &version.to_string()].join("\n");
        ciphertext_for_the_asking_device(&self.sealed_key, &name, opened_with)
    }
}

impl Told {
    fn keeps(&self, kept: &Permission) -> bool {
        let is_listed_alone = self.permissions.iter().any(|described| {
            described.permission.is_the_same_as(kept)
                && the_one_permission_for(&described.key, &self.permissions).is_some()
        });
        let is_replaced = self.taken.iter().any(|copy| copy.permission.id == kept.id);
        is_listed_alone && !is_replaced && !self.not_given.contains(&kept.id)
    }

    fn kept_after_it(mut self, before: Vec<KeptCopy>, unix_time_of_the_look: u64) -> Vec<KeptCopy> {
        let kept: Vec<SealedCopy> = before
            .into_iter()
            .map(|kept| kept.copy)
            .filter(|copy| self.keeps(&copy.permission))
            .collect();
        self.taken.extend(kept);
        self.taken
            .into_iter()
            .map(|copy| KeptCopy {
                copy,
                unix_time_of_the_look,
            })
            .collect()
    }
}

fn the_one_permission_for(asked: &NamedKey, described: &[Described]) -> Option<Permission> {
    let mut of_the_name = described.iter().filter(|described| described.key == *asked);
    let first = of_the_name.next()?;
    of_the_name
        .next()
        .is_none()
        .then(|| first.permission.clone())
}

fn copy_of_the(permission: &Permission, kept: &[KeptCopy]) -> Option<SealedCopy> {
    kept.iter()
        .find(|kept| kept.copy.permission.is_the_same_as(permission))
        .map(|kept| kept.copy.clone())
}

fn is_a_value_of_a_variable(value: &str) -> bool {
    !value.is_empty() && value.len() <= MOST_BYTES_OF_A_VALUE && !value.contains('\0')
}

fn is_a_value(key: &KeyOfADevice) -> bool {
    let has_no_user_name = key.username.as_deref().unwrap_or_default().is_empty();
    key.kind == KIND_OF_A_KEY
        && key.scheme == NAME_OF_THE_SCHEME_OF_A_VALUE
        && key.url.is_empty()
        && has_no_user_name
        && is_a_value_of_a_variable(&key.password)
}

fn key_in_the_copy(
    opened: &[u8],
    asked: &NamedKey,
    account: Option<&String>,
) -> Option<OpenedAddedKey> {
    let key: KeyOfADevice = serde_json::from_slice(opened).ok()?;
    let is_of_the_form = is_a_value(&key) || key.as_a_key().is_some();
    let may_be_used = asked.names(&key) && key.level == Level::Open && is_of_the_form;
    may_be_used.then(|| OpenedAddedKey {
        name: key.name,
        environment: key.environment,
        scheme: key.scheme,
        address: key.url,
        access_key_id: key.username.unwrap_or_default(),
        unix_time_of_its_end: None,
        allowed: Some(Allowed {
            account: account.cloned(),
            given_now_by: None,
        }),
        value: key.password,
    })
}

impl FoundKeys {
    fn add_the_kept(&mut self, key: Option<OpenedAddedKey>, asked: &NamedKey) {
        if let Some(key) = key {
            self.keys.push(key);
            self.of_kept_copies.push(asked.clone());
        }
    }
}

impl Asker {
    fn names_in(
        &self,
        account: &ConnectedAccount,
        (key, unix_time): (&KeyOfTheQuestions, u64),
    ) -> Result<NamesOfAnAccount, EndOfALook> {
        let device = SigningDevice::of(
            &account.connection,
            self.helper.clone(),
            self.sender.clone(),
        );
        let answer: AnswerToALook<Permissions> =
            Approvals::of(device).allowed_keys((self.clock.as_ref(), &|| true))?;
        let (permissions, server_was_away) = match answer {
            AnswerToALook::Found(permissions) => (permissions.value, false),
            AnswerToALook::OfNoUse => (Vec::new(), false),
            AnswerToALook::ServerAway => {
                let places = self.places.of_the_account(account.further.as_ref());
                let serving = kept_copies::of_the_account(&places, key)
                    .into_iter()
                    .filter(|kept| kept.serves_at(unix_time))
                    .map(|kept| kept.copy.permission)
                    .collect();
                (serving, true)
            }
        };
        let described: Vec<Described> = permissions
            .iter()
            .filter_map(|permission| permission.described_with(key))
            .collect();
        Ok(NamesOfAnAccount {
            keys: described
                .iter()
                .filter(|one| the_one_permission_for(&one.key, &described).is_some())
                .map(|one| one.key.clone())
                .collect(),
            server_was_away,
        })
    }

    pub fn names_allowed_by(
        &self,
        account: &ConnectedAccount,
    ) -> Result<LookForNames, connection::Failure> {
        let Ok(unix_time) = unix_time_of((self.clock)()) else {
            return Ok(LookForNames::Found(NamesOfAnAccount::default()));
        };
        let key = match key_of_the_questions(&account.connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Ok(LookForNames::ScreenLocked);
            }
            Err(_another_failure) => {
                return Ok(LookForNames::Found(NamesOfAnAccount::default()));
            }
        };
        match self.names_in(account, (&key, unix_time)) {
            Ok(names) => Ok(LookForNames::Found(names)),
            Err(EndOfALook::ScreenLocked) => Ok(LookForNames::ScreenLocked),
            Err(EndOfALook::DeviceNotRecognized) => {
                let places = self.places.of_the_account(account.further.as_ref());
                connection::take_away_that_of(&account.connection.device, &places)?;
                Ok(LookForNames::DeviceEnded)
            }
        }
    }

    fn key_in(
        &self,
        copy: &SealedCopy,
        (connection, key, asked): (&Connection, &KeyOfTheQuestions, &NamedKey),
    ) -> Result<Option<OpenedAddedKey>, EndOfALook> {
        let opened_with = (&connection.keys.encryption, key.bytes.as_slice());
        let Some(ciphertext) = copy.ciphertext(opened_with) else {
            return Ok(None);
        };
        match self.helper.opened(&ciphertext) {
            Ok(opened) => Ok(key_in_the_copy(&opened, asked, connection.account.as_ref())),
            Err(enclave::Failure::ScreenLocked(_)) => Err(EndOfALook::ScreenLocked),
            Err(_another_failure) => Ok(None),
        }
    }

    fn found_among(
        &self,
        kept: &[KeptCopy],
        (connection, key, asked): (&Connection, &KeyOfTheQuestions, &[NamedKey]),
    ) -> Result<FoundKeys, EndOfALook> {
        let described: Vec<Described> = kept
            .iter()
            .filter_map(|kept| kept.copy.permission.described_with(key))
            .collect();
        let mut found = FoundKeys::default();
        for asked in asked {
            let copy = the_one_permission_for(asked, &described)
                .and_then(|permission| copy_of_the(&permission, kept));
            if let Some(copy) = copy {
                found.add_the_kept(self.key_in(&copy, (connection, key, asked))?, asked);
            }
        }
        Ok(found)
    }

    fn found_in_the_list(
        &self,
        (approvals, permissions): (&mut Approvals, &[Permission]),
        (connection, key, asked, kept): (&Connection, &KeyOfTheQuestions, &[NamedKey], &[KeptCopy]),
    ) -> Result<(FoundKeys, Told), EndOfALook> {
        let mut found = FoundKeys::default();
        let mut told = Told {
            permissions: permissions
                .iter()
                .filter_map(|permission| permission.described_with(key))
                .collect(),
            taken: Vec::new(),
            not_given: Vec::new(),
        };
        for asked in asked {
            let Some(permission) = the_one_permission_for(asked, &told.permissions) else {
                continue;
            };
            let around = (connection, key, asked);
            let answer: AnswerToALook<SealedCopy> =
                approvals.allowed_key(&permission.id, (self.clock.as_ref(), &|| true))?;
            match answer {
                AnswerToALook::Found(copy) if copy.permission.id == permission.id => {
                    match self.key_in(&copy, around)? {
                        Some(mut key) => {
                            if let Some(allowed) = &mut key.allowed {
                                allowed.given_now_by = Some(permission.id);
                            }
                            found.keys.push(key);
                            told.taken.push(copy);
                        }
                        None => told.not_given.push(permission.id),
                    }
                }
                AnswerToALook::Found(_) | AnswerToALook::OfNoUse => {
                    told.not_given.push(permission.id);
                }
                AnswerToALook::ServerAway => {
                    found.server_was_away = true;
                    if let Some(copy) = copy_of_the(&permission, kept) {
                        found.add_the_kept(self.key_in(&copy, around)?, asked);
                    }
                }
            }
        }
        Ok((found, told))
    }

    fn found_in(
        &self,
        account: &ConnectedAccount,
        (key, asked, unix_time): (&KeyOfTheQuestions, &[NamedKey], u64),
    ) -> Result<(FoundKeys, Option<Told>), EndOfALook> {
        let connection = &account.connection;
        let places = self.places.of_the_account(account.further.as_ref());
        let mut kept = kept_copies::of_the_account(&places, key);
        let device = SigningDevice::of(connection, self.helper.clone(), self.sender.clone());
        let mut approvals = Approvals::of(device);
        let answer: AnswerToALook<Permissions> =
            approvals.allowed_keys((self.clock.as_ref(), &|| true))?;
        match answer {
            AnswerToALook::Found(permissions) => self
                .found_in_the_list(
                    (&mut approvals, &permissions.value),
                    (connection, key, asked, &kept),
                )
                .map(|(found, told)| (found, Some(told))),
            AnswerToALook::OfNoUse => Ok((FoundKeys::default(), None)),
            AnswerToALook::ServerAway => {
                kept.retain(|kept| kept.serves_at(unix_time));
                let mut found = self.found_among(&kept, (connection, key, asked))?;
                found.server_was_away = true;
                Ok((found, None))
            }
        }
    }

    pub fn allowed_keys_of(
        &self,
        account: &ConnectedAccount,
        asked: &[NamedKey],
    ) -> Result<Look, Failure> {
        let Ok(unix_time) = unix_time_of((self.clock)()) else {
            return Ok(Look::Found(FoundKeys::default()));
        };
        let key = match key_of_the_questions(&account.connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Err(Failure::Ended(Ending::ScreenLocked));
            }
            Err(_another_failure) => return Ok(Look::Found(FoundKeys::default())),
        };
        match self.found_in(account, (&key, asked, unix_time)) {
            Ok((found, told)) => {
                if let Some(told) = told {
                    let places = self.places.of_the_account(account.further.as_ref());
                    kept_copies::keep(&places, &key, |before| {
                        told.kept_after_it(before, unix_time)
                    })
                    .map_err(Fault::Connection)?;
                }
                Ok(Look::Found(found))
            }
            Err(EndOfALook::ScreenLocked) => Err(Failure::Ended(Ending::ScreenLocked)),
            Err(EndOfALook::DeviceNotRecognized) => {
                self.take_away(account)?;
                Ok(Look::DeviceEnded)
            }
        }
    }
}
