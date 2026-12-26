use super::adding::{confirm_the_change_of, refusal_of_one_that_went};
use super::failure::Failure;
use super::naming::{
    environment_of, has_the_name, identifier_of, keys_named, the_entry_now,
    the_key_of_an_environment, with_its_environment,
};
use super::refusal::Refusal;
use super::session::Session;
use crate::command_line::{EntryToAdd, LevelToGive};
use vault_file::entry::{Entry, Field};
use vault_file::keys::{
    is_an_address_for_a_new_key, Scheme, KIND_OF_A_KEY, LEVEL_OF_AN_ASKED_KEY, LEVEL_OF_A_MAKER,
};
use vault_file::moment;
use zeroize::Zeroizing;

const ENVIRONMENT_THAT_IS_ASKED_FOR: &str = "production";
const LEVEL_OF_AN_OPEN_KEY: &str = "";
const ASKED_AT_EACH_USE: &str = " 이 키는 쓸 때마다 인증을 묻습니다.";
const MAKES_OTHER_KEYS: &str =
    " 이 키는 명령에 주지 않고, 금고가 같은 서비스의 새 키를 만들 때만 씁니다.";
const LEVEL_COUNTS_LATER: &str =
    " 바뀐 단계는 키를 다음에 열 때부터 적용됩니다. 바로 적용하려면 vault-key lock 을 실행하세요.";

struct Key {
    name: String,
    scheme: Scheme,
    address: String,
    environment: String,
    level: Option<&'static str>,
}

struct Value {
    access_key_id: String,
    secret: Zeroizing<String>,
    moment: String,
}

fn refuse_an_entry_with_a_passkey(entry: &Entry) -> Result<(), Refusal> {
    if entry.is_a_key() || !entry.has_a_passkey() {
        return Ok(());
    }
    Err(Refusal::HasAPasskey {
        name: entry.text(Field::Title).to_owned(),
    })
}

fn word_of(level: LevelToGive) -> &'static str {
    match level {
        LevelToGive::Asked => LEVEL_OF_AN_ASKED_KEY,
        LevelToGive::Open => LEVEL_OF_AN_OPEN_KEY,
        LevelToGive::Maker => LEVEL_OF_A_MAKER,
    }
}

fn words_of_the_level(before: Option<&str>, now: &str) -> String {
    let what_it_does = match now {
        LEVEL_OF_AN_ASKED_KEY => ASKED_AT_EACH_USE,
        LEVEL_OF_A_MAKER => MAKES_OTHER_KEYS,
        _ => "",
    };
    let changed = if before.is_some_and(|before| before != now) {
        LEVEL_COUNTS_LATER
    } else {
        ""
    };
    format!("{what_it_does}{changed}")
}

impl Key {
    fn from(wanted: &EntryToAdd, name: &str) -> Result<Self, Refusal> {
        let scheme = wanted.scheme.as_deref().unwrap_or_default();
        let scheme =
            Scheme::of_the_name(scheme).ok_or_else(|| Refusal::NotAScheme(scheme.to_owned()))?;
        let address = wanted.url.clone().ok_or(Refusal::NoAddressOfAKey)?;
        if !is_an_address_for_a_new_key(&address) {
            return Err(Refusal::NotAnAddressOfAKey(address));
        }
        let environment = environment_of(wanted.environment.as_ref())?;
        let level = match wanted.levels.as_slice() {
            [] => None,
            [level] => Some(word_of(*level)),
            [_, ..] => return Err(Refusal::MoreThanOneLevel),
        };
        Ok(Self {
            name: name.to_owned(),
            scheme,
            address,
            environment,
            level,
        })
    }

    fn entry_that_it_replaces(&self, entries: &[Entry]) -> Result<Option<Entry>, Refusal> {
        let keys = keys_named(entries, &self.name);
        let same = the_key_of_an_environment(&keys, &self.environment)?;
        if same.is_some() {
            return Ok(same);
        }
        let login = entries
            .iter()
            .find(|entry| !entry.is_a_key() && has_the_name(entry, &self.name));
        login.map(refuse_an_entry_with_a_passkey).transpose()?;
        Ok(login.cloned())
    }

    fn ask_for_its_value(&self, session: &mut Session) -> Result<Value, Failure> {
        let access_key_id = match self.scheme {
            Scheme::Sigv4 => session.ask("액세스 키 ID: ")?,
            Scheme::XApiKey | Scheme::ApikeyAndBearer | Scheme::Bearer => String::new(),
        };
        if self.scheme == Scheme::Sigv4 && access_key_id.is_empty() {
            return Err(Failure::Refused(Refusal::NoAccessKeyId));
        }
        Ok(Value {
            access_key_id,
            secret: session.new_value("키 값")?,
            moment: moment::now(),
        })
    }

    fn level_after(&self, before: Option<&str>) -> String {
        let unless_told = if self.environment == ENVIRONMENT_THAT_IS_ASKED_FOR {
            LEVEL_OF_AN_ASKED_KEY
        } else {
            LEVEL_OF_AN_OPEN_KEY
        };
        self.level.or(before).unwrap_or(unless_told).to_owned()
    }

    fn put_into(&self, entry: &mut Entry, value: &Value) -> String {
        let level_before = entry
            .is_a_key()
            .then(|| entry.text(Field::Level).to_owned());
        let level = self.level_after(level_before.as_deref());
        entry.replace_the_password(&value.secret, &value.moment);
        if level_before.is_none() {
            entry.drop_the_fields_of_a_change();
        }
        entry.set(Field::Kind, KIND_OF_A_KEY);
        entry.set(Field::Scheme, self.scheme.name());
        entry.set(Field::Url, &self.address);
        entry.set(Field::Username, &value.access_key_id);
        entry.set(Field::Environment, &self.environment);
        entry.set(Field::Level, &level);
        entry.set(Field::UpdatedAt, &value.moment);
        words_of_the_level(level_before.as_deref(), &level)
    }

    fn add(&self, session: &mut Session) -> Result<(), Failure> {
        let unlocked = session.unlock()?;
        let existing = self
            .entry_that_it_replaces(&unlocked.entries)
            .map_err(Failure::Refused)?;
        if let Some(existing) = &existing {
            confirm_the_change_of(session, existing)?;
        }
        let value = self.ask_for_its_value(session)?;

        let mut of_the_level = String::new();
        session.save_the_entries(&unlocked.key, |mut entries| {
            if let Some(existing) = &existing {
                let entry = the_entry_now(&mut entries, identifier_of(existing))
                    .ok_or_else(|| Failure::Refused(refusal_of_one_that_went(existing)))?;
                refuse_an_entry_with_a_passkey(entry).map_err(Failure::Refused)?;
                of_the_level = self.put_into(entry, &value);
                return Ok(entries);
            }
            let mut entry = Entry::new_at(&value.moment).map_err(Failure::NoIdentifier)?;
            entry.set(Field::Title, &self.name);
            of_the_level = self.put_into(&mut entry, &value);
            entries.push(entry);
            Ok(entries)
        })?;
        session.terminal.say(&format!(
            "{}{}.{of_the_level}",
            if existing.is_some() {
                "수정했습니다: "
            } else {
                "저장했습니다: "
            },
            with_its_environment(&self.name, &self.environment)
        ));
        Ok(())
    }
}

pub fn add_a_key(session: &mut Session, wanted: &EntryToAdd, name: &str) -> Result<(), Failure> {
    Key::from(wanted, name)
        .map_err(Failure::Refused)?
        .add(session)
}
