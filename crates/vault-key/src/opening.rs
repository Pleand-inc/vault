use crate::connection;
use crate::enclave;
use crate::keys::{label_of, Key};
use crate::open::{EndOfAnApproval, Open, Way};
use crate::parts::Parts;
use crate::places;
use crate::presence;
use crate::protocol::{Names, Why};
use crate::sealed;
use crate::times::{settings_for, times_of_the_settings_file, Times};
use crate::vault_file::{self, Entry};
use ::vault_file::sealed::Failure::NotOpened;
use ::vault_file::settings_of_the_keys::{SettingsOfTheOwners, TimeOfAnImportantKey};
use std::fs;

struct OpenedVault {
    entries: Vec<Entry>,
    owners: Option<SettingsOfTheOwners>,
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

fn vault_by_a_presence(reason: &str, parts: &Parts) -> Result<OpenedVault, Why> {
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
    let of_the_first_account = &parts.places.of_the_first_account;
    Ok(OpenedVault {
        entries: vault
            .entries(&key)
            .map_err(|failure| why_of_a_vault(&failure))?,
        owners: connection::settings_that_count(of_the_first_account, (vault.id(), &key)).map_err(
            |failure| Why::Trouble {
                message: failure.to_string(),
            },
        )?,
    })
}

pub fn opened_by_a_presence(names: &Names, parts: &Parts) -> Result<Open, Why> {
    let of_the_settings_file = times_of_the_settings_file(&parts.places)
        .map_err(|failure| why_of_the_minutes(&failure))?;
    let reason = format!(
        "{} 키를 쓰려고 금고의 키를 엽니다",
        names.label_of_the_first()
    );
    let vault = vault_by_a_presence(&reason, parts)?;
    let times = Times::of(of_the_settings_file, vault.owners);
    let given_at = (parts.clock)();
    let mut open = Open::new(vault.entries, &times, (given_at, Way::ByAPresence));
    open.note_the_approval_of_the_opening(names, (&times, given_at));
    Ok(open)
}

pub fn approval_by_a_person(
    open: &mut Open,
    key: &Key,
    parts: &Parts,
) -> Result<EndOfAnApproval, Why> {
    if let Some(until) = open.end_of(key, (parts.clock)()) {
        return Ok(EndOfAnApproval::At(until));
    }
    let time_of_the_settings_file = places::time_of_an_approval(&parts.places.settings_file)
        .map_err(|failure| why_of_the_minutes(&failure))?;
    let label = label_of(&key.name, key.environment.as_deref());
    if open.needs_a_new_code() {
        return Err(Why::NewCodeNeeded { name: label });
    }
    let vault = vault_by_a_presence(&format!("{label} 키를 쓰는 것을 승인합니다"), parts)?;
    let time = match &vault.owners {
        Some(owners) => {
            let as_it_was_read = open.as_it_was_read(key).ok_or(Why::KeysNotOpen)?;
            let time = settings_for(as_it_was_read, owners).important;
            open.give_each_key_its_own_end();
            time
        }
        None => TimeOfAnImportantKey::For(time_of_the_settings_file),
    };
    Ok(open.approve(key, (time, (parts.clock)())))
}

#[must_use]
pub fn is_of_the_address_and_the_scheme_of(key: &Key, first: &Key) -> bool {
    key.host == first.host && key.path == first.path && key.scheme == first.scheme
}
