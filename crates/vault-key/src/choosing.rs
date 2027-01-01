use crate::added_keys::OpenedAddedKey;
use crate::keys::Key;
use crate::keys_of_a_device::{KeyGivenForTheRun, KeysOfDevices};
use crate::open::{Access, Open};
use crate::opening::is_of_the_address_and_the_scheme_of;
use crate::protocol::{Act, Names, Why};
use crate::record::By;
use std::time::SystemTime;

pub struct OpenKeys {
    pub of_the_vault: Option<Open>,
    pub of_devices: KeysOfDevices,
    pub added_for_the_ask: Vec<OpenedAddedKey>,
    pub given_for_the_run: Vec<KeyGivenForTheRun>,
}

pub enum Source {
    TheVault,
    TheVaultForTheRunAlone,
    TheVaultWithoutAnApproval,
    ADevice {
        until: SystemTime,
        account: Option<String>,
    },
    ADeviceForTheRunAlone {
        account: Option<String>,
    },
    BroughtByTheRun {
        until: Option<SystemTime>,
        by: By,
        account: Option<String>,
    },
}

const TROUBLE_OF_AN_ADDED_KEY: &str = "넣은 키가 키의 형식이 아닙니다";

pub struct Chosen {
    pub key: Key,
    pub source: Source,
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

fn waits_for_a_person(chosen: &Result<Chosen, Why>) -> bool {
    match chosen {
        Ok(chosen) => matches!(chosen.source, Source::TheVaultWithoutAnApproval),
        Err(why) => is_of_a_key_that_is_not_open(why),
    }
}

impl OpenKeys {
    fn of_a_device(&self, (name, environment): (&str, Option<&str>)) -> Option<Chosen> {
        self.of_devices.named(name, environment).map(|held| Chosen {
            key: held.key.clone(),
            source: Source::ADevice {
                until: held.until,
                account: held.account.clone(),
            },
        })
    }

    fn of_the_vault(
        &self,
        (name, environment): (&str, Option<&str>),
        now: SystemTime,
    ) -> Result<Chosen, Why> {
        let open = self.of_the_vault.as_ref().ok_or(Why::KeysNotOpen)?;
        let key = open.the_one_key(name, environment)?;
        let source = match open.access_to(&key, now) {
            Access::WithoutAPerson => Source::TheVault,
            Access::ForTheRunAlone => Source::TheVaultForTheRunAlone,
            Access::AfterAnApproval => Source::TheVaultWithoutAnApproval,
            Access::AfterAnOpening => return Err(Why::KeysNotOpen),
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
                .map(|key| {
                    let (by, account) = opened.by_what_it_is_used();
                    Chosen {
                        key,
                        source: Source::BroughtByTheRun {
                            until: opened.end(),
                            by,
                            account,
                        },
                    }
                })
                .ok_or_else(|| Why::Trouble {
                    message: String::from(TROUBLE_OF_AN_ADDED_KEY),
                }),
        )
    }

    fn given_for_the_run(&self, (name, environment): (&str, Option<&str>)) -> Option<Chosen> {
        self.given_for_the_run
            .iter()
            .find(|given| given.key.name == name && given.key.environment.as_deref() == environment)
            .map(|given| Chosen {
                key: given.key.clone(),
                source: Source::ADeviceForTheRunAlone {
                    account: given.account.clone(),
                },
            })
    }

    #[must_use]
    pub fn names_that_are_not_open(
        &self,
        names: &Names,
        for_the_act_at: (Act, SystemTime),
    ) -> Names {
        let mut not_open = names
            .each()
            .zip(self.each_chosen(names, for_the_act_at))
            .filter(|(_, chosen)| waits_for_a_person(chosen))
            .map(|(name, _)| name.clone());
        match not_open.next() {
            Some(first) => Names {
                name: first,
                then: not_open.collect(),
                environment: names.environment.clone(),
            },
            None => names.clone(),
        }
    }

    #[must_use]
    pub fn wait_for_an_opening(&self, names: &Names, for_the_act_at: (Act, SystemTime)) -> bool {
        let chosen = self.each_chosen(names, for_the_act_at);
        let is_refused = chosen
            .iter()
            .any(|chosen| chosen.is_err() && !waits_for_a_person(chosen));
        !is_refused
            && chosen
                .iter()
                .any(|chosen| matches!(chosen, Err(Why::KeysNotOpen)))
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
            Ok(chosen) => !matches!(chosen.source, Source::TheVaultWithoutAnApproval),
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
        names
            .each()
            .enumerate()
            .map(|(place, name)| {
                if names.each().take(place).any(|before| before == name) {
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
        for (name, chosen) in names.each().zip(chosen) {
            if waits_for_a_person(&chosen) {
                needed.push(name.clone());
            } else {
                chosen?;
            }
        }
        Ok(needed)
    }

    pub fn close_those_that_ended(&mut self, now: SystemTime) {
        self.of_the_vault = self.of_the_vault.take().filter(|open| open.goes_on(now));
        if let Some(open) = &mut self.of_the_vault {
            open.drop_the_values_that_wait_for_an_opening(now);
        }
        self.of_devices.close_those_that_ended(now);
    }

    #[must_use]
    pub fn are_all_closed(&self) -> bool {
        self.of_the_vault.is_none() && self.of_devices.is_empty()
    }
}
