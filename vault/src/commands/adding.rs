use super::adding_a_key::add_a_key;
use super::failure::Failure;
use super::naming::{
    has_the_name, identifier_of, keys_named, label_of, options_that_change, the_entry_now,
};
use super::refusal::Refusal;
use super::session::Session;
use crate::command_line::EntryToAdd;
use crate::site::address_of_a_login;
use crate::terminal;
use vault_file::entry::{Entry, Field};
use vault_file::moment;

struct Login {
    name: String,
    address: Option<String>,
}

impl Login {
    fn from(wanted: &EntryToAdd, name: &str) -> Result<Self, Refusal> {
        if wanted.environment.is_some() {
            return Err(Refusal::EnvironmentOfALogin);
        }
        if wanted.is_asked || wanted.is_open {
            return Err(Refusal::LevelOfALogin);
        }
        Ok(Self {
            name: name.to_owned(),
            address: wanted
                .url
                .as_deref()
                .map(address_of_a_login)
                .transpose()
                .map_err(Refusal::Site)?,
        })
    }

    fn set_the_address_of(&self, entry: &mut Entry) {
        if let Some(address) = &self.address {
            entry.set(Field::Url, address);
        }
    }

    fn add(&self, session: &mut Session) -> Result<(), Failure> {
        let unlocked = session.unlock()?;
        let keys = keys_named(&unlocked.entries, &self.name);
        if let Some(key) = keys.first() {
            return Err(Failure::Refused(Refusal::IsAKey {
                name: key.text(Field::Title).to_owned(),
                options: options_that_change(&keys),
            }));
        }
        let existing = unlocked
            .entries
            .iter()
            .find(|entry| has_the_name(entry, &self.name));
        if let Some(existing) = existing {
            confirm_the_change_of(session, existing)?;
        }

        let email = session.ask(if existing.is_some() {
            "이메일 (Enter: 기존 값 유지): "
        } else {
            "이메일: "
        })?;
        let password = if existing.is_some() {
            session.new_value_unless_kept("비밀번호")?
        } else {
            Some(session.new_value("비밀번호")?)
        };

        let now = moment::now();
        let id = existing.and_then(identifier_of);
        session.save_the_entries(&unlocked.key, |mut entries| {
            if let Some(entry) = the_entry_now(&mut entries, id) {
                if !email.is_empty() {
                    entry.set(Field::Username, &email);
                }
                if let Some(password) = &password {
                    entry.replace_the_password(password, &now);
                }
                self.set_the_address_of(entry);
                entry.set(Field::UpdatedAt, &now);
                return Ok(entries);
            }
            let mut entry = Entry::new_at(&now).map_err(Failure::NoIdentifier)?;
            entry.set(Field::Title, &self.name);
            entry.set(Field::Username, &email);
            entry.set(
                Field::Password,
                password.as_ref().map_or("", |password| password.as_str()),
            );
            self.set_the_address_of(&mut entry);
            entries.push(entry);
            Ok(entries)
        })?;
        session.terminal.say(&format!(
            "{}{}",
            if existing.is_some() {
                "수정했습니다: "
            } else {
                "저장했습니다: "
            },
            self.name
        ));
        Ok(())
    }
}

pub fn confirm_the_change_of(session: &mut Session, entry: &Entry) -> Result<(), Failure> {
    let question = format!("{} 항목이 이미 있습니다. 수정할까요?", label_of(entry));
    if session.confirm(&question)? {
        Ok(())
    } else {
        Err(Failure::Terminal(terminal::Failure::Cancelled))
    }
}

pub fn add(session: &mut Session, wanted: &EntryToAdd) -> Result<(), Failure> {
    let name = wanted
        .name
        .as_deref()
        .ok_or(Failure::Refused(Refusal::NoNameToAdd))?;
    if wanted.scheme.is_some() {
        return add_a_key(session, wanted, name);
    }
    Login::from(wanted, name)
        .map_err(Failure::Refused)?
        .add(session)
}
