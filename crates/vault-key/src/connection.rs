use crate::address::is_an_address_of_a_server;
use crate::asking_keys::AskingKeys;
use crate::enclave::{self, HelperProgram};
use crate::places::{Places, PlacesOfAConnection};
use crate::question_key::{ciphertext_of, AskingDevice, BYTES_OF_THE_KEY};
use crate::sealed;
use ::vault_file::further::Identifier;
use ::vault_file::lock;
use ::vault_file::sealed::Sealed;
use ::vault_file::settings_of_the_keys::{
    is_of_the_form_of_a_copy, settings_in_the_copy, SettingsOfTheOwners,
};
use ::vault_file::unlocking::VaultKey;
use ::vault_file::write::{self, write_whole};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use p256::PublicKey;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use std::ffi::OsString;
use std::fmt;
use std::fs;
use std::io;
use std::iter;
use std::path::Path;
use zeroize::Zeroizing;

const LENGTHS_OF_THE_PARTS_OF_AN_ID: [usize; 5] = [8, 4, 4, 4, 12];

#[derive(Debug)]
pub enum Failure {
    NotARequest(serde_json::Error),
    NotAnAddress,
    NotAnId,
    NotAnIdentifier,
    NotAnAddressOfAPerson,
    NoKeysWait,
    NotAKeyForThisMac,
    NotACopyOfTheSettings,
    NotTheAskingDevice,
    Helper(enclave::Failure),
    PublicKeyNotBase64(base64::DecodeError),
    NotAPublicKey(p256::elliptic_curve::Error),
    NotRead(io::Error),
    NotWrittenAsJson(serde_json::Error),
    CopiesNotSealed(sealed::Failure),
    NotWritten(write::Failure),
    NotRemoved(io::Error),
    NotLocked(lock::Failure),
}

impl Failure {
    #[must_use]
    pub fn is_of_the_request(&self) -> bool {
        match self {
            Self::NotARequest(_)
            | Self::NotAnAddress
            | Self::NotAnId
            | Self::NotAnIdentifier
            | Self::NotAnAddressOfAPerson
            | Self::NoKeysWait
            | Self::NotAKeyForThisMac
            | Self::NotACopyOfTheSettings
            | Self::NotTheAskingDevice => true,
            Self::Helper(_)
            | Self::PublicKeyNotBase64(_)
            | Self::NotAPublicKey(_)
            | Self::NotRead(_)
            | Self::NotWrittenAsJson(_)
            | Self::CopiesNotSealed(_)
            | Self::NotWritten(_)
            | Self::NotRemoved(_)
            | Self::NotLocked(_) => false,
        }
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotARequest(cause) => write!(formatter, "요청의 형식이 아닙니다: {cause}"),
            Self::NotAnAddress => formatter.write_str("server 가 서버의 주소가 아닙니다"),
            Self::NotAnId => formatter.write_str("person 이나 device 가 소문자 UUID 가 아닙니다"),
            Self::NotAnIdentifier => {
                formatter.write_str("furtherVault 가 금고 파일의 식별자가 아닙니다")
            }
            Self::NotAnAddressOfAPerson => {
                formatter.write_str("account 가 사람의 메일 주소가 아닙니다")
            }
            Self::NoKeysWait => formatter.write_str("연결을 기다리는 키가 없습니다"),
            Self::NotAKeyForThisMac => {
                formatter.write_str("questionKey 가 이 Mac 의 키로 열리지 않습니다")
            }
            Self::NotACopyOfTheSettings => {
                formatter.write_str("settings 가 암호로 바꾼 설정이 아닙니다")
            }
            Self::NotTheAskingDevice => {
                formatter.write_str("device 가 이 Mac 의 명령을 연결한 기기가 아닙니다")
            }
            Self::Helper(cause) => write!(formatter, "{cause}"),
            Self::PublicKeyNotBase64(cause) => {
                write!(formatter, "공개 키가 base64 가 아닙니다: {cause}")
            }
            Self::NotAPublicKey(cause) => write!(formatter, "공개 키를 읽지 못했습니다: {cause}"),
            Self::NotRead(cause) => write!(formatter, "연결 파일을 읽지 못했습니다: {cause}"),
            Self::NotWrittenAsJson(cause) => {
                write!(formatter, "연결 파일의 내용을 만들지 못했습니다: {cause}")
            }
            Self::CopiesNotSealed(cause) => {
                write!(formatter, "허용한 키의 사본을 잠그지 못했습니다: {cause}")
            }
            Self::NotWritten(cause) => write!(formatter, "연결 파일을 쓰지 못했습니다: {cause:?}"),
            Self::NotRemoved(cause) => write!(formatter, "연결 파일을 지우지 못했습니다: {cause}"),
            Self::NotLocked(cause) => write!(formatter, "연결 파일을 잠그지 못했습니다: {cause:?}"),
        }
    }
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Connection {
    pub server: String,
    pub person: String,
    pub device: String,
    pub question_key: String,
    pub keys: AskingKeys,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
}

