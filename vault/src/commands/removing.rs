use super::failure::Failure;
use super::naming::{
    environment_of, has_a_name_with, has_the_name, identifier_now, keys_named, keys_to_pick,
    label_of, the_key_of_an_environment, with_its_environment,
};
use super::refusal::Refusal;
use super::session::Session;
use crate::command_line::EntryToRemove;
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

fn entry_named(session: &mut Session, entries: &[Entry], name: &str) -> Result<Entry, Refusal> {
    if let Some(entry) = entries.iter().find(|entry| has_the_name(entry, name)) {
        return Ok(entry.clone());
    }
    let similar: Vec<&str> = entries
        .iter()
        .filter(|entry| has_a_name_with(entry, name))
        .map(|entry| entry.text(Field::Title))
        .collect();
    if !similar.is_empty() {
        session
            .terminal
            .say(&format!("비슷한 항목: {}", similar.join(", ")));
    }
    Err(Refusal::NoEntry(name.to_owned()))
}

fn key_of_the_environment(keys: &[Entry], name: &str, environment: &str) -> Result<Entry, Refusal> {
    if let Some(key) = the_key_of_an_environment(keys, environment)? {
        return Ok(key);
    }
    Err(if keys.is_empty() {
        Refusal::NoKey(name.to_owned())
    } else {
        Refusal::NoKeyOfTheEnvironment(environment.to_owned(), keys_to_pick(name, keys))
    })
}

fn entry_without_an_environment(
    session: &mut Session,
    entries: &[Entry],
    name: &str,
) -> Result<Entry, Refusal> {
    let keys = keys_named(entries, name);
    the_key_of_an_environment(&keys, "")?;
    if keys.is_empty() {
        return entry_named(session, entries, name);
    }
    entries
        .iter()
        .find(|entry| entry.text(Field::Environment).is_empty() && has_the_name(entry, name))
        .cloned()
        .ok_or_else(|| Refusal::NoKeyWithoutAnEnvironment(keys_to_pick(name, &keys)))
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

pub fn remove(session: &mut Session, wanted: &EntryToRemove) -> Result<(), Failure> {
    let environment = environment_of(wanted.environment.as_ref()).map_err(Failure::Refused)?;
    let unlocked = session.unlock()?;
    let name = wanted
        .name
        .as_deref()
        .ok_or(Failure::Refused(Refusal::NoNameToRemove))?;
    let entry = if environment.is_empty() {
        entry_without_an_environment(session, &unlocked.entries, name)
    } else {
        key_of_the_environment(&keys_named(&unlocked.entries, name), name, &environment)
    }
    .map_err(Failure::Refused)?;
    if !session.confirm(&question_of_the_removal_of(&entry))? {
        return Err(Failure::Terminal(terminal::Failure::Cancelled));
    }
    session.save_the_entries(&unlocked.key, |entries| {
        entries_after_the_removal(entries, &entry).map_err(Failure::Refused)
    })?;
    session.terminal.say(&format!(
        "지웠습니다: {}",
        with_its_environment(entry.text(Field::Title), entry.text(Field::Environment))
    ));
    Ok(())
}
