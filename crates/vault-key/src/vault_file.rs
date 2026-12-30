use crate::sealed::{self, Sealed};
use ::vault_file::purpose::{FORMAT, VERSION};
use ::vault_file::slots::{self, PasswordSlot, RecoverySlot};
use ::vault_file::unlocking;
pub use ::vault_file::unlocking::{VaultKey, KEY_BYTES};
use serde::de::IgnoredAny;
use serde::Deserialize;
use std::fmt;
use zeroize::Zeroizing;

#[derive(Debug)]
pub enum Failure {
    NotAVault(serde_json::Error),
    AnotherFormat(String),
    AnotherVersion(u32),
    AnotherKdf(String),
    IterationsOutOfRange(u32),
    NoPasswordAndNoPasskey,
    NoRecoverySlot,
    AnotherRecoveryKdf(String),
    SaltNotBase64(base64::DecodeError),
    WrongPassword(sealed::Failure),
    NotARecoveryKey,
    WrappingKeyNotDerived(hkdf::InvalidLength),
    WrongRecoveryKey(sealed::Failure),
    KeyOfAnotherLength(usize),
    DataNotOpened(sealed::Failure),
    NotEntries(serde_json::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotAVault(cause) => write!(formatter, "금고 파일이 아닙니다: {cause}"),
            Self::AnotherFormat(format) => {
                write!(formatter, "금고 파일이 아닙니다. 형식이 {format} 입니다")
            }
            Self::AnotherVersion(version) => {
                write!(formatter, "지원하지 않는 금고 버전입니다: {version}")
            }
            Self::AnotherKdf(kdf) => {
                write!(
                    formatter,
                    "지원하지 않는 비밀번호 키 유도 방식입니다: {kdf}"
                )
            }
            Self::IterationsOutOfRange(iterations) => write!(
                formatter,
                "비밀번호 키 유도 횟수 {iterations} 이 허용 범위를 벗어났습니다"
            ),
            Self::NoPasswordAndNoPasskey => {
                formatter.write_str("금고 파일에 마스터 비밀번호도 패스키도 없습니다")
            }
            Self::NoRecoverySlot => formatter.write_str("금고 파일에 복구 키가 없습니다"),
            Self::AnotherRecoveryKdf(kdf) => {
                write!(formatter, "지원하지 않는 복구 키 유도 방식입니다: {kdf}")
            }
            Self::SaltNotBase64(cause) => {
                write!(formatter, "금고 파일의 salt 를 읽지 못했습니다: {cause}")
            }
            Self::WrongPassword(_) => formatter.write_str("마스터 비밀번호가 맞지 않습니다"),
            Self::NotARecoveryKey => {
                formatter.write_str("복구 키 형식이 올바르지 않습니다 (XXXX-XXXX-… 8묶음, 32글자)")
            }
            Self::WrappingKeyNotDerived(cause) => {
                write!(formatter, "복구 키에서 키를 만들지 못했습니다: {cause}")
            }
            Self::WrongRecoveryKey(_) => formatter.write_str("복구 키가 맞지 않습니다"),
            Self::KeyOfAnotherLength(length) => {
                write!(
                    formatter,
                    "금고 키가 {KEY_BYTES}바이트가 아니라 {length}바이트입니다"
                )
            }
            Self::DataNotOpened(cause) => {
                write!(formatter, "금고 데이터가 열리지 않았습니다: {cause}")
            }
            Self::NotEntries(cause) => {
                write!(formatter, "금고 데이터가 항목 목록이 아닙니다: {cause}")
            }
        }
    }
}

impl From<slots::Failure> for Failure {
    fn from(failure: slots::Failure) -> Self {
        match failure {
            slots::Failure::AnotherPasswordKdf(kdf) => Self::AnotherKdf(kdf),
            slots::Failure::IterationsOutOfRange(iterations) => {
                Self::IterationsOutOfRange(iterations)
            }
            slots::Failure::AnotherRecoveryKdf(kdf) => Self::AnotherRecoveryKdf(kdf),
        }
    }
}

