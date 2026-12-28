use crate::keys::{key_of_its_fields, FieldsOfAKey, Key, Level};
use crate::places::{time_of_a_window, time_of_an_approval_of};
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

#[derive(Clone, Deserialize, Serialize)]
pub struct HandedKey {
    pub key: KeyOfADevice,
    pub minutes: Number,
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
    fn time(&self) -> Option<Duration> {
        let minutes = self.minutes.as_i64()?;
        match self.key.level {
            Level::Open => time_of_a_window(minutes),
            Level::Asked => time_of_an_approval_of(minutes),
        }
    }

    fn held_from(&self, now: SystemTime) -> Option<HeldKey> {
        Some(HeldKey {
            key: self.key.as_a_key()?,
            until: now + self.time()?,
        })
    }
}

pub struct HeldKey {
    pub key: Key,
    pub until: SystemTime,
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
