use crate::asking_keys::{AskingKey, Ciphertext};
use crate::enclave::{self, HelperProgram};
use crate::keys::{
    is_an_environment, key_of_its_fields, label_of, FieldsOfAKey, Key, Level, Scheme,
};
use crate::record::By;
use crate::sealed::{self, random_bytes, seal};
use ::vault_file::keys::{is_an_address_for_a_new_key, KIND_OF_A_KEY};
use ::vault_file::lock;
use ::vault_file::write::{self, write_whole};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey};
use serde::{Deserialize, Serialize};
use serde_json::value::{to_raw_value, RawValue};
use sha2::Sha256;
use std::fmt;
use std::fs;
use std::io;
use std::path::Path;
use std::time::{Duration, SystemTime};
use time::{Date, Month, OffsetDateTime, Time};
use zeroize::Zeroizing;

pub const NAME_OF_THE_FILE: &str = "added-keys.json";
pub const MOST_KEYS: usize = 256;
pub const MOST_CHARACTERS_OF_A_NAME: usize = 64;
pub const MOST_BYTES_OF_A_VALUE: usize = 8192;
pub const DAYS_THAT_AN_ENDED_KEY_STAYS: i64 = 30;
pub const SECONDS_BETWEEN_TWO_OFFERINGS: u64 = 5 * 60;
pub const NAME_OF_THE_SCHEME_OF_A_VALUE: &str = "variable";
const NAME_OF_THE_SEALING: &str = "vault-key/added-key/v1";
const VERSION_OF_THE_LAYOUT: [u8; 1] = [1];
const BYTES_OF_A_PUBLIC_KEY: usize = 65;
const BYTES_OF_THE_KEY_OF_A_SEALING: usize = 32;

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    NotOfTheForm(serde_json::Error),
    NotWrittenAsJson(serde_json::Error),
    NotWritten(write::Failure),
    NotLocked(lock::Failure),
    KeyOfTheMacNotBase64(base64::DecodeError),
    KeyOfTheMacNotRead(p256::elliptic_curve::Error),
    NoKeyOfOneUse(p256::elliptic_curve::Error),
    NotDerived(hkdf::InvalidLength),
    NotSealed(sealed::Failure),
    SealedNotBase64(base64::DecodeError),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotRead(cause) => write!(formatter, "읽지 못했습니다: {cause}"),
            Self::NotOfTheForm(cause) => write!(
                formatter,
                "넣은 키 파일의 형식이 아닙니다({}행 {}열)",
                cause.line(),
                cause.column()
            ),
            Self::NotWrittenAsJson(cause) => write!(formatter, "내용을 만들지 못했습니다: {cause}"),
            Self::NotWritten(cause) => write!(formatter, "쓰지 못했습니다: {cause:?}"),
            Self::NotLocked(cause) => write!(formatter, "잠그지 못했습니다: {cause:?}"),
            Self::KeyOfTheMacNotBase64(cause) => {
                write!(
                    formatter,
                    "이 컴퓨터의 공개 키가 base64 가 아닙니다: {cause}"
                )
            }
            Self::KeyOfTheMacNotRead(cause) => {
                write!(formatter, "이 컴퓨터의 공개 키를 읽지 못했습니다: {cause}")
            }
            Self::NoKeyOfOneUse(cause) => {
                write!(formatter, "한 번 쓰는 키를 만들지 못했습니다: {cause}")
            }
            Self::NotDerived(cause) => {
                write!(formatter, "값을 잠글 키를 만들지 못했습니다: {cause}")
            }
            Self::NotSealed(cause) => write!(formatter, "값을 잠그지 못했습니다: {cause}"),
            Self::SealedNotBase64(cause) => {
                write!(formatter, "잠근 값이 base64 가 아닙니다: {cause}")
            }
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SchemeOfAnAddedKey {
    OfAService(Scheme),
    Variable,
}

