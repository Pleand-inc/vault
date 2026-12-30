use super::adding::{confirm_the_change_of, refusal_of_one_that_went};
use super::failure::Failure;
use super::importance::ImportanceHere;
use super::naming::{
    environment_of, has_the_name, identifier_of, keys_named, label_of, the_entry_now,
    the_key_of_an_environment, with_its_environment, KindOfAKey,
};
use super::refusal::{Refusal, WORD_OF_NO_TYPE};
use super::session::Session;
use crate::command_line::{KeyToAdd, LevelToGive};
use vault_file::asked_keys::{Confirmation, KeyType, LevelInTheFile, PRODUCTION};
use vault_file::entry::{Entry, Field};
use vault_file::keys::{is_an_address_for_a_new_key, Scheme, KIND_OF_A_KEY};
use vault_file::moment;
use zeroize::Zeroizing;

const IS_IMPORTANT: &str = " 중요한 키입니다. 인증을 따로 묻습니다.";
const MAKES_OTHER_KEYS: &str =
    " 이 키는 명령에 주지 않고, 금고가 같은 서비스의 새 키를 만들 때만 씁니다.";
const COUNTS_LATER: &str =
    " 바꾼 것은 키를 다음에 열 때부터 적용됩니다. 바로 적용하려면 vault key lock 을 실행하세요.";

#[derive(Clone, Copy)]
enum TypeToGive {
    One(KeyType),
    None,
}

struct Key {
    name: String,
    scheme: Scheme,
    address: String,
    environment: String,
    level: Option<LevelToGive>,
    type_to_give: Option<TypeToGive>,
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

fn type_of_the_word(word: &str) -> Result<TypeToGive, Refusal> {
    if word == WORD_OF_NO_TYPE {
        return Ok(TypeToGive::None);
    }
    KeyType::of_the_word(word)
        .map(TypeToGive::One)
        .ok_or_else(|| Refusal::NotAType(word.to_owned()))
}

fn words_of_the_kind(before: Option<KindOfAKey>, now: KindOfAKey) -> String {
    let what_it_is = match now {
        KindOfAKey::Important => IS_IMPORTANT,
        KindOfAKey::Usual => "",
        KindOfAKey::Maker => MAKES_OTHER_KEYS,
    };
    let changed = if before.is_some_and(|before| before != now) {
        COUNTS_LATER
    } else {
        ""
    };
    format!("{what_it_is}{changed}")
}

impl Key {
    fn from(wanted: &KeyToAdd) -> Result<Self, Refusal> {
        let name = wanted.name.clone().ok_or(Refusal::NoNameOfAKey)?;
        let scheme = Scheme::of_the_name(&wanted.scheme)
            .ok_or_else(|| Refusal::NotAScheme(wanted.scheme.clone()))?;
        let address = wanted.url.clone().ok_or(Refusal::NoAddressOfAKey)?;
        if !is_an_address_for_a_new_key(&address) {
            return Err(Refusal::NotAnAddressOfAKey(address));
        }
        let environment = environment_of(wanted.environment.as_ref())?;
        let level = match wanted.levels.as_slice() {
            [] => None,
            [LevelToGive::Maker] if wanted.key_type.is_some() => {
                return Err(Refusal::TypeBesideMaker)
            }
            [level] => Some(*level),
            [_, ..] => return Err(Refusal::MoreThanOneLevel),
        };
        Ok(Self {
            name,
            scheme,
            address,
            environment,
            level,
            type_to_give: wanted
                .key_type
                .as_deref()
                .map(type_of_the_word)
                .transpose()?,
        })
    }

    fn refuse_a_type_for_a_maker(&self, entry: &Entry) -> Result<(), Refusal> {
        let is_a_maker =
            entry.is_a_key() && entry.use_of_the_key().level == Some(LevelInTheFile::Maker);
        if self.type_to_give.is_some() && is_a_maker {
            return Err(Refusal::TypeOfAMaker {
                label: label_of(entry),
            });
        }
        Ok(())
    }