pub struct ConnectedAccount {
    pub further: Option<Identifier>,
    pub connection: Connection,
}

#[derive(Default, Serialize)]
pub struct Status {
    server: Option<String>,
    person: Option<String>,
    device: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicKeys {
    encryption_public_key: String,
    signature_public_key: String,
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AboutAnAccount {
    further_vault: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Offered {
    server: String,
    person: String,
    device: String,
    question_key: String,
    further_vault: Option<String>,
    account: Option<String>,
}

#[derive(Deserialize)]
struct Ended {
    device: String,
}

#[derive(Deserialize)]
struct HandedSettings {
    device: String,
    settings: Sealed,
}

pub(crate) fn kept_in<Kept: DeserializeOwned>(file: &Path) -> Result<Option<Kept>, Failure> {
    match fs::read(file) {
        Ok(text) => match serde_json::from_slice(&text) {
            Ok(kept) => Ok(Some(kept)),
            Err(_of_a_damaged_file) => Ok(None),
        },
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(Failure::NotRead(cause)),
    }
}

pub(crate) fn keep(file: &Path, kept: &impl Serialize) -> Result<(), Failure> {
    let text = serde_json::to_vec_pretty(kept).map_err(Failure::NotWrittenAsJson)?;
    write_whole(file, &text).map_err(Failure::NotWritten)
}

pub fn places_that_are_asked_for(
    places: &Places,
    request: &[u8],
) -> Result<PlacesOfAConnection, Failure> {
    let about = if request.is_empty() {
        AboutAnAccount::default()
    } else {
        serde_json::from_slice(request).map_err(Failure::NotARequest)?
    };
    let further = about
        .further_vault
        .map(|id| Identifier::read(&id).ok_or(Failure::NotAnIdentifier))
        .transpose()?;
    Ok(places.of_the_account(further.as_ref()))
}

fn further_accounts_in(folder: &Path) -> io::Result<Vec<Identifier>> {
    let listed = match fs::read_dir(folder) {
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        listed => listed?,
    };
    let names = listed
        .map(|found| found.map(|folder| folder.file_name()))
        .collect::<io::Result<Vec<OsString>>>()?;
    let mut accounts: Vec<Identifier> = names
        .iter()
        .filter_map(|name| Identifier::read_hexadecimal(name.to_str()?))
        .collect();
    accounts.sort();
    Ok(accounts)
}

pub fn of_each_account(places: &Places) -> Result<Vec<ConnectedAccount>, Failure> {
    let further = further_accounts_in(&places.folder_of_the_further_accounts)
        .map_err(Failure::NotRead)?
        .into_iter()
        .map(Some);
    let connected = iter::once(None).chain(further).map(|further| {
        let connection = of_the_commands(&places.of_the_account(further.as_ref()))?;
        Ok(connection.map(|connection| ConnectedAccount {
            further,
            connection,
        }))
    });
    connected.filter_map(Result::transpose).collect()
}

pub(crate) fn alone_with_the_connection<Done>(
    places: &PlacesOfAConnection,
    work: impl FnOnce() -> Result<Done, Failure>,
) -> Result<Done, Failure> {
    lock::holding(&places.connection_file, work).map_err(Failure::NotLocked)?
}

fn is_an_id(text: &str) -> bool {
    text.split('-')
        .map(str::len)
        .eq(LENGTHS_OF_THE_PARTS_OF_AN_ID)
        && text
            .chars()
            .all(|character| matches!(character, '0'..='9' | 'a'..='f' | '-'))
}

fn is_an_address_of_a_person(text: &str) -> bool {
    let has_two_sides = text
        .split_once('@')
        .is_some_and(|(name, host)| !name.is_empty() && !host.is_empty() && !host.contains('@'));
    has_two_sides
        && !text
            .chars()
            .any(|character| character.is_whitespace() || character.is_control())
}

fn public_key_for_the_server(public_key: &str) -> Result<String, Failure> {
    let bytes = STANDARD
        .decode(public_key)
        .map_err(Failure::PublicKeyNotBase64)?;
    PublicKey::from_sec1_bytes(&bytes)
        .map(|key| URL_SAFE_NO_PAD.encode(key.to_sec1_bytes()))
        .map_err(Failure::NotAPublicKey)
}

pub fn of_the_commands(places: &PlacesOfAConnection) -> Result<Option<Connection>, Failure> {
    kept_in(&places.connection_file)
}

pub fn status(places: &PlacesOfAConnection) -> Result<Status, Failure> {
    Ok(
        of_the_commands(places)?.map_or_else(Status::default, |connection| Status {
            server: Some(connection.server),
            person: Some(connection.person),
            device: Some(connection.device),
        }),
    )
}

pub fn new_keys(
    places: &PlacesOfAConnection,
    helper: &HelperProgram,
) -> Result<PublicKeys, Failure> {
    let keys = helper.new_asking_keys().map_err(Failure::Helper)?;
    let public_keys = PublicKeys {
        encryption_public_key: public_key_for_the_server(&keys.encryption.public_key)?,
        signature_public_key: public_key_for_the_server(&keys.signature.public_key)?,
    };
    alone_with_the_connection(places, || keep(&places.waiting_keys_file, &keys))?;
    Ok(public_keys)
}

fn connection_offered_by(
    request: &[u8],
    places: &PlacesOfAConnection,
) -> Result<Connection, Failure> {
    let offered: Offered = serde_json::from_slice(request).map_err(Failure::NotARequest)?;
    if !is_an_address_of_a_server(&offered.server) {
        return Err(Failure::NotAnAddress);
    }
    if !is_an_id(&offered.person) || !is_an_id(&offered.device) {
        return Err(Failure::NotAnId);
    }
    let of_a_further_account = offered.further_vault.map(|_id| {
        offered
            .account
            .filter(|account| is_an_address_of_a_person(account))
            .ok_or(Failure::NotAnAddressOfAPerson)
    });
    Ok(Connection {
        account: of_a_further_account.transpose()?,
        server: offered.server,
        person: offered.person,
        device: offered.device,
        question_key: offered.question_key,
        keys: kept_in(&places.waiting_keys_file)?.ok_or(Failure::NoKeysWait)?,
    })
}

pub struct KeyOfTheQuestions {
    pub person: String,
    pub device: String,
    pub bytes: Zeroizing<Vec<u8>>,
}

pub fn key_of_the_questions(
    connection: &Connection,
    helper: &HelperProgram,
) -> Result<KeyOfTheQuestions, Failure> {
    let given_to = AskingDevice {
        person: connection.person.clone(),
        device: connection.device.clone(),
    };
    let ciphertext = ciphertext_of(
        &connection.question_key,
        &connection.keys.encryption,
        &given_to,
    )
    .ok_or(Failure::NotAKeyForThisMac)?;
    match helper.opened(&ciphertext) {
        Ok(bytes) if bytes.len() == BYTES_OF_THE_KEY => Ok(KeyOfTheQuestions {
            person: given_to.person,
            device: given_to.device,
            bytes,
        }),
        Ok(_) | Err(enclave::Failure::CiphertextNotOpened) => Err(Failure::NotAKeyForThisMac),
        Err(cause) => Err(Failure::Helper(cause)),
    }
}

pub fn connect(
    places: &PlacesOfAConnection,
    helper: &HelperProgram,
    request: &[u8],
) -> Result<(), Failure> {
    alone_with_the_connection(places, || {
        let connection = connection_offered_by(request, places)?;
        drop(key_of_the_questions(&connection, helper)?);
        fs::remove_file(&places.waiting_keys_file).map_err(Failure::NotRemoved)?;
        take_away_what_stands_beside(places)?;
        keep(&places.connection_file, &connection)
    })
}

pub(crate) fn take_away(file: &Path) -> Result<(), Failure> {
    match fs::remove_file(file) {
        Ok(()) => Ok(()),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(cause) => Err(Failure::NotRemoved(cause)),
    }
}

fn take_away_what_stands_beside(places: &PlacesOfAConnection) -> Result<(), Failure> {
    take_away(&places.settings_of_the_owners_file)?;
    take_away(&places.kept_copies_file)
}

pub fn keep_the_settings(places: &PlacesOfAConnection, request: &[u8]) -> Result<(), Failure> {
    let handed: HandedSettings = serde_json::from_slice(request).map_err(Failure::NotARequest)?;
    if !is_of_the_form_of_a_copy(&handed.settings) {
        return Err(Failure::NotACopyOfTheSettings);
    }
    alone_with_the_connection(places, || {
        if of_the_commands(places)?.is_none_or(|connection| connection.device != handed.device) {
            return Err(Failure::NotTheAskingDevice);
        }
        keep(&places.settings_of_the_owners_file, &handed.settings)
    })
}

pub fn settings_that_count(
    places: &PlacesOfAConnection,
    (vault, key): (&str, &VaultKey),
) -> Result<Option<SettingsOfTheOwners>, Failure> {
    let Some(connection) = of_the_commands(places)? else {
        return Ok(None);
    };
    let copy: Option<Sealed> = kept_in(&places.settings_of_the_owners_file).ok().flatten();
    let settings = copy
        .and_then(|copy| settings_in_the_copy(&copy, key, (vault, &connection.device)))
        .unwrap_or_else(SettingsOfTheOwners::from_the_start);
    Ok(Some(settings))
}

pub fn forget(places: &PlacesOfAConnection, request: &[u8]) -> Result<(), Failure> {
    let ended: Ended = serde_json::from_slice(request).map_err(Failure::NotARequest)?;
    take_away_that_of(&ended.device, places)
}

pub fn take_away_that_of(device: &str, places: &PlacesOfAConnection) -> Result<(), Failure> {
    alone_with_the_connection(places, || {
        if of_the_commands(places)?.is_some_and(|connection| connection.device == device) {
            take_away_what_stands_beside(places)?;
            fs::remove_file(&places.connection_file).map_err(Failure::NotRemoved)?;
        }
        Ok(())
    })
}
