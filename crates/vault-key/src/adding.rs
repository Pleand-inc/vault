use crate::added_keys::{
    self, day_in_utc_of, sealed_for, text_of_a_day, AddedKey, AddedKeys, Fields, Offer,
    SchemeOfAnAddedKey, MOST_BYTES_OF_A_VALUE, MOST_KEYS,
};
use crate::enclave::{self, HelperProgram};
use crate::keys::label_of;
use crate::question::NamedKey;
use crate::record::{self, file_name_of, ActOnAnAddedKey, LineOfAnAddedKey};
use crate::serving::new_id;
use ::vault_file::keys::host_and_path_of;
use std::fmt;
use std::io::{IsTerminal, Read, Stdin};
use std::path::PathBuf;
use std::str;
use std::time::SystemTime;
use zeroize::Zeroizing;

const MOST_BYTES_READ_OF_A_VALUE: u64 = 8194;
const END_OF_A_LINE: u8 = b'\n';
const WORDS_OF_NO_ADDED_KEY: &str = "이 Mac 에 넣은 키가 없습니다.";
const WORDS_OF_NO_ENVIRONMENT: &str = "(환경 없음)";
const WORDS_OF_A_WAITING_KEY: &str = "금고가 받기를 기다림";
const WORDS_OF_AN_ALLOWED_KEY: &str = "금고에서 허용함";

#[derive(Debug)]
pub enum Failure {
    DayBeforeToday(String),
    ValueFromATerminal,
    ValueNotRead(std::io::Error),
    EmptyValue,
    ValueTooLong,
    ValueNotUtf8,
    ValueWithANul,
    ValueWithACharacterThatTheSchemeDoesNotTake(&'static str),
    File {
        file: PathBuf,
        cause: added_keys::Failure,
    },
    ScreenLocked,
    MacDoesNotOpen {
        file: PathBuf,
        cause: enclave::Failure,
    },
    Full,
    NoSuchKey {
        key: String,
        name: String,
        environments: Vec<Option<String>>,
    },
    Record(record::Failure),
    NoId(String),
}

impl Failure {
    #[must_use]
    pub fn is_a_misuse(&self) -> bool {
        match self {
            Self::DayBeforeToday(_) | Self::ValueFromATerminal => true,
            Self::ValueNotRead(_)
            | Self::EmptyValue
            | Self::ValueTooLong
            | Self::ValueNotUtf8
            | Self::ValueWithANul
            | Self::ValueWithACharacterThatTheSchemeDoesNotTake(_)
            | Self::File { .. }
            | Self::ScreenLocked
            | Self::MacDoesNotOpen { .. }
            | Self::Full
            | Self::NoSuchKey { .. }
            | Self::Record(_)
            | Self::NoId(_) => false,
        }
    }
}

fn words_of_the_environments(environments: &[Option<String>]) -> String {
    environments
        .iter()
        .map(|environment| match environment {
            Some(environment) => environment.clone(),
            None => String::from(WORDS_OF_NO_ENVIRONMENT),
        })
        .collect::<Vec<_>>()
        .join(", ")
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::DayBeforeToday(day) => write!(
                formatter,
                "{day} 는 --until 에 적을 수 없습니다. 오늘(UTC)이나 그 뒤의 날을 적습니다"
            ),
            Self::ValueFromATerminal => formatter.write_str(
                "키의 값을 터미널에서 받지 않습니다. 값을 파이프로 넘기세요. 예: 값을 내는 명령 | vault key add <이름> --scheme <방식>",
            ),
            Self::ValueNotRead(cause) => {
                write!(formatter, "표준 입력의 값을 읽지 못했습니다: {cause}")
            }
            Self::EmptyValue => formatter.write_str("표준 입력의 값이 비어 있습니다"),
            Self::ValueTooLong => write!(
                formatter,
                "표준 입력의 값이 너무 깁니다. {MOST_BYTES_OF_A_VALUE}바이트까지 받습니다"
            ),
            Self::ValueNotUtf8 => formatter.write_str("표준 입력의 값이 UTF-8 이 아닙니다"),
            Self::ValueWithANul => {
                formatter.write_str("표준 입력의 값에 받지 않는 문자 NUL 이 있습니다")
            }
            Self::ValueWithACharacterThatTheSchemeDoesNotTake(scheme) => write!(
                formatter,
                "표준 입력의 값에 --scheme {scheme} 이 받지 않는 문자가 있습니다. 줄바꿈과 제어 문자 없이 한 줄로 넘기세요"
            ),
            Self::File { file, cause } => {
                write!(formatter, "넣은 키 파일 {} 을 {cause}", file.display())
            }
            Self::ScreenLocked => formatter.write_str(
                "이 Mac 의 화면이 잠겨 있어 키를 넣지 못했습니다. 화면 잠금을 풀고 다시 실행하세요",
            ),
            Self::MacDoesNotOpen { file, cause } => write!(
                formatter,
                "이 Mac 은 넣은 키 파일 {} 의 키를 열지 못합니다: {cause}",
                file.display()
            ),
            Self::Full => write!(
                formatter,
                "넣은 키가 {MOST_KEYS}개입니다. vault key list 로 보고 vault key remove 로 뺀 뒤 다시 넣으세요"
            ),
            Self::NoSuchKey {
                key, environments, ..
            } if environments.is_empty() => {
                write!(formatter, "넣은 키에 {key} 가 없습니다. vault key list 로 확인하세요")
            }
            Self::NoSuchKey {
                key,
                name,
                environments,
            } => write!(
                formatter,
                "넣은 키에 {key} 가 없습니다. 넣은 키 {name} 의 환경: {}",
                words_of_the_environments(environments)
            ),
            Self::Record(cause) => write!(formatter, "{cause}"),
            Self::NoId(cause) => write!(formatter, "기록할 줄의 번호를 만들지 못했습니다: {cause}"),
        }
    }
}

