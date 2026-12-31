use crate::keys::{key_of_its_fields, FieldsOfAKey, Key, Level};
use crate::places::time_of_a_key_of_a_device;
use serde::{Deserialize, Serialize};
use serde_json::Number;
use std::fmt;
use std::time::{Duration, SystemTime};
use zeroize::Zeroizing;

#[derive(Clone, Deserialize, Serialize)]
pub struct KeyOfADevice {
    pub name: String,
    pub environment: Option<String>,
    pub level: Level,
    pub kind: String,
    pub url: String,
    pub scheme: String,
    pub username: Option<String>,
    pub password: Zeroizing<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Each {
    Use,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum OpensFor {
    #[default]
    #[serde(skip)]
    TheMinutesOfTheQuestion,
    Minutes(Number),
    Each(Each),
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GivenKey {
    #[serde(flatten)]
    pub key: KeyOfADevice,
    #[serde(default)]
    pub opens_for: OpensFor,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct HandedKey {
    pub key: KeyOfADevice,
    pub minutes: Number,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct KeyForTheRun {
    #[serde(flatten)]
    pub key: KeyOfADevice,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
}

fn time_of(minutes: &Number) -> Option<Duration> {
    minutes.as_i64().and_then(time_of_a_key_of_a_device)
}

impl GivenKey {
    #[must_use]
    pub fn is_of_the_form(&self) -> bool {
        let has_a_time = match &self.opens_for {
            OpensFor::TheMinutesOfTheQuestion | OpensFor::Each(Each::Use) => true,
            OpensFor::Minutes(minutes) => time_of(minutes).is_some(),
        };
        has_a_time && self.key.as_a_key().is_some()
    }
}

impl fmt::Debug for KeyOfADevice {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{} of a device", self.name)
    }
}

impl fmt::Debug for KeyForTheRun {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{} for one run", self.key.name)
    }
}

impl fmt::Debug for HandedKey {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{} for {} minutes", self.key.name, self.minutes)
    }
}

impl KeyOfADevice {
    #[must_use]
    pub fn as_a_key(&self) -> Option<Key> {
        key_of_its_fields(FieldsOfAKey {
            kind: self.kind.clone(),
            name: self.name.clone(),
            environment: self.environment.clone(),
            level: self.level,
            address: self.url.clone(),
            scheme: self.scheme.clone(),
            access_key_id: self.username.clone().unwrap_or_default(),
            value: self.password.clone(),
        })
    }
}

impl HandedKey {
    fn held_from(&self, now: SystemTime) -> Option<HeldKey> {
        Some(HeldKey {
            key: self.key.as_a_key()?,
            until: now + time_of(&self.minutes)?,
            account: self.account.clone(),
        })
    }
}

pub struct HeldKey {
    pub key: Key,
    pub until: SystemTime,
    pub account: Option<String>,
}

pub struct KeyGivenForTheRun {
    pub key: Key,
    pub account: Option<String>,
}

impl KeyForTheRun {
    #[must_use]
    pub fn given(&self) -> Option<KeyGivenForTheRun> {
        Some(KeyGivenForTheRun {
            key: self.key.as_a_key()?,
            account: self.account.clone(),
        })
    }
}

impl HeldKey {
    fn is_named(&self, name: &str, environment: Option<&str>) -> bool {
        self.key.name == name && self.key.environment.as_deref() == environment
    }
}

#[must_use]
pub fn held_when_each_fits(handed: &[HandedKey], now: SystemTime) -> Option<Vec<HeldKey>> {
    handed.iter().map(|key| key.held_from(now)).collect()
}

#[derive(Default)]
pub struct KeysOfDevices {
    held: Vec<HeldKey>,
}

impl KeysOfDevices {
    pub fn hold(&mut self, keys: Vec<HeldKey>) {
        for new in keys {
            self.held
                .retain(|held| !held.is_named(&new.key.name, new.key.environment.as_deref()));
            self.held.push(new);
        }
    }

    pub fn close_those_that_ended(&mut self, now: SystemTime) {
        self.held.retain(|held| now < held.until);
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.held.is_empty()
    }

    pub fn each(&self) -> impl Iterator<Item = &HeldKey> {
        self.held.iter()
    }

    #[must_use]
    pub fn named(&self, name: &str, environment: Option<&str>) -> Option<&HeldKey> {
        self.held
            .iter()
            .find(|held| held.is_named(name, environment))
    }
}
