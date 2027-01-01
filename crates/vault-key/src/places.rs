use crate::added_keys::NAME_OF_THE_FILE;
use ::vault_file::configuration::{self, NameOfTheVaultFile};
use ::vault_file::further::Identifier;
use ::vault_file::place::{default_file_in, named, path_from, Named};
use serde::de::IgnoredAny;
use serde::Deserialize;
use std::fmt;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::Duration;

const MINUTES_OF_THE_WINDOW: i64 = 480;
const FEWEST_MINUTES: i64 = 1;
const MOST_MINUTES: i64 = 1440;
const MINUTES_OF_AN_APPROVAL: i64 = 15;
const MOST_MINUTES_OF_AN_APPROVAL: i64 = 480;
const MOST_MINUTES_OF_A_KEY_OF_A_DEVICE: i64 = 5_256_000;
const MINUTES_OF_A_LOGIN: i64 = 15;
const MOST_MINUTES_OF_A_LOGIN: i64 = 480;
const SECONDS_OF_A_MINUTE: u64 = 60;

#[derive(Debug)]
pub enum Failure {
    ConfigNotRead(io::Error),
    NotAConfig(serde_json::Error),
    SettingsNotRead(io::Error),
    NotSettings(serde_json::Error),
    WindowOutOfRange(i64),
    ApprovalOutOfRange(i64),
    ApprovalNoWholeNumber,
    LoginOutOfRange,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ConfigNotRead(cause) => {
                write!(formatter, "설정 파일 config.json 을 읽지 못했습니다: {cause}")
            }
            Self::NotAConfig(cause) => {
                write!(formatter, "설정 파일 config.json 의 형식이 아닙니다: {cause}")
            }
            Self::SettingsNotRead(cause) => {
                write!(formatter, "설정 파일 vault-key.json 을 읽지 못했습니다: {cause}")
            }
            Self::NotSettings(cause) => {
                write!(formatter, "설정 파일 vault-key.json 의 형식이 아닙니다: {cause}")
            }
            Self::WindowOutOfRange(minutes) => write!(
                formatter,
                "keyMinutes 가 {minutes} 입니다. {FEWEST_MINUTES} 에서 {MOST_MINUTES} 사이로 고치세요"
            ),
            Self::ApprovalOutOfRange(minutes) => write!(
                formatter,
                "askedMinutes 가 {minutes} 입니다. {FEWEST_MINUTES} 에서 {MOST_MINUTES_OF_AN_APPROVAL} 사이로 고치세요"
            ),
            Self::ApprovalNoWholeNumber => write!(
                formatter,
                "askedMinutes 가 정수가 아닙니다. {FEWEST_MINUTES} 에서 {MOST_MINUTES_OF_AN_APPROVAL} 사이의 정수로 고치세요"
            ),
            Self::LoginOutOfRange => write!(
                formatter,
                "설정 파일의 loginMinutes에 {FEWEST_MINUTES}에서 {MOST_MINUTES_OF_A_LOGIN} 사이의 정수를 적어 주세요"
            ),
        }
    }
}

impl From<configuration::Failure> for Failure {
    fn from(failure: configuration::Failure) -> Self {
        match failure {
            configuration::Failure::NotRead(cause) => Self::ConfigNotRead(cause),
            configuration::Failure::NotAConfiguration(cause) => Self::NotAConfig(cause),
        }
    }
}

#[derive(Clone, Debug)]
pub struct PlacesOfAConnection {
    pub connection_file: PathBuf,
    pub waiting_keys_file: PathBuf,
    pub settings_of_the_owners_file: PathBuf,
    pub kept_copies_file: PathBuf,
}

impl PlacesOfAConnection {
    #[must_use]
    pub fn in_the_folder(folder: &Path) -> Self {
        Self {
            connection_file: folder.join("vault-key-connection.json"),
            waiting_keys_file: folder.join("vault-key-waiting-keys.json"),
            settings_of_the_owners_file: folder.join("vault-key-settings-of-the-owners.json"),
            kept_copies_file: folder.join("vault-key-allowed-keys.json"),
        }
    }
}

pub struct Places {
    pub vault_file: PathBuf,
    pub presence_file: PathBuf,
    pub settings_file: PathBuf,
    pub record_file: PathBuf,
    pub of_the_first_account: PlacesOfAConnection,
    pub folder_of_the_further_accounts: PathBuf,
    pub turn_file: PathBuf,
    pub added_keys_file: PathBuf,
    pub socket: PathBuf,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Minutes {
    Whole(i64),
    NotWhole(IgnoredAny),
}

#[derive(Default, Deserialize)]
struct Settings {
    #[serde(rename = "keyMinutes")]
    window: Option<i64>,
    #[serde(rename = "askedMinutes")]
    approval: Option<Minutes>,
    #[serde(rename = "loginMinutes")]
    login: Option<Minutes>,
}

pub fn text_of(path: &Path) -> io::Result<Option<String>> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(cause),
    }
}