pub struct AddedKeysHere {
    pub file: PathBuf,
    pub record_file: PathBuf,
    pub now: SystemTime,
    pub program: Option<String>,
}

pub struct Adder {
    pub keys: AddedKeysHere,
    pub helper: HelperProgram,
    pub offer: Option<Offer>,
}

pub struct Added {
    pub label: String,
    pub takes_the_place_of_one: bool,
}

pub struct Removed {
    pub label: String,
    pub offer: Option<Offer>,
}

pub struct Named {
    pub name: String,
    pub environment: Option<String>,
}

fn has_a_character_that_a_service_does_not_take(value: &str) -> bool {
    value.chars().any(char::is_control)
}

pub fn value_on(
    input: &mut impl Read,
    scheme: SchemeOfAnAddedKey,
) -> Result<Zeroizing<String>, Failure> {
    let mut bytes = Zeroizing::new(Vec::new());
    input
        .take(MOST_BYTES_READ_OF_A_VALUE)
        .read_to_end(&mut bytes)
        .map_err(Failure::ValueNotRead)?;
    if bytes.last() == Some(&END_OF_A_LINE) {
        bytes.pop();
    }
    if bytes.is_empty() {
        return Err(Failure::EmptyValue);
    }
    if bytes.len() > MOST_BYTES_OF_A_VALUE {
        return Err(Failure::ValueTooLong);
    }
    let text = str::from_utf8(&bytes).map_err(|_no_text| Failure::ValueNotUtf8)?;
    if text.contains('\0') {
        return Err(Failure::ValueWithANul);
    }
    match scheme {
        SchemeOfAnAddedKey::OfAService(_) if has_a_character_that_a_service_does_not_take(text) => {
            Err(Failure::ValueWithACharacterThatTheSchemeDoesNotTake(
                scheme.name(),
            ))
        }
        SchemeOfAnAddedKey::OfAService(_) | SchemeOfAnAddedKey::Variable => {
            Ok(Zeroizing::new(text.to_owned()))
        }
    }
}

pub(crate) fn label_of_the_key(fields: &Fields) -> String {
    label_of(&fields.name, fields.environment.as_deref())
}

impl AddedKeysHere {
    fn failure_of_the_file(&self, cause: added_keys::Failure) -> Failure {
        Failure::File {
            file: self.file.clone(),
            cause,
        }
    }

