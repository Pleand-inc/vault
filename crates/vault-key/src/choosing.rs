use crate::added_keys::OpenedAddedKey;
use crate::keys::Key;
use crate::keys_of_a_device::KeysOfDevices;
use crate::opening::{is_of_the_address_and_the_scheme_of, Open};
use crate::protocol::{Act, Names, Why};
use std::iter;
use std::time::SystemTime;

pub struct OpenKeys {
    pub of_the_vault: Option<Open>,
    pub of_devices: KeysOfDevices,
    pub added_for_the_ask: Vec<OpenedAddedKey>,
    pub given_for_the_run: Vec<Key>,
}

pub enum Source {
    TheVault,
    TheVaultWithoutAnApproval,
    ADevice { until: SystemTime },
    ADeviceForTheRunAlone,
    Added { until: Option<SystemTime> },
}

const TROUBLE_OF_AN_ADDED_KEY: &str = "넣은 키가 키의 형식이 아닙니다";

pub struct Chosen {
    pub key: Key,
    pub source: Source,
}

fn names_of_each(names: &Names) -> impl Iterator<Item = &String> {
    iter::once(&names.name).chain(&names.then)
}

fn is_of_a_key_that_is_not_open(why: &Why) -> bool {
    match why {
        Why::NoKey { .. } | Why::NoKeyForTheEnvironment { .. } | Why::KeysNotOpen => true,
        Why::NotEnrolled
        | Why::PresenceRefused
        | Why::PresenceStale
        | Why::WindowOutOfRange { .. }
        | Why::TwoKeys { .. }
        | Why::NamedTwice { .. }
        | Why::KeysDiffer { .. }
        | Why::NewCodeNeeded { .. }
        | Why::AskedKeyAtAStandingAddress { .. }
        | Why::NotRecorded { .. }
        | Why::Trouble { .. } => false,
    }
}

impl OpenKeys {
    fn of_a_device(&self, (name, environment): (&str, Option<&str>)) -> Option<Chosen> {
        self.of_devices.named(name, environment).map(|held| Chosen {
            key: held.key.clone(),
            source: Source::ADevice { until: held.until },
        })
    }

    fn of_the_vault(
        &self,
        (name, environment): (&str, Option<&str>),
        now: SystemTime,
    ) -> Result<Chosen, Why> {
        let open = self.of_the_vault.as_ref().ok_or(Why::KeysNotOpen)?;
        let key = open.the_one_key(name, environment)?;
        let source = if open.gives_without_a_person(&key, now) {
            Source::TheVault
        } else {
            Source::TheVaultWithoutAnApproval
        };
        Ok(Chosen { key, source })
    }

    fn of_the_added(
        &self,
        (name, environment): (&str, Option<&str>),
    ) -> Option<Result<Chosen, Why>> {
        let opened = self
            .added_for_the_ask
            .iter()
            .find(|opened| opened.is_named(name, environment))?;
        Some(
            opened
                .as_a_key()
                .map(|key| Chosen {
                    key,
                    source: Source::Added {
                        until: opened.end(),
                    },
                })
                .ok_or_else(|| Why::Trouble {
                    message: String::from(TROUBLE_OF_AN_ADDED_KEY),
                }),
        )
    }

    fn given_for_the_run(&self, (name, environment): (&str, Option<&str>)) -> Option<Chosen> {
        self.given_for_the_run
            .iter()
            .find(|key| key.name == name && key.environment.as_deref() == environment)
            .map(|key| Chosen {
                key: key.clone(),
                source: Source::ADeviceForTheRunAlone,
            })
    }

    #[must_use]
    pub fn names_that_come_with_no_key(&self, names: &Names) -> Names {
        let environment = names.environment.as_deref();
        let mut of_the_vault = names_of_each(names)
            .filter(|name| {
                let asked = (name.as_str(), environment);
                self.of_the_added(asked).is_none() && self.given_for_the_run(asked).is_none()
            })
            .cloned();
        match of_the_vault.next() {
            Some(first) => Names {
                name: first,
                then: of_the_vault.collect(),
                environment: names.environment.clone(),
            },
            None => names.clone(),
        }
    }

    fn chosen(
        &self,
        asked: (&str, Option<&str>),
        (act, now): (Act, SystemTime),
    ) -> Result<Chosen, Why> {
        if let Some(added) = self.of_the_added(asked) {
            return added;
        }
        if let Some(given) = self.given_for_the_run(asked) {
            return Ok(given);
        }
        let of_the_vault = self.of_the_vault(asked, now);
        let goes_first = match &of_the_vault {
            Ok(chosen) => matches!(chosen.source, Source::TheVault),
            Err(why) => !is_of_a_key_that_is_not_open(why),
        };
        if goes_first || act == Act::Stand {
            return of_the_vault;
        }
        self.of_a_device(asked).map_or(of_the_vault, Ok)
    }

    #[must_use]
    pub fn each_chosen(
        &self,
        names: &Names,
        for_the_act_at: (Act, SystemTime),
    ) -> Vec<Result<Chosen, Why>> {
        let mut first: Option<Key> = None;
        names_of_each(names)
            .enumerate()
            .map(|(place, name)| {
                if names_of_each(names)
                    .take(place)
                    .any(|before| before == name)
                {
                    return Err(Why::NamedTwice { name: name.clone() });
                }
                let chosen = self.chosen((name, names.environment.as_deref()), for_the_act_at)?;
                let first = first.get_or_insert_with(|| chosen.key.clone());
                if is_of_the_address_and_the_scheme_of(&chosen.key, first) {
                    Ok(chosen)
                } else {
                    Err(Why::KeysDiffer { name: name.clone() })
                }
            })
            .collect()
    }

    pub fn names_that_need_a_person(
        &self,
        names: &Names,
        now: SystemTime,
    ) -> Result<Vec<String>, Why> {
        let mut needed = Vec::new();
        let chosen = self.each_chosen(names, (Act::Run, now));
        for (name, chosen) in names_of_each(names).zip(chosen) {
            let needs_a_person = match chosen {
                Ok(chosen) => matches!(chosen.source, Source::TheVaultWithoutAnApproval),
                Err(why) if is_of_a_key_that_is_not_open(&why) => true,
                Err(why) => return Err(why),
            };
            if needs_a_person {
                needed.push(name.clone());
            }
        }
        Ok(needed)
    }

    pub fn close_those_that_ended(&mut self, now: SystemTime) {
        self.of_the_vault = self.of_the_vault.take().filter(|open| now < open.until);
        self.of_devices.close_those_that_ended(now);
    }

    #[must_use]
    pub fn are_all_closed(&self) -> bool {
        self.of_the_vault.is_none() && self.of_devices.is_empty()
    }
}
