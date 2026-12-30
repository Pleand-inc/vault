use crate::enclave;
use crate::keys::{keys_of, label_of, Key, Level};
use crate::parts::Parts;
use crate::places;
use crate::presence;
use crate::protocol::{AskedKeys, Names, Why};
use crate::record::By;
use crate::sealed;
use crate::vault_file::{self, Entry};
use ::vault_file::asked_keys::Importance;
use ::vault_file::sealed::Failure::NotOpened;
use std::collections::BTreeSet;
use std::fs;
use std::time::{Duration, SystemTime, SystemTimeError, UNIX_EPOCH};

pub struct Approval {
    name: String,
    environment: Option<String>,
    until: SystemTime,
}

pub enum Approvals {
    OfACode { until: SystemTime },
    OfPresences(Vec<Approval>),
}

pub struct Open {
    pub keys: Vec<Key>,
    pub until: SystemTime,
    pub approvals: Approvals,
}

fn why_of_a_presence(failure: &presence::Failure) -> Why {
    match failure {
        presence::Failure::Enclave(enclave::Failure::Refused) => Why::PresenceRefused,
        presence::Failure::NotUnwrapped(sealed::Failure(NotOpened(_))) => Why::PresenceStale,
        presence::Failure::Enclave(
            enclave::Failure::HelperNotStarted(_)
            | enclave::Failure::HelperNotAsked(_)
            | enclave::Failure::HelperNotWaitedFor(_)
            | enclave::Failure::HelperFailed(_)
            | enclave::Failure::ScreenLocked(_)
            | enclave::Failure::CiphertextNotOpened
            | enclave::Failure::AskNotWritten(_)
            | enclave::Failure::AnswerNotRead(_)
            | enclave::Failure::AnswerNotBase64(_)
            | enclave::Failure::KeyOfTheSecretNotDerived(_)
            | enclave::Failure::KeyOfTheSecretNotTaken(_),
        )
        | presence::Failure::NoRandomBytes(_)
        | presence::Failure::NotASecretKey(_)
        | presence::Failure::NotAPublicKey(_)
        | presence::Failure::KeyNotDerived(_)
        | presence::Failure::NotWrapped(_)
        | presence::Failure::NotUnwrapped(_)
        | presence::Failure::NotBase64(_)
        | presence::Failure::NotAVaultKey(_)
        | presence::Failure::NotWritten(_)
        | presence::Failure::NotRead(_)
        | presence::Failure::NotAPresenceFile(_)
        | presence::Failure::NotWrittenAsJson(_) => Why::Trouble {
            message: failure.to_string(),
        },
    }
}

fn why_of_a_vault(failure: &vault_file::Failure) -> Why {
    match failure {
        vault_file::Failure::DataNotOpened(sealed::Failure(NotOpened(_))) => Why::PresenceStale,
        vault_file::Failure::NotAVault(_)
        | vault_file::Failure::AnotherFormat(_)
        | vault_file::Failure::AnotherVersion(_)
        | vault_file::Failure::AnotherKdf(_)
        | vault_file::Failure::IterationsOutOfRange(_)
        | vault_file::Failure::NoPasswordAndNoPasskey
        | vault_file::Failure::NoRecoverySlot
        | vault_file::Failure::AnotherRecoveryKdf(_)
        | vault_file::Failure::SaltNotBase64(_)
        | vault_file::Failure::WrongPassword(_)
        | vault_file::Failure::NotARecoveryKey
        | vault_file::Failure::WrappingKeyNotDerived(_)
        | vault_file::Failure::WrongRecoveryKey(_)
        | vault_file::Failure::KeyOfAnotherLength(_)
        | vault_file::Failure::DataNotOpened(_)
        | vault_file::Failure::NotEntries(_) => Why::Trouble {
            message: failure.to_string(),
        },
    }
}

#[must_use]
pub fn why_of_the_minutes(failure: &places::Failure) -> Why {
    match failure {
        places::Failure::WindowOutOfRange(_)
        | places::Failure::ApprovalOutOfRange(_)
        | places::Failure::ApprovalNoWholeNumber
        | places::Failure::LoginOutOfRange => Why::WindowOutOfRange {
            message: failure.to_string(),
        },
        places::Failure::ConfigNotRead(_)
        | places::Failure::NotAConfig(_)
        | places::Failure::SettingsNotRead(_)
        | places::Failure::NotSettings(_) => Why::Trouble {
            message: failure.to_string(),
        },
    }
}

fn time_of_an_approval(parts: &Parts) -> Result<Duration, Why> {
    places::time_of_an_approval(&parts.places.settings_file)
        .map_err(|failure| why_of_the_minutes(&failure))
}

fn entries_by_a_presence(reason: &str, parts: &Parts) -> Result<Vec<Entry>, Why> {
    let text = fs::read_to_string(&parts.places.vault_file).map_err(|cause| Why::Trouble {
        message: format!("금고 파일을 읽지 못했습니다: {cause}"),
    })?;
    let vault = vault_file::read(&text).map_err(|failure| why_of_a_vault(&failure))?;
    let enrolled = presence::read(&parts.places.presence_file)
        .map_err(|failure| why_of_a_presence(&failure))?
        .filter(|file| file.vault_id == vault.id())
        .ok_or(Why::NotEnrolled)?;
    let key = presence::unwrap(&enrolled, parts.enclave.as_ref(), reason)
        .map_err(|failure| why_of_a_presence(&failure))?;
    vault
        .entries(&key)
        .map_err(|failure| why_of_a_vault(&failure))
}

fn approval_of(key: &Key, until: SystemTime) -> Approval {
    Approval {
        name: key.name.clone(),
        environment: key.environment.clone(),
        until,
    }
}