    fn keys_without_those_that_ended_long_before(&self) -> Result<AddedKeys, Failure> {
        let mut keys =
            added_keys::read(&self.file).map_err(|cause| self.failure_of_the_file(cause))?;
        keys.take_out_those_that_ended_long_before(day_in_utc_of(self.now));
        Ok(keys)
    }

    fn write_the_line_of(&self, act: ActOnAnAddedKey, fields: &Fields) -> Result<(), Failure> {
        let line = LineOfAnAddedKey {
            id: new_id().map_err(|why| Failure::NoId(why.to_string()))?,
            time: record::utc_of(self.now).map_err(Failure::Record)?,
            act,
            name: fields.name.clone(),
            environment: fields.environment.clone(),
            scheme: fields.scheme.name().to_owned(),
            program: self.program.as_deref().and_then(file_name_of),
        };
        record::write_of_an_added_key(&self.record_file, &line).map_err(Failure::Record)
    }

    fn check_the_end_of(&self, fields: &Fields) -> Result<(), Failure> {
        match fields.until {
            Some(until) if until < day_in_utc_of(self.now) => {
                Err(Failure::DayBeforeToday(text_of_a_day(until)))
            }
            Some(_) | None => Ok(()),
        }
    }

    fn removed(&self, named: &Named) -> Result<Removed, Failure> {
        let mut keys = self.keys_without_those_that_ended_long_before()?;
        let environment = named.environment.as_deref();
        let Some(key) = keys.take_out(&named.name, environment) else {
            return Err(Failure::NoSuchKey {
                key: label_of(&named.name, environment),
                name: named.name.clone(),
                environments: keys.environments_of(&named.name),
            });
        };
        keys.take_back_the_offer_of(&key);
        self.write_the_line_of(ActOnAnAddedKey::Remove, &key.fields)?;
        added_keys::write(&self.file, &keys).map_err(|cause| self.failure_of_the_file(cause))?;
        Ok(Removed {
            label: label_of_the_key(&key.fields),
            offer: key.offer,
        })
    }

    pub fn remove(&self, named: &Named) -> Result<Removed, Failure> {
        added_keys::alone_with(&self.file, || self.removed(named))
            .map_err(|cause| self.failure_of_the_file(cause))?
    }

    fn handed_over(&self, offer: &str) -> Result<Option<String>, Failure> {
        let mut keys = self.keys_without_those_that_ended_long_before()?;
        let Some(key) = keys.named_by_the_offer(offer) else {
            return Ok(None);
        };
        self.write_the_line_of(ActOnAnAddedKey::HandOver, &key.fields)?;
        keys.take_out(&key.fields.name, key.fields.environment.as_deref());
        added_keys::write(&self.file, &keys).map_err(|cause| self.failure_of_the_file(cause))?;
        Ok(Some(label_of_the_key(&key.fields)))
    }

    pub fn hand_over(&self, offer: &str) -> Result<Option<String>, Failure> {
        added_keys::alone_with(&self.file, || self.handed_over(offer))
            .map_err(|cause| self.failure_of_the_file(cause))?
    }
}

impl Adder {
    fn failure_of_the_mac(&self, cause: enclave::Failure) -> Failure {
        if matches!(cause, enclave::Failure::ScreenLocked(_)) {
            return Failure::ScreenLocked;
        }
        Failure::MacDoesNotOpen {
            file: self.keys.file.clone(),
            cause,
        }
    }

    fn sealed_and_opened(
        &self,
        (fields, value): (&Fields, &Zeroizing<String>),
        keys: &mut AddedKeys,
    ) -> Result<AddedKey, Failure> {
        if keys.key_of_the_mac().is_none() {
            let made = self
                .helper
                .new_asking_keys()
                .map_err(|cause| self.failure_of_the_mac(cause))?;
            keys.keep_the_key_of_the_mac(made.encryption);
        }
        let Some(of_the_mac) = keys.key_of_the_mac() else {
            return Err(self.failure_of_the_mac(enclave::Failure::CiphertextNotOpened));
        };
        let key = AddedKey {
            fields: fields.clone(),
            added: day_in_utc_of(self.keys.now),
            sealed: sealed_for(fields, value, of_the_mac)
                .map_err(|cause| self.keys.failure_of_the_file(cause))?,
            offer: self.offer.clone(),
        };
        let opened = key
            .value_opened_by(&self.helper, of_the_mac)
            .map_err(|cause| self.failure_of_the_mac(cause))?;
        if *opened == **value {
            Ok(key)
        } else {
            Err(self.failure_of_the_mac(enclave::Failure::CiphertextNotOpened))
        }
    }