impl SchemeOfAnAddedKey {
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::OfAService(scheme) => scheme.name(),
            Self::Variable => NAME_OF_THE_SCHEME_OF_A_VALUE,
        }
    }

    #[must_use]
    pub fn of_the_name(name: &str) -> Option<Self> {
        if name == NAME_OF_THE_SCHEME_OF_A_VALUE {
            return Some(Self::Variable);
        }
        Scheme::of_the_name(name).map(Self::OfAService)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Fields {
    pub name: String,
    pub environment: Option<String>,
    pub scheme: SchemeOfAnAddedKey,
    pub address: Option<String>,
    pub access_key_id: Option<String>,
    pub until: Option<Date>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct Offer {
    pub id: String,
    pub device: String,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct OfferToTakeBack {
    pub name: String,
    pub environment: Option<String>,
    #[serde(flatten)]
    pub offer: Offer,
}

#[derive(Clone)]
pub struct AddedKey {
    pub fields: Fields,
    pub added: Date,
    pub sealed: Vec<u8>,
    pub offer: Option<Offer>,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct Allowed {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
    #[serde(skip)]
    pub given_now_by: Option<String>,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct OpenedAddedKey {
    pub name: String,
    pub environment: Option<String>,
    pub scheme: String,
    pub address: String,
    pub access_key_id: String,
    pub unix_time_of_its_end: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub allowed: Option<Allowed>,
    pub value: Zeroizing<String>,
}

impl fmt::Debug for OpenedAddedKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "the added key {}", self.name)
    }
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct WrittenKey {
    name: String,
    environment: Option<String>,
    scheme: String,
    address: Option<String>,
    access_key_id: Option<String>,
    until: Option<String>,
    added: String,
    sealed: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    offer: Option<Offer>,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddedKeys {
    key: Option<AskingKey>,
    #[serde(default)]
    keys: Vec<Box<RawValue>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    unix_time_of_the_last_offering: Option<u64>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    offers_to_take_back: Vec<OfferToTakeBack>,
}

fn is_of_a_name(character: char) -> bool {
    character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
}

#[must_use]
pub fn is_a_name(word: &str) -> bool {
    !word.is_empty() && word.len() <= MOST_CHARACTERS_OF_A_NAME && word.chars().all(is_of_a_name)
}

#[must_use]
pub fn day_of(text: &str) -> Option<Date> {
    let parts: Vec<&str> = text.split('-').collect();
    let [year, month, day] = parts.as_slice() else {
        return None;
    };
    let has_the_form = year.len() == 4
        && month.len() == 2
        && day.len() == 2
        && [year, month, day]
            .iter()
            .all(|part| part.bytes().all(|byte| byte.is_ascii_digit()));
    if !has_the_form {
        return None;
    }
    let month = Month::try_from(month.parse::<u8>().ok()?).ok()?;
    Date::from_calendar_date(year.parse().ok()?, month, day.parse().ok()?).ok()
}

#[must_use]
pub fn text_of_a_day(day: Date) -> String {
    format!(
        "{:04}-{:02}-{:02}",
        day.year(),
        u8::from(day.month()),
        day.day()
    )
}

#[must_use]
pub fn day_in_utc_of(moment: SystemTime) -> Date {
    OffsetDateTime::from(moment).date()
}

fn end_of(day: Date) -> Option<SystemTime> {
    let next = day.next_day()?;
    Some(SystemTime::from(
        next.with_time(Time::MIDNIGHT).assume_utc(),
    ))
}

impl Fields {
    #[must_use]
    pub fn are_of_the_form(&self) -> bool {
        let has_its_words =
            is_a_name(&self.name) && self.environment.as_deref().is_none_or(is_an_environment);
        let has_an_id = self
            .access_key_id
            .as_deref()
            .is_some_and(|id| !id.is_empty());
        let fits_its_scheme = match self.scheme {
            SchemeOfAnAddedKey::Variable => self.address.is_none() && self.access_key_id.is_none(),
            SchemeOfAnAddedKey::OfAService(scheme) => {
                let has_an_address = self
                    .address
                    .as_deref()
                    .is_some_and(is_an_address_for_a_new_key);
                has_an_address
                    && match scheme {
                        Scheme::Sigv4 => has_an_id,
                        Scheme::XApiKey | Scheme::ApikeyAndBearer | Scheme::Bearer => {
                            self.access_key_id.is_none()
                        }
                    }
            }
        };
        has_its_words && fits_its_scheme
    }

    #[must_use]
    pub fn is_named(&self, name: &str, environment: Option<&str>) -> bool {
        self.name == name && self.environment.as_deref() == environment
    }

    #[must_use]
    pub fn has_ended_at(&self, moment: SystemTime) -> bool {
        self.until
            .is_some_and(|until| day_in_utc_of(moment) > until)
    }

    fn ended_long_before(&self, today: Date) -> bool {
        self.until
            .is_some_and(|until| (today - until).whole_days() >= DAYS_THAT_AN_ENDED_KEY_STAYS)
    }

    fn bound(&self) -> Result<String, Failure> {
        serde_json::to_string(&(
            NAME_OF_THE_SEALING,
            &self.name,
            &self.environment,
            self.scheme.name(),
            &self.address,
            &self.access_key_id,
            self.until.map(text_of_a_day),
        ))
        .map_err(Failure::NotWrittenAsJson)
    }
}

fn key_of_a_sealing(agreed: &[u8], salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, Failure> {
    let mut key = Zeroizing::new([0_u8; BYTES_OF_THE_KEY_OF_A_SEALING]);
    Hkdf::<Sha256>::new(Some(salt), agreed)
        .expand(NAME_OF_THE_SEALING.as_bytes(), key.as_mut_slice())
        .map_err(Failure::NotDerived)?;
    Ok(key)
}

pub fn sealed_for(
    fields: &Fields,
    value: &str,
    of_the_mac: &AskingKey,
) -> Result<Vec<u8>, Failure> {
    let own = STANDARD
        .decode(&of_the_mac.public_key)
        .map_err(Failure::KeyOfTheMacNotBase64)?;
    let public_key = PublicKey::from_sec1_bytes(&own).map_err(Failure::KeyOfTheMacNotRead)?;
    let scalar = Zeroizing::new(random_bytes::<32>().map_err(Failure::NotSealed)?);
    let of_one_use = SecretKey::from_slice(scalar.as_slice()).map_err(Failure::NoKeyOfOneUse)?;
    let peer = of_one_use.public_key().to_sec1_bytes();
    let agreed = of_one_use.diffie_hellman(&public_key);
    let key = key_of_a_sealing(
        agreed.raw_secret_bytes().as_slice(),
        &[peer.as_ref(), own.as_slice()].concat(),
    )?;
    let sealed =
        seal(key.as_slice(), value.as_bytes(), &fields.bound()?).map_err(Failure::NotSealed)?;
    let iv = STANDARD
        .decode(sealed.iv)
        .map_err(Failure::SealedNotBase64)?;
    let ciphertext = STANDARD
        .decode(sealed.ct)
        .map_err(Failure::SealedNotBase64)?;
    Ok([
        VERSION_OF_THE_LAYOUT.as_slice(),
        peer.as_ref(),
        &iv,
        &ciphertext,
    ]
    .concat())
}

impl AddedKey {
    fn ciphertext(&self, of_the_mac: &AskingKey) -> Option<Ciphertext> {
        let (version, after_the_version) = self.sealed.split_first_chunk()?;
        let (peer, sealed) = after_the_version.split_first_chunk::<BYTES_OF_A_PUBLIC_KEY>()?;
        if *version != VERSION_OF_THE_LAYOUT {
            return None;
        }
        let own = STANDARD.decode(&of_the_mac.public_key).ok()?;
        Some(Ciphertext {
            key: of_the_mac.key.clone(),
            public_key_of_the_peer: STANDARD.encode(peer),
            salt: STANDARD.encode([peer.as_slice(), &own].concat()),
            info: STANDARD.encode(NAME_OF_THE_SEALING),
            sealed: STANDARD.encode(sealed),
            associated_data: STANDARD.encode(self.fields.bound().ok()?),
        })
    }

    pub fn value_opened_by(
        &self,
        helper: &HelperProgram,
        of_the_mac: &AskingKey,
    ) -> Result<Zeroizing<String>, enclave::Failure> {
        let ciphertext = self
            .ciphertext(of_the_mac)
            .ok_or(enclave::Failure::CiphertextNotOpened)?;
        let opened = helper.opened(&ciphertext)?;
        String::from_utf8(opened.to_vec())
            .map(Zeroizing::new)
            .map_err(|_no_text| enclave::Failure::CiphertextNotOpened)
    }

    #[must_use]
    pub fn opened_with(&self, value: Zeroizing<String>) -> OpenedAddedKey {
        OpenedAddedKey {
            name: self.fields.name.clone(),
            environment: self.fields.environment.clone(),
            scheme: self.fields.scheme.name().to_owned(),
            address: self.fields.address.clone().unwrap_or_default(),
            access_key_id: self.fields.access_key_id.clone().unwrap_or_default(),
            unix_time_of_its_end: self
                .fields
                .until
                .and_then(end_of)
                .and_then(|end| end.duration_since(SystemTime::UNIX_EPOCH).ok())
                .map(|since| since.as_secs()),
            allowed: None,
            value,
        }
    }

    fn written(&self) -> WrittenKey {
        WrittenKey {
            name: self.fields.name.clone(),
            environment: self.fields.environment.clone(),
            scheme: self.fields.scheme.name().to_owned(),
            address: self.fields.address.clone(),
            access_key_id: self.fields.access_key_id.clone(),
            until: self.fields.until.map(text_of_a_day),
            added: text_of_a_day(self.added),
            sealed: STANDARD.encode(&self.sealed),
            offer: self.offer.clone(),
        }
    }
}

impl OpenedAddedKey {
    #[must_use]
    pub fn is_named(&self, name: &str, environment: Option<&str>) -> bool {
        self.name == name && self.environment.as_deref() == environment
    }

    #[must_use]
    pub fn end(&self) -> Option<SystemTime> {
        self.unix_time_of_its_end
            .map(|seconds| SystemTime::UNIX_EPOCH + Duration::from_secs(seconds))
    }

    #[must_use]
    pub fn is_a_value(&self) -> bool {
        self.scheme == NAME_OF_THE_SCHEME_OF_A_VALUE
    }

    #[must_use]
    pub fn label(&self) -> String {
        label_of(&self.name, self.environment.as_deref())
    }

    #[must_use]
    pub fn by_what_it_is_used(&self) -> (By, Option<String>) {
        match (&self.allowed, self.is_a_value()) {
            (None, false) => (By::Added, None),
            (None, true) => (By::AddedAsAValue, None),
            (Some(allowed), false) => (By::Allowed, allowed.account.clone()),
            (Some(allowed), true) => (By::AllowedAsAValue, allowed.account.clone()),
        }
    }

    #[must_use]
    pub fn as_a_key(&self) -> Option<Key> {
        key_of_its_fields(FieldsOfAKey {
            kind: String::from(KIND_OF_A_KEY),
            name: self.name.clone(),
            environment: self.environment.clone(),
            level: Level::Open,
            address: self.address.clone(),
            scheme: self.scheme.clone(),
            access_key_id: self.access_key_id.clone(),
            value: self.value.clone(),
        })
    }
}

fn key_of_the_form(written: &RawValue) -> Option<AddedKey> {
    let written: WrittenKey = serde_json::from_str(written.get()).ok()?;
    let until = match written.until {
        Some(day) => Some(day_of(&day)?),
        None => None,
    };
    let fields = Fields {
        name: written.name,
        environment: written.environment,
        scheme: SchemeOfAnAddedKey::of_the_name(&written.scheme)?,
        address: written.address,
        access_key_id: written.access_key_id,
        until,
    };
    let key = AddedKey {
        added: day_of(&written.added)?,
        sealed: STANDARD.decode(written.sealed).ok()?,
        offer: written.offer,
        fields,
    };
    key.fields.are_of_the_form().then_some(key)
}

impl AddedKeys {
    #[must_use]
    pub fn key_of_the_mac(&self) -> Option<&AskingKey> {
        self.key.as_ref()
    }

    pub fn keep_the_key_of_the_mac(&mut self, key: AskingKey) {
        self.key = Some(key);
    }

    #[must_use]
    pub fn each_of_the_form(&self) -> Vec<AddedKey> {
        self.keys
            .iter()
            .filter_map(|written| key_of_the_form(written))
            .collect()
    }

    #[must_use]
    pub fn named(&self, name: &str, environment: Option<&str>) -> Option<AddedKey> {
        self.each_of_the_form()
            .into_iter()
            .find(|key| key.fields.is_named(name, environment))
    }

    #[must_use]
    pub fn environments_of(&self, name: &str) -> Vec<Option<String>> {
        self.each_of_the_form()
            .into_iter()
            .filter(|key| key.fields.name == name)
            .map(|key| key.fields.environment)
            .collect()
    }

    #[must_use]
    pub fn count(&self) -> usize {
        self.keys.len()
    }

    fn place_of(&self, name: &str, environment: Option<&str>) -> Option<usize> {
        self.keys.iter().position(|written| {
            key_of_the_form(written).is_some_and(|key| key.fields.is_named(name, environment))
        })
    }

    pub fn take_out_those_that_ended_long_before(&mut self, today: Date) {
        self.keys.retain(|written| {
            !key_of_the_form(written).is_some_and(|key| key.fields.ended_long_before(today))
        });
    }

    pub fn put(&mut self, key: &AddedKey) -> Result<(), Failure> {
        let written = to_raw_value(&key.written()).map_err(Failure::NotWrittenAsJson)?;
        let place = self.place_of(&key.fields.name, key.fields.environment.as_deref());
        match place.and_then(|place| self.keys.get_mut(place)) {
            Some(before) => *before = written,
            None => self.keys.push(written),
        }
        Ok(())
    }

    pub fn take_out(&mut self, name: &str, environment: Option<&str>) -> Option<AddedKey> {
        let place = self.place_of(name, environment)?;
        key_of_the_form(&self.keys.remove(place))
    }

    #[must_use]
    pub fn devices_of_the_offers(&self) -> Vec<String> {
        let of_the_keys = self
            .each_of_the_form()
            .into_iter()
            .filter_map(|key| key.offer.map(|offer| offer.device));
        let to_take_back = self
            .offers_to_take_back
            .iter()
            .map(|to_take_back| to_take_back.offer.device.clone());
        of_the_keys.chain(to_take_back).collect()
    }

    #[must_use]
    pub fn has_an_offer(&self) -> bool {
        !self.devices_of_the_offers().is_empty()
    }

    #[must_use]
    pub fn offers_to_take_back(&self) -> &[OfferToTakeBack] {
        &self.offers_to_take_back
    }

    #[must_use]
    pub fn are_to_be_offered_at(&self, unix_time: u64) -> bool {
        self.unix_time_of_the_last_offering
            .and_then(|last| unix_time.checked_sub(last))
            .is_none_or(|passed| passed >= SECONDS_BETWEEN_TWO_OFFERINGS)
    }

    pub fn are_offered_at(&mut self, unix_time: u64) {
        self.unix_time_of_the_last_offering = Some(unix_time);
    }

    #[must_use]
    pub fn named_by_the_offer(&self, id: &str) -> Option<AddedKey> {
        self.each_of_the_form()
            .into_iter()
            .find(|key| key.offer.as_ref().is_some_and(|offer| offer.id == id))
    }

    pub fn take_back_the_offer_of(&mut self, key: &AddedKey) {
        if let Some(offer) = key.offer.clone() {
            self.offers_to_take_back.push(OfferToTakeBack {
                name: key.fields.name.clone(),
                environment: key.fields.environment.clone(),
                offer,
            });
        }
    }

    pub fn let_go_of_the_offers(
        &mut self,
        is_let_go: impl Fn(&Offer) -> bool,
    ) -> Result<bool, Failure> {
        let before = self.offers_to_take_back.len();
        self.offers_to_take_back
            .retain(|to_take_back| !is_let_go(&to_take_back.offer));
        let waited: Vec<AddedKey> = self
            .each_of_the_form()
            .into_iter()
            .filter(|key| key.offer.as_ref().is_some_and(&is_let_go))
            .collect();
        for key in &waited {
            self.put(&AddedKey {
                offer: None,
                ..key.clone()
            })?;
        }
        Ok(!waited.is_empty() || before != self.offers_to_take_back.len())
    }
}

pub fn read(file: &Path) -> Result<AddedKeys, Failure> {
    match fs::read(file) {
        Ok(text) => serde_json::from_slice(&text).map_err(Failure::NotOfTheForm),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(AddedKeys::default()),
        Err(cause) => Err(Failure::NotRead(cause)),
    }
}

#[must_use]
pub fn of_the_form_in(file: &Path) -> AddedKeys {
    read(file).unwrap_or_default()
}

pub fn write(file: &Path, keys: &AddedKeys) -> Result<(), Failure> {
    let text = serde_json::to_vec_pretty(keys).map_err(Failure::NotWrittenAsJson)?;
    write_whole(file, &text).map_err(Failure::NotWritten)
}

pub fn alone_with<Done>(file: &Path, work: impl FnOnce() -> Done) -> Result<Done, Failure> {
    lock::holding(file, work).map_err(Failure::NotLocked)
}