pub fn opened_by_a_presence(names: &Names, parts: &Parts) -> Result<(Open, Option<Approval>), Why> {
    let window = places::window(&parts.places.settings_file)
        .map_err(|failure| why_of_the_minutes(&failure))?;
    let time_of_an_approval = time_of_an_approval(parts)?;
    let reason = format!(
        "{} 키를 쓰려고 금고의 키를 엽니다",
        names.label_of_the_first()
    );
    let entries = entries_by_a_presence(&reason, parts)?;
    let importance = Importance::of_the_six_types();
    let given_at = (parts.clock)();
    let open = Open {
        keys: keys_of(entries, &importance),
        until: given_at + window,
        approvals: Approvals::OfPresences(Vec::new()),
    };
    let approval = open
        .the_one_key(&names.name, names.environment.as_deref())
        .ok()
        .filter(|key| key.level == Level::Asked)
        .map(|key| approval_of(&key, given_at + time_of_an_approval));
    Ok((open, approval))
}

#[must_use]
pub fn is_of_the_address_and_the_scheme_of(key: &Key, first: &Key) -> bool {
    key.host == first.host && key.path == first.path && key.scheme == first.scheme
}

impl Approvals {
    fn until_when_the_key_is_approved(&self, key: &Key, now: SystemTime) -> Option<SystemTime> {
        let until = match self {
            Self::OfACode { until } => Some(*until),
            Self::OfPresences(approvals) => approvals
                .iter()
                .filter(|approval| {
                    approval.name == key.name && approval.environment == key.environment
                })
                .map(|approval| approval.until)
                .max(),
        };
        until.filter(|until| now < *until)
    }

    pub fn add(&mut self, approval: Approval) {
        match self {
            Self::OfACode { .. } => {}
            Self::OfPresences(approvals) => {
                approvals.retain(|before| {
                    before.name != approval.name || before.environment != approval.environment
                });
                approvals.push(approval);
            }
        }
    }
}

fn environments_of(keys: &[&Key]) -> Vec<String> {
    keys.iter()
        .filter_map(|key| key.environment.clone())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}

pub fn unix_time_of(moment: SystemTime) -> Result<u64, SystemTimeError> {
    moment
        .duration_since(UNIX_EPOCH)
        .map(|since| since.as_secs())
}

impl Open {
    pub fn the_one_key(&self, name: &str, environment: Option<&str>) -> Result<Key, Why> {
        let of_the_name: Vec<&Key> = self.keys.iter().filter(|key| key.name == name).collect();
        let named: Vec<&Key> = of_the_name
            .iter()
            .copied()
            .filter(|key| key.environment.as_deref() == environment)
            .collect();
        match named.as_slice() {
            [] if of_the_name.is_empty() => Err(Why::NoKey {
                name: name.to_owned(),
            }),
            [] => Err(Why::NoKeyForTheEnvironment {
                name: name.to_owned(),
                environment: environment.map(str::to_owned),
                environments: environments_of(&of_the_name),
                has_one_without: of_the_name.iter().any(|key| key.environment.is_none()),
            }),
            [key] => Ok((*key).clone()),
            [_, _, ..] => Err(Why::TwoKeys {
                name: name.to_owned(),
            }),
        }
    }

    #[must_use]
    pub fn end_of_the_approval_of(&self, key: &Key, now: SystemTime) -> Option<SystemTime> {
        self.approvals.until_when_the_key_is_approved(key, now)
    }

    #[must_use]
    pub fn gives_without_a_person(&self, key: &Key, now: SystemTime) -> bool {
        match key.level {
            Level::Open => true,
            Level::Asked => self.end_of_the_approval_of(key, now).is_some(),
        }
    }

    #[must_use]
    pub fn way_of(&self, level: Level) -> By {
        match (&self.approvals, level) {
            (Approvals::OfACode { .. }, _) => By::Code,
            (Approvals::OfPresences(_), Level::Asked) => By::Presence,
            (Approvals::OfPresences(_), Level::Open) => By::Window,
        }
    }

    pub fn until_when_the_key_is_approved(
        &mut self,
        key: &Key,
        parts: &Parts,
    ) -> Result<SystemTime, Why> {
        let approved = self
            .approvals
            .until_when_the_key_is_approved(key, (parts.clock)());
        if let Some(until) = approved {
            return Ok(until);
        }
        let time_of_an_approval = time_of_an_approval(parts)?;
        let label = label_of(&key.name, key.environment.as_deref());
        match self.approvals {
            Approvals::OfACode { .. } => Err(Why::NewCodeNeeded { name: label }),
            Approvals::OfPresences(_) => {
                entries_by_a_presence(&format!("{label} 키를 쓰는 것을 승인합니다"), parts)?;
                let until = (parts.clock)() + time_of_an_approval;
                self.approvals.add(approval_of(key, until));
                Ok(until)
            }
        }
    }

    pub fn unix_time_of_its_end(&self) -> Result<u64, SystemTimeError> {
        unix_time_of(self.until)
    }

    pub fn asked_keys_of_a_code(
        &self,
        now: SystemTime,
    ) -> Result<Option<AskedKeys>, SystemTimeError> {
        let Approvals::OfACode { until } = self.approvals else {
            return Ok(None);
        };
        if self.keys.iter().all(|key| key.level == Level::Open) {
            return Ok(None);
        }
        if now >= until {
            return Ok(Some(AskedKeys::Closed));
        }
        let unix_time = unix_time_of(until.min(self.until))?;
        Ok(Some(AskedKeys::OpenUntil { unix_time }))
    }
}