    fn added(&self, fields: &Fields, value: &Zeroizing<String>) -> Result<Added, Failure> {
        let mut keys = self.keys.keys_without_those_that_ended_long_before()?;
        let before = keys.named(&fields.name, fields.environment.as_deref());
        if before.is_none() && keys.count() >= MOST_KEYS {
            return Err(Failure::Full);
        }
        let key = self.sealed_and_opened((fields, value), &mut keys)?;
        if let Some(before) = &before {
            keys.take_back_the_offer_of(before);
        }
        keys.put(&key)
            .map_err(|cause| self.keys.failure_of_the_file(cause))?;
        self.keys.write_the_line_of(ActOnAnAddedKey::Add, fields)?;
        added_keys::write(&self.keys.file, &keys)
            .map_err(|cause| self.keys.failure_of_the_file(cause))?;
        Ok(Added {
            label: label_of_the_key(fields),
            takes_the_place_of_one: before.is_some(),
        })
    }

    pub fn add(&self, fields: &Fields, input: &mut impl Read) -> Result<Added, Failure> {
        self.keys.check_the_end_of(fields)?;
        let value = value_on(input, fields.scheme)?;
        added_keys::alone_with(&self.keys.file, || self.added(fields, &value))
            .map_err(|cause| self.keys.failure_of_the_file(cause))?
    }

    pub fn add_from(&self, fields: &Fields, input: &Stdin) -> Result<Added, Failure> {
        self.keys.check_the_end_of(fields)?;
        if input.is_terminal() {
            return Err(Failure::ValueFromATerminal);
        }
        self.add(fields, &mut input.lock())
    }
}

fn line_of_an_allowed(key: &NamedKey) -> String {
    let label = label_of(&key.name, key.environment.as_deref());
    format!("{label}  {WORDS_OF_AN_ALLOWED_KEY}")
}

fn line_of(key: &AddedKey, now: SystemTime) -> String {
    let fields = &key.fields;
    let host = fields
        .address
        .as_deref()
        .and_then(host_and_path_of)
        .map(|(host, _path)| host);
    let end = fields.until.map(|until| {
        if fields.has_ended_at(now) {
            format!("끝나는 날 {} (끝남)", text_of_a_day(until))
        } else {
            format!("끝나는 날 {}", text_of_a_day(until))
        }
    });
    [
        Some(label_of_the_key(fields)),
        Some(fields.scheme.name().to_owned()),
        host,
        Some(format!("넣은 날 {}", text_of_a_day(key.added))),
        end,
        key.offer
            .as_ref()
            .map(|_offer| String::from(WORDS_OF_A_WAITING_KEY)),
    ]
    .into_iter()
    .flatten()
    .collect::<Vec<_>>()
    .join("  ")
}

#[must_use]
pub fn lines_of_the_keys(
    added: &AddedKeys,
    mut allowed: Vec<NamedKey>,
    now: SystemTime,
) -> Vec<String> {
    let mut each = added.each_of_the_form();
    each.sort_by(|one, other| {
        (&one.fields.name, &one.fields.environment)
            .cmp(&(&other.fields.name, &other.fields.environment))
    });
    allowed.retain(|key| {
        !each
            .iter()
            .any(|one| one.fields.is_named(&key.name, key.environment.as_deref()))
    });
    allowed.sort();
    allowed.dedup();
    let lines: Vec<String> = each
        .iter()
        .map(|key| line_of(key, now))
        .chain(allowed.iter().map(line_of_an_allowed))
        .collect();
    if lines.is_empty() {
        return vec![String::from(WORDS_OF_NO_ADDED_KEY)];
    }
    lines
}
