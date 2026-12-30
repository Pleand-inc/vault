use crate::asked_keys::{Importance, KeyType};
use crate::sealed::{open, Sealed, IV_BYTES};
use crate::unlocking::VaultKey;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Deserialize;
use std::time::Duration;

const SECONDS_OF_A_MINUTE: u64 = 60;
const MINUTES_OF_AN_HOUR: u64 = 60;
const MINUTES_OF_A_DAY: u64 = 24 * MINUTES_OF_AN_HOUR;
const MINUTES_OF_A_MONTH: u64 = 30 * MINUTES_OF_A_DAY;
const MINUTES_OF_A_YEAR: u64 = 365 * MINUTES_OF_A_DAY;
const MOST_MINUTES: u64 = 10 * MINUTES_OF_A_YEAR;
const FEWEST_BYTES_OF_A_CIPHERTEXT: usize = 16;

const fn time_of(minutes: u64) -> Duration {
    Duration::from_secs(minutes * SECONDS_OF_A_MINUTE)
}

const USUAL_FROM_THE_START: Duration = time_of(8 * MINUTES_OF_AN_HOUR);
pub const IMPORTANT_FROM_THE_START: Duration = time_of(15);
const MOST_TIME_OF_A_KEY_THAT_CHANGES_BY_ITSELF: Duration = time_of(7 * MINUTES_OF_A_DAY);

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Unit {
    Minute,
    Hour,
    Day,
    Month,
    Year,
}

impl Unit {
    fn minutes(self) -> u64 {
        match self {
            Self::Minute => 1,
            Self::Hour => MINUTES_OF_AN_HOUR,
            Self::Day => MINUTES_OF_A_DAY,
            Self::Month => MINUTES_OF_A_MONTH,
            Self::Year => MINUTES_OF_A_YEAR,
        }
    }
}

#[derive(Clone, Copy, Deserialize)]
struct Period {
    count: u64,
    unit: Unit,
}

impl Period {
    fn time(self) -> Option<Duration> {
        self.count
            .checked_mul(self.unit.minutes())
            .filter(|minutes| (1..=MOST_MINUTES).contains(minutes))
            .map(time_of)
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Each {
    Use,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum WrittenForImportantKeys {
    EachUse {
        #[serde(rename = "each")]
        _each: Each,
    },
    For(Period),
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WrittenSettings {
    usual: Period,
    important: WrittenForImportantKeys,
    important_types: Vec<String>,
}

#[derive(Deserialize)]
struct WrittenSettingsOfACompany {
    company: String,
    #[serde(flatten)]
    settings: WrittenSettings,
}

#[derive(Deserialize)]
struct WrittenSettingsOfTheOwners {
    person: WrittenSettings,
    companies: Vec<WrittenSettingsOfACompany>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TimeOfAnImportantKey {
    EachUse,
    For(Duration),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SettingsOfAnOwner {
    pub usual: Duration,
    pub important: TimeOfAnImportantKey,
    pub importance: Importance,
}

impl WrittenSettings {
    fn read(self) -> Option<SettingsOfAnOwner> {
        if self.usual.unit == Unit::Minute {
            return None;
        }
        Some(SettingsOfAnOwner {
            usual: self.usual.time()?,
            important: match self.important {
                WrittenForImportantKeys::EachUse { .. } => TimeOfAnImportantKey::EachUse,
                WrittenForImportantKeys::For(period) => TimeOfAnImportantKey::For(period.time()?),
            },
            importance: Importance::of(
                self.important_types
                    .iter()
                    .filter_map(|word| KeyType::of_the_word(word))
                    .collect(),
            ),
        })
    }
}

impl SettingsOfAnOwner {
    fn from_the_start() -> Self {
        Self {
            usual: USUAL_FROM_THE_START,
            important: TimeOfAnImportantKey::For(IMPORTANT_FROM_THE_START),
            importance: Importance::of_the_six_types(),
        }
    }

    #[must_use]
    pub fn for_a_key_that_changes_by_itself(self) -> Self {
        Self {
            usual: self.usual.min(MOST_TIME_OF_A_KEY_THAT_CHANGES_BY_ITSELF),
            important: match self.important {
                TimeOfAnImportantKey::EachUse => TimeOfAnImportantKey::EachUse,
                TimeOfAnImportantKey::For(time) => {
                    TimeOfAnImportantKey::For(time.min(MOST_TIME_OF_A_KEY_THAT_CHANGES_BY_ITSELF))
                }
            },
            importance: self.importance,
        }
    }
}

struct SettingsOfACompany {
    company: String,
    settings: SettingsOfAnOwner,
}

pub struct SettingsOfTheOwners {
    person: SettingsOfAnOwner,
    companies: Vec<SettingsOfACompany>,
}

impl WrittenSettingsOfACompany {
    fn read(self) -> Option<SettingsOfACompany> {
        if self.company.is_empty() {
            return None;
        }
        Some(SettingsOfACompany {
            company: self.company,
            settings: self.settings.read()?,
        })
    }
}

impl SettingsOfTheOwners {
    #[must_use]
    pub fn from_the_start() -> Self {
        Self {
            person: SettingsOfAnOwner::from_the_start(),
            companies: Vec::new(),
        }
    }

    #[must_use]
    pub fn read(text: &[u8]) -> Option<Self> {
        let written: WrittenSettingsOfTheOwners = serde_json::from_slice(text).ok()?;
        Some(Self {
            person: written.person.read()?,
            companies: written
                .companies
                .into_iter()
                .map(WrittenSettingsOfACompany::read)
                .collect::<Option<_>>()?,
        })
    }

    #[must_use]
    pub fn of(&self, company: Option<&str>) -> SettingsOfAnOwner {
        let Some(company) = company else {
            return self.person.clone();
        };
        self.companies
            .iter()
            .find(|each| each.company == company)
            .map_or_else(SettingsOfAnOwner::from_the_start, |each| {
                each.settings.clone()
            })
    }
}

#[must_use]
pub fn settings_in_the_copy(
    copy: &Sealed,
    key: &VaultKey,
    (vault, asking_device): (&str, &str),
) -> Option<SettingsOfTheOwners> {
    let bound_to = format!("vault-key/settings-of-the-keys/v1/{vault}/{asking_device}");
    let text = open(key.bytes(), copy, &bound_to).ok()?;
    SettingsOfTheOwners::read(&text)
}

#[must_use]
pub fn is_of_the_form_of_a_copy(copy: &Sealed) -> bool {
    let has_bytes = |text: &str, are_enough: fn(usize) -> bool| {
        STANDARD
            .decode(text)
            .is_ok_and(|bytes| are_enough(bytes.len()))
    };
    has_bytes(&copy.iv, |length| length == IV_BYTES)
        && has_bytes(&copy.ct, |length| length >= FEWEST_BYTES_OF_A_CIPHERTEXT)
}
