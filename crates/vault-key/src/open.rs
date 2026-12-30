use crate::keys::{keys_of, Key, KeyOfTheVault, Level};
use crate::protocol::{AskedKeys, GroupOfOpenKeys, Names, OpenKey, OpenKeysOfTheVault, Why};
use crate::record::By;
use crate::times::{time_after_a_code, Times};
use crate::vault_file::Entry;
use ::vault_file::settings_of_the_keys::TimeOfAnImportantKey;
use std::collections::BTreeSet;
use std::time::{SystemTime, SystemTimeError, UNIX_EPOCH};
use zeroize::Zeroizing;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Way {
    ByAPresence,
    ByACode,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum EndOfAnApproval {
    WithTheRun,
    At(SystemTime),
}

pub enum Access {
    WithoutAPerson,
    ForTheRunAlone,
    AfterAnApproval,
    AfterAnOpening,
}

struct NameOfAKey {
    name: String,
    environment: Option<String>,
}

struct ApprovalOfTheOpening {
    of: NameOfAKey,
    end: EndOfAnApproval,
}

struct HeldKey {
    held: KeyOfTheVault,
    until: Option<SystemTime>,
    by: By,
}

pub struct Open {
    keys: Vec<HeldKey>,
    window: Option<SystemTime>,
    way: Way,
    approval_of_the_opening: Option<ApprovalOfTheOpening>,
    key_of_the_run_alone: Option<NameOfAKey>,
}

impl NameOfAKey {
    fn of(key: &Key) -> Self {
        Self {
            name: key.name.clone(),
            environment: key.environment.clone(),
        }
    }

    fn is_of(&self, key: &Key) -> bool {
        self.name == key.name && self.environment == key.environment
    }
}

impl HeldKey {
    fn opened(held: KeyOfTheVault, times: &Times, (opened_at, way): (SystemTime, Way)) -> Self {
        let (time, by) = match (held.key.level, way) {
            (Level::Open, Way::ByAPresence) => (Some(times.of_a_usual_key(&held)), By::Window),
            (Level::Open, Way::ByACode) => (Some(times.of_a_usual_key(&held)), By::Code),
            (Level::Asked, Way::ByAPresence) => (None, By::Presence),
            (Level::Asked, Way::ByACode) => (
                Some(time_after_a_code(times.of_an_asked_key(&held))),
                By::Code,
            ),
        };
        Self {
            until: time.map(|time| opened_at + time),
            by,
            held,
        }
    }

    fn is(&self, key: &Key) -> bool {
        self.held.key.name == key.name && self.held.key.environment == key.environment
    }

    fn end_when_open(&self, now: SystemTime) -> Option<SystemTime> {
        self.until.filter(|until| now < *until)
    }

    fn is_open(&self, now: SystemTime) -> bool {
        self.end_when_open(now).is_some()
    }
}

fn end_after(time: TimeOfAnImportantKey, given_at: SystemTime) -> EndOfAnApproval {
    match time {
        TimeOfAnImportantKey::EachUse => EndOfAnApproval::WithTheRun,
        TimeOfAnImportantKey::For(time) => EndOfAnApproval::At(given_at + time),
    }
}

fn environments_of(keys: &[&Key]) -> Vec<String> {
    keys.iter()
        .filter_map(|key| key.environment.clone())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}

pub fn unix_time_of(moment: SystemTime) -> Result<u64, SystemTimeError> {
    moment
        .duration_since(UNIX_EPOCH)
        .map(|since| since.as_secs())
}

pub fn open_key(key: &Key, until: SystemTime) -> Result<OpenKey, SystemTimeError> {
    Ok(OpenKey {
        name: key.name.clone(),
        environment: key.environment.clone(),
        unix_time: unix_time_of(until)?,
    })
}

impl Open {
    #[must_use]
    pub fn new(entries: Vec<Entry>, times: &Times, opened: (SystemTime, Way)) -> Self {
        let (opened_at, way) = opened;
        Self {
            keys: keys_of(entries, &|company: Option<&str>| {
                times.importance_for(company)
            })
            .into_iter()
            .map(|held| HeldKey::opened(held, times, opened))
            .collect(),
            window: times.window().map(|window| opened_at + window),
            way,
            approval_of_the_opening: None,
            key_of_the_run_alone: None,
        }
    }

    pub fn the_one_key(&self, name: &str, environment: Option<&str>) -> Result<Key, Why> {
        let of_the_name: Vec<&Key> = self
            .keys
            .iter()
            .map(|each| &each.held.key)
            .filter(|key| key.name == name)
            .collect();
        let named: Vec<&Key> = of_the_name
            .iter()
            .copied()
            .filter(|key| key.environment.as_deref() == environment)
            .collect();
        match named.as_slice() {
            [] if of_the_name.is_empty() => Err(Why::NoKey {
                name: name.to_owned(),
            }),
            [] => Err(Why::NoKeyForTheEnvironment {
                name: name.to_owned(),
                environment: environment.map(str::to_owned),
                environments: environments_of(&of_the_name),
                has_one_without: of_the_name.iter().any(|key| key.environment.is_none()),
            }),
            [key] => Ok((*key).clone()),
            [_, _, ..] => Err(Why::TwoKeys {
                name: name.to_owned(),
            }),
        }
    }

    fn of_the_level(&self, level: Level) -> impl Iterator<Item = &HeldKey> {
        self.keys
            .iter()
            .filter(move |each| each.held.key.level == level)
    }

    fn the_held(&self, key: &Key) -> Option<&HeldKey> {
        self.keys.iter().find(|each| each.is(key))
    }

    #[must_use]
    pub fn as_it_was_read(&self, key: &Key) -> Option<&KeyOfTheVault> {
        self.the_held(key).map(|each| &each.held)
    }

    #[must_use]
    pub fn end_of(&self, key: &Key, now: SystemTime) -> Option<SystemTime> {
        self.the_held(key)?.end_when_open(now)
    }

    #[must_use]
    pub fn by_what_it_was_opened(&self, key: &Key) -> Option<By> {
        self.the_held(key).map(|each| each.by)
    }

    #[must_use]
    pub fn window(&self) -> Option<SystemTime> {
        self.window
    }

    fn waits_for_an_opening(&self, held: &HeldKey, now: SystemTime) -> bool {
        let no_usual_key_is_open = || {
            self.window.is_none() && !self.of_the_level(Level::Open).any(|each| each.is_open(now))
        };
        !held.is_open(now)
            && match held.held.key.level {
                Level::Open => true,
                Level::Asked => no_usual_key_is_open(),
            }
    }

    #[must_use]
    pub fn access_to(&self, key: &Key, now: SystemTime) -> Access {
        let is_of_the_run_alone = self
            .key_of_the_run_alone
            .as_ref()
            .is_some_and(|alone| alone.is_of(key));
        match self.the_held(key) {
            Some(held) if held.is_open(now) => Access::WithoutAPerson,
            Some(_) if is_of_the_run_alone => Access::ForTheRunAlone,
            Some(held) if !self.waits_for_an_opening(held, now) => Access::AfterAnApproval,
            Some(_) | None => Access::AfterAnOpening,
        }
    }

    #[must_use]
    pub fn needs_a_new_code(&self) -> bool {
        self.way == Way::ByACode
    }

    #[must_use]
    pub fn closes_with_the_window_of_a_code(&self) -> bool {
        self.way == Way::ByACode && self.window.is_some()
    }

    pub fn note_the_approval_of_the_opening(
        &mut self,
        names: &Names,
        (times, given_at): (&Times, SystemTime),
    ) {
        let first = self
            .the_one_key(&names.name, names.environment.as_deref())
            .ok()
            .filter(|key| key.level == Level::Asked);
        self.approval_of_the_opening = first.as_ref().and_then(|key| {
            Some(ApprovalOfTheOpening {
                of: NameOfAKey::of(key),
                end: end_after(times.of_an_asked_key(self.as_it_was_read(key)?), given_at),
            })
        });
    }

    pub fn forget_the_approval_of_the_opening(&mut self) {
        self.approval_of_the_opening = None;
    }

    pub fn give_the_run_what_the_opening_approved(&mut self) {
        let Some(ApprovalOfTheOpening { of, end }) = self.approval_of_the_opening.take() else {
            return;
        };
        match end {
            EndOfAnApproval::WithTheRun => self.key_of_the_run_alone = Some(of),
            EndOfAnApproval::At(until) => self.open_until(&of, until),
        }
    }

    pub fn forget_the_key_of_the_run_alone(&mut self) {
        self.key_of_the_run_alone = None;
    }

    fn open_until(&mut self, approved: &NameOfAKey, until: SystemTime) {
        for each in &mut self.keys {
            if approved.is_of(&each.held.key) {
                each.until = Some(until);
                each.by = By::Presence;
            }
        }
    }

    pub fn approve(
        &mut self,
        key: &Key,
        (time, given_at): (TimeOfAnImportantKey, SystemTime),
    ) -> EndOfAnApproval {
        let end = end_after(time, given_at);
        if let EndOfAnApproval::At(until) = end {
            self.open_until(&NameOfAKey::of(key), until);
        }
        end
    }

    pub fn give_each_key_its_own_end(&mut self) {
        let Some(window) = self.window.take() else {
            return;
        };
        for each in &mut self.keys {
            each.until = each.until.map(|until| until.min(window));
        }
    }

    pub fn keep_the_asked_keys_of(&mut self, before: &Self, now: SystemTime) {
        if before.window.is_none() {
            self.give_each_key_its_own_end();
        }
        for each in &mut self.keys {
            let open_before = before.the_held(&each.held.key).filter(|before| {
                each.held.key.level == Level::Asked
                    && before.held.key.level == Level::Asked
                    && before.is_open(now)
            });
            if let Some(before) = open_before {
                each.until = before.until;
                each.by = before.by;
            }
        }
    }

    #[must_use]
    pub fn goes_on(&self, now: SystemTime) -> bool {
        self.window.map_or_else(
            || {
                self.approval_of_the_opening.is_some()
                    || self.keys.iter().any(|each| each.is_open(now))
            },
            |window| now < window,
        )
    }

    pub fn drop_the_values_that_wait_for_an_opening(&mut self, now: SystemTime) {
        if self.window.is_some() || self.approval_of_the_opening.is_some() {
            return;
        }
        let waiting: Vec<bool> = self
            .keys
            .iter()
            .map(|each| self.waits_for_an_opening(each, now))
            .collect();
        for (each, waits) in self.keys.iter_mut().zip(waiting) {
            if waits {
                each.held.key.value = Zeroizing::default();
            }
        }
    }

    pub fn last_end_of_the_usual_keys(
        &self,
        now: SystemTime,
    ) -> Result<Option<u64>, SystemTimeError> {
        self.window
            .or_else(|| {
                self.of_the_level(Level::Open)
                    .filter_map(|each| each.end_when_open(now))
                    .max()
            })
            .map(unix_time_of)
            .transpose()
    }

    pub fn asked_keys_of_a_code(
        &self,
        now: SystemTime,
    ) -> Result<Option<AskedKeys>, SystemTimeError> {
        if self.way == Way::ByAPresence || self.of_the_level(Level::Asked).next().is_none() {
            return Ok(None);
        }
        let first_end = self
            .of_the_level(Level::Asked)
            .filter_map(|each| each.end_when_open(now))
            .min();
        first_end.map_or(Ok(Some(AskedKeys::Closed)), |until| {
            let until = self.window.map_or(until, |window| window.min(until));
            unix_time_of(until).map(|unix_time| Some(AskedKeys::OpenUntil { unix_time }))
        })
    }

    fn group(&self, level: Level, now: SystemTime) -> Result<GroupOfOpenKeys, SystemTimeError> {
        Ok(GroupOfOpenKeys {
            keys: self
                .of_the_level(level)
                .filter_map(|each| Some((&each.held.key, each.end_when_open(now)?)))
                .map(|(key, until)| open_key(key, until))
                .collect::<Result<_, _>>()?,
            is_whole: self.of_the_level(level).all(|each| each.is_open(now)),
        })
    }

    pub fn keys_with_their_own_ends(
        &self,
        now: SystemTime,
    ) -> Result<Option<Box<OpenKeysOfTheVault>>, SystemTimeError> {
        if self.window.is_some() {
            return Ok(None);
        }
        Ok(Some(Box::new(OpenKeysOfTheVault {
            usual: self.group(Level::Open, now)?,
            asked: self.group(Level::Asked, now)?,
        })))
    }
}