#[must_use]
pub fn presence_file_of(vault_file: &Path) -> PathBuf {
    let mut name = vault_file.as_os_str().to_owned();
    name.push(".presence");
    PathBuf::from(name)
}

fn folder_of_the_vault_in(home: &Path) -> PathBuf {
    home.join("Library")
        .join("Application Support")
        .join("vault")
}

pub fn places(home: &Path, variable_of_the_vault_file: Option<&str>) -> Result<Places, Failure> {
    let folder = folder_of_the_vault_in(home);
    let configured: NameOfTheVaultFile = configuration::read_in(&folder)?;
    let vault_file = match named(variable_of_the_vault_file, configured.vault_file) {
        Named::ByTheVariable(written) | Named::ByTheConfiguration(written) => {
            path_from(&written, home)
        }
        Named::ByNobody => default_file_in(&folder),
    };
    Ok(places_with(vault_file, home))
}

#[must_use]
pub fn places_with(vault_file: PathBuf, home: &Path) -> Places {
    let folder = folder_of_the_vault_in(home);
    Places {
        presence_file: presence_file_of(&vault_file),
        vault_file,
        settings_file: folder.join("vault-key.json"),
        record_file: folder.join("vault-key-record.jsonl"),
        of_the_first_account: PlacesOfAConnection::in_the_folder(&folder),
        folder_of_the_further_accounts: folder.join("vault-key-accounts"),
        turn_file: folder.join("vault-key-turn-to-ask.lock"),
        added_keys_file: folder.join(NAME_OF_THE_FILE),
        socket: folder.join("key").join("agent.sock"),
    }
}

impl Places {
    #[must_use]
    pub fn of_the_account(&self, further: Option<&Identifier>) -> PlacesOfAConnection {
        further.map_or_else(
            || self.of_the_first_account.clone(),
            |id| {
                let folder = self.folder_of_the_further_accounts.join(id.hexadecimal());
                PlacesOfAConnection::in_the_folder(&folder)
            },
        )
    }
}

fn settings_in(settings_file: &Path) -> Result<Settings, Failure> {
    text_of(settings_file)
        .map_err(Failure::SettingsNotRead)?
        .map(|text| serde_json::from_str(&text).map_err(Failure::NotSettings))
        .transpose()
        .map(Option::unwrap_or_default)
}

fn time_of(minutes: i64, most: i64) -> Option<Duration> {
    u64::try_from(minutes)
        .ok()
        .filter(|_| (FEWEST_MINUTES..=most).contains(&minutes))
        .map(|minutes| Duration::from_secs(minutes * SECONDS_OF_A_MINUTE))
}

fn time_of_a_window(minutes: i64) -> Option<Duration> {
    time_of(minutes, MOST_MINUTES)
}

fn time_of_an_approval_of(minutes: i64) -> Option<Duration> {
    time_of(minutes, MOST_MINUTES_OF_AN_APPROVAL)
}

#[must_use]
pub fn time_of_a_key_of_a_device(minutes: i64) -> Option<Duration> {
    time_of(minutes, MOST_MINUTES_OF_A_KEY_OF_A_DEVICE)
}

#[must_use]
pub fn time_of_a_login_of(minutes: i64) -> Option<Duration> {
    time_of(minutes, MOST_MINUTES_OF_A_LOGIN)
}

#[must_use]
pub fn minutes_in(time: Duration) -> u64 {
    time.as_secs() / SECONDS_OF_A_MINUTE
}

pub fn window(settings_file: &Path) -> Result<Duration, Failure> {
    let minutes = settings_in(settings_file)?
        .window
        .unwrap_or(MINUTES_OF_THE_WINDOW);
    time_of_a_window(minutes).ok_or(Failure::WindowOutOfRange(minutes))
}

pub fn time_of_an_approval(settings_file: &Path) -> Result<Duration, Failure> {
    let minutes = match settings_in(settings_file)?.approval {
        None => MINUTES_OF_AN_APPROVAL,
        Some(Minutes::Whole(minutes)) => minutes,
        Some(Minutes::NotWhole(_)) => return Err(Failure::ApprovalNoWholeNumber),
    };
    time_of_an_approval_of(minutes).ok_or(Failure::ApprovalOutOfRange(minutes))
}

pub fn time_of_a_login(settings_file: &Path) -> Result<Duration, Failure> {
    let minutes = match settings_in(settings_file)?.login {
        None => Some(MINUTES_OF_A_LOGIN),
        Some(Minutes::Whole(minutes)) => Some(minutes),
        Some(Minutes::NotWhole(_)) => None,
    };
    minutes
        .and_then(time_of_a_login_of)
        .ok_or(Failure::LoginOutOfRange)
}