    fn entry_that_it_replaces(&self, entries: &[Entry]) -> Result<Option<Entry>, Refusal> {
        let keys = keys_named(entries, &self.name);
        let same = the_key_of_an_environment(&keys, &self.environment)?;
        if let Some(same) = &same {
            self.refuse_a_type_for_a_maker(same)?;
        }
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

    fn put_what_a_new_key_has_into(&self, entry: &mut Entry) {
        for field in [Field::Level, Field::Type, Field::Confirmation] {
            entry.take_out(field);
        }
        let gets_a_type = matches!(self.type_to_give, Some(TypeToGive::One(_)));
        if self.environment == PRODUCTION && !gets_a_type {
            entry.set(Field::Level, LevelInTheFile::Asked.word());
        }
    }

    fn put_the_level_into(&self, entry: &mut Entry) {
        match self.level {
            None => {}
            Some(LevelToGive::Asked) => {
                entry.set(Field::Level, LevelInTheFile::Asked.word());
                entry.set(Field::Confirmation, Confirmation::Important.word());
            }
            Some(LevelToGive::Open) => {
                entry.take_out(Field::Level);
                entry.set(Field::Confirmation, Confirmation::Usual.word());
            }
            Some(LevelToGive::Maker) => {
                entry.set(Field::Level, LevelInTheFile::Maker.word());
                entry.take_out(Field::Confirmation);
                entry.take_out(Field::Type);
            }
        }
    }

    fn put_the_type_into(&self, entry: &mut Entry) {
        match self.type_to_give {
            None => {}
            Some(TypeToGive::One(key_type)) => entry.set(Field::Type, key_type.word()),
            Some(TypeToGive::None) => entry.take_out(Field::Type),
        }
    }

    fn put_into(&self, entry: &mut Entry, value: &Value) {
        entry.replace_the_password(&value.secret, &value.moment);
        if !entry.is_a_key() {
            entry.drop_the_fields_of_a_change();
            self.put_what_a_new_key_has_into(entry);
        }
        entry.set(Field::Kind, KIND_OF_A_KEY);
        entry.set(Field::Scheme, self.scheme.name());
        entry.set(Field::Url, &self.address);
        entry.set(Field::Username, &value.access_key_id);
        entry.set(Field::Environment, &self.environment);
        self.put_the_level_into(entry);
        self.put_the_type_into(entry);
        entry.set(Field::UpdatedAt, &value.moment);
    }

    fn change(&self, entry: &mut Entry, (value, here): (&Value, &ImportanceHere)) -> String {
        let importance = here.for_the(entry);
        let before = entry.is_a_key().then(|| KindOfAKey::of(entry, &importance));
        self.put_into(entry, value);
        words_of_the_kind(before, KindOfAKey::of(entry, &importance))
    }

    fn add(&self, session: &mut Session) -> Result<(), Failure> {
        let unlocked = session.unlock()?;
        let importance = ImportanceHere::read(session, &unlocked)?;
        let existing = self
            .entry_that_it_replaces(&unlocked.entries)
            .map_err(Failure::Refused)?;
        if let Some(existing) = &existing {
            confirm_the_change_of(session, existing)?;
        }
        let value = self.ask_for_its_value(session)?;

        let mut of_the_kind = String::new();
        session.save_the_entries(&unlocked.key, |mut entries| {
            if let Some(existing) = &existing {
                let entry = the_entry_now(&mut entries, identifier_of(existing))
                    .ok_or_else(|| Failure::Refused(refusal_of_one_that_went(existing)))?;
                refuse_an_entry_with_a_passkey(entry).map_err(Failure::Refused)?;
                self.refuse_a_type_for_a_maker(entry)
                    .map_err(Failure::Refused)?;
                of_the_kind = self.change(entry, (&value, &importance));
                return Ok(entries);
            }
            let mut entry = Entry::new_at(&value.moment).map_err(Failure::NoIdentifier)?;
            entry.set(Field::Title, &self.name);
            of_the_kind = self.change(&mut entry, (&value, &importance));
            entries.push(entry);
            Ok(entries)
        })?;
        session.terminal.say(&format!(
            "{}{}.{of_the_kind}",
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

pub fn add_a_key(session: &mut Session, wanted: &KeyToAdd) -> Result<(), Failure> {
    Key::from(wanted).map_err(Failure::Refused)?.add(session)
}
