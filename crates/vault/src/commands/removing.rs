use super::failure::Failure;
use super::naming::{
    command_that_removes_a_key, command_that_removes_a_login, commands_that_remove, environment_of,
    has_a_name_with, has_the_name, identifier_now, keys_named, keys_to_pick, label_of,
    the_key_of_an_environment, with_its_environment,
};
use super::refusal::Refusal;
use super::session::{Session, Unlocked};
use crate::command_line::{KeyToRemove, LoginToRemove};
use crate::terminal;
use vault_file::entry::{without_the_entry, Entry, Field};

fn question_of_the_removal_of(entry: &Entry) -> String {
    let label = label_of(entry);
    if entry.has_a_passkey() {
        format!(
            "{label} 항목을 지우면 이 항목의 패스키도 함께 지워지고, 되돌릴 수 없습니다. 지울까요?"
        )
    } else {
        format!("{label} 항목을 지울까요?")
    }
}

fn login_named(entries: &[Entry], name: &str) -> Option<Entry> {
    entries
        .iter()
        .find(|entry| !entry.is_a_key() && has_the_name(entry, name))
        .cloned()
}

fn login_to_take_out(entries: &[Entry], name: &str) -> Result<Entry, Refusal> {
    if let Some(login) = login_named(entries, name) {
        return Ok(login);
    }
    let keys = keys_named(entries, name);
    Err(match keys.first() {
        Some(key) => Refusal::IsAKeyToRemove {
            name: key.text(Field::Title).to_owned(),
            commands: commands_that_remove(&keys),
        },
        None => Refusal::NoEntry(name.to_owned()),
    })
}

fn refusal_without_a_key(entries: &[Entry], name: &str, environment: &str) -> Refusal {
    let keys = keys_named(entries, name);
    if let Some(key) = keys.first() {
        let to_pick = keys_to_pick(key.text(Field::Title), &keys);
        return if environment.is_empty() {
            Refusal::NoKeyWithoutAnEnvironment(to_pick)
        } else {
            Refusal::NoKeyOfTheEnvironment(environment.to_owned(), to_pick)
        };
    }
    match login_named(entries, name) {
        Some(login) => Refusal::IsALogin {
            name: login.text(Field::Title).to_owned(),
            command: command_that_removes_a_login(login.text(Field::Title)),
        },
        None if environment.is_empty() => Refusal::NoEntry(name.to_owned()),
        None => Refusal::NoKey(name.to_owned()),
    }
}

fn key_to_take_out(entries: &[Entry], name: &str, environment: &str) -> Result<Entry, Refusal> {
    the_key_of_an_environment(&keys_named(entries, name), environment)?
        .ok_or_else(|| refusal_without_a_key(entries, name, environment))
}

fn say_the_names_with(session: &mut Session, part: &str, entries: &[&Entry]) {
    let similar: Vec<&str> = entries
        .iter()
        .filter(|entry| has_a_name_with(entry, part))
        .map(|entry| entry.text(Field::Title))
        .collect();
    if !similar.is_empty() {
        session
            .terminal
            .say(&format!("비슷한 항목: {}", similar.join(", ")));
    }
}

fn entries_after_the_removal(entries: Vec<Entry>, removed: &Entry) -> Result<Vec<Entry>, Refusal> {
    let id = identifier_now(&entries, removed.step().id);
    let got_a_passkey = entries
        .iter()
        .find(|entry| entry.step().id == id && entry.has_a_passkey() && !removed.has_a_passkey());
    if let Some(entry) = got_a_passkey {
        return Err(Refusal::GotAPasskey {
            label: label_of(entry),
        });
    }
    Ok(without_the_entry(entries, id.as_deref()))
}

fn take_out(session: &mut Session, unlocked: &Unlocked, entry: &Entry) -> Result<(), Failure> {
    if !session.confirm(&question_of_the_removal_of(entry))? {
        return Err(Failure::Terminal(terminal::Failure::Cancelled));
    }
    session.save_the_entries(&unlocked.key, |entries| {
        entries_after_the_removal(entries, entry).map_err(Failure::Refused)
    })?;
    session.terminal.say(&format!(
        "지웠습니다: {}",
        with_its_environment(entry.text(Field::Title), entry.text(Field::Environment))
    ));
    Ok(())
}

fn unlock_for_a_name(
    session: &mut Session,
    name: Option<&String>,
) -> Result<(Unlocked, String), Failure> {
    let unlocked = session.unlock()?;
    let name = name.ok_or(Failure::Refused(Refusal::NoNameToRemove))?;
    Ok((unlocked, name.clone()))
}

pub fn remove_a_login(session: &mut Session, wanted: &LoginToRemove) -> Result<(), Failure> {
    if let Some(option) = wanted.option_of_a_key {
        return Err(Failure::Refused(Refusal::OptionOfAKeyAtARemoval {
            option,
            command: command_that_removes_a_key(
                wanted.name.as_deref(),
                wanted.environment.as_deref(),
            ),
        }));
    }
    let (unlocked, name) = unlock_for_a_name(session, wanted.name.as_ref())?;
    let found = login_to_take_out(&unlocked.entries, &name);
    if let Err(Refusal::NoEntry(_)) = &found {
        let logins: Vec<&Entry> = unlocked
            .entries
            .iter()
            .filter(|entry| !entry.is_a_key())
            .collect();
        say_the_names_with(session, &name, &logins);
    }
    take_out(session, &unlocked, &found.map_err(Failure::Refused)?)
}

pub fn remove_a_key(session: &mut Session, wanted: &KeyToRemove) -> Result<(), Failure> {
    let environment = environment_of(wanted.environment.as_ref()).map_err(Failure::Refused)?;
    let (unlocked, name) = unlock_for_a_name(session, wanted.name.as_ref())?;
    let found = key_to_take_out(&unlocked.entries, &name, &environment);
    if let Err(Refusal::NoEntry(_)) = &found {
        let keys: Vec<&Entry> = unlocked
            .entries
            .iter()
            .filter(|entry| entry.is_a_key())
            .collect();
        say_the_names_with(session, &name, &keys);
    }
    take_out(session, &unlocked, &found.map_err(Failure::Refused)?)
}