impl From<unlocking::Failure> for Failure {
    fn from(failure: unlocking::Failure) -> Self {
        match failure {
            unlocking::Failure::SaltNotBase64(cause) => Self::SaltNotBase64(cause),
            unlocking::Failure::WrongPassword(cause) => Self::WrongPassword(sealed::Failure(cause)),
            unlocking::Failure::NotARecoveryKey => Self::NotARecoveryKey,
            unlocking::Failure::WrappingKeyNotDerived(cause) => Self::WrappingKeyNotDerived(cause),
            unlocking::Failure::WrongRecoveryKey(cause) => {
                Self::WrongRecoveryKey(sealed::Failure(cause))
            }
            unlocking::Failure::KeyOfAnotherLength(length) => Self::KeyOfAnotherLength(length),
        }
    }
}

#[derive(Deserialize)]
pub struct VaultFile {
    format: String,
    version: u32,
    id: String,
    password: Option<PasswordSlot>,
    recovery: Option<RecoverySlot>,
    #[serde(default)]
    passkeys: Vec<IgnoredAny>,
    data: Option<Sealed>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum SecretOfThePerson {
    MasterPassword,
    RecoveryKey,
}

impl SecretOfThePerson {
    #[must_use]
    pub fn prompt(&self) -> &'static str {
        match self {
            Self::MasterPassword => "마스터 비밀번호: ",
            Self::RecoveryKey => "복구 키: ",
        }
    }
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum Word {
    Text(String),
    NoText(IgnoredAny),
}

#[derive(Deserialize)]
pub struct Entry {
    pub id: Option<Word>,
    #[serde(rename = "movedTo")]
    pub moved_to: Option<Word>,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub username: String,
    #[serde(default)]
    pub password: Zeroizing<String>,
    pub kind: Option<String>,
    pub scheme: Option<String>,
    pub environment: Option<Word>,
    pub level: Option<Word>,
    #[serde(rename = "type")]
    pub key_type: Option<Word>,
    pub confirmation: Option<Word>,
    pub company: Option<Word>,
    pub change: Option<IgnoredAny>,
}

pub fn read(text: &str) -> Result<VaultFile, Failure> {
    let vault: VaultFile = serde_json::from_str(text).map_err(Failure::NotAVault)?;
    if vault.format != FORMAT {
        return Err(Failure::AnotherFormat(vault.format));
    }
    if vault.version != VERSION {
        return Err(Failure::AnotherVersion(vault.version));
    }
    match &vault.password {
        Some(slot) => slot.check()?,
        None if vault.passkeys.is_empty() => return Err(Failure::NoPasswordAndNoPasskey),
        None => {}
    }
    Ok(vault)
}

impl VaultFile {
    #[must_use]
    pub fn id(&self) -> &str {
        &self.id
    }

    fn key_from_recovery_key(&self, typed: &str) -> Result<VaultKey, Failure> {
        let slot = self.recovery.as_ref().ok_or(Failure::NoRecoverySlot)?;
        slot.check()?;
        Ok(unlocking::key_from_recovery_key(&self.id, slot, typed)?)
    }

    #[must_use]
    pub fn secret_of_the_person(&self) -> SecretOfThePerson {
        match self.password {
            Some(_) => SecretOfThePerson::MasterPassword,
            None => SecretOfThePerson::RecoveryKey,
        }
    }

    pub fn key_from(&self, typed: &str) -> Result<VaultKey, Failure> {
        match &self.password {
            Some(slot) => Ok(unlocking::key_from_password(&self.id, slot, typed)?),
            None => self.key_from_recovery_key(typed),
        }
    }

    pub fn entries(&self, key: &VaultKey) -> Result<Vec<Entry>, Failure> {
        let Some(data) = &self.data else {
            return Ok(Vec::new());
        };
        let plaintext = unlocking::open_the_entries(&self.id, data, key)
            .map_err(|failure| Failure::DataNotOpened(sealed::Failure(failure)))?;
        serde_json::from_slice(&plaintext).map_err(Failure::NotEntries)
    }
}
