use super::refusal::{KeysToPick, Refusal};
use crate::site;
use vault_file::entry::{moves_in, Entry, Field};
use vault_file::keys::{is_an_environment, LEVEL_OF_AN_ASKED_KEY, LEVEL_OF_A_MAKER};

const BETWEEN_THE_PARTS_OF_A_LINE: &str = "  ·  ";

pub fn has_the_name(entry: &Entry, name: &str) -> bool {
    entry.text(Field::Title).to_lowercase() == name.to_lowercase()
}

pub fn has_a_name_with(entry: &Entry, part: &str) -> bool {
    entry
        .text(Field::Title)
        .to_lowercase()
        .contains(&part.to_lowercase())
}

pub fn keys_named(entries: &[Entry], name: &str) -> Vec<Entry> {
    entries
        .iter()
        .filter(|entry| entry.is_a_key() && has_the_name(entry, name))
        .cloned()
        .collect()
}

pub fn the_key_of_an_environment(
    keys: &[Entry],
    environment: &str,
) -> Result<Option<Entry>, Refusal> {
    let mut of_the_environment = keys
        .iter()
        .filter(|key| key.text(Field::Environment) == environment);
    let first = of_the_environment.next();
    match (first, of_the_environment.next()) {
        (Some(one), Some(_another)) => Err(Refusal::TwoKeys {
            label: label_of(one),
        }),
        (one, _) => Ok(one.cloned()),
    }
}

pub fn environment_of(written: Option<&String>) -> Result<String, Refusal> {
    match written {
        None => Ok(String::new()),
        Some(word) if is_an_environment(word) => Ok(word.clone()),
        Some(word) => Err(Refusal::NotAnEnvironment(word.clone())),
    }
}

pub fn with_its_environment(name: &str, environment: &str) -> String {
    if environment.is_empty() {
        name.to_owned()
    } else {
        format!("{name} ({environment})")
    }
}

pub fn label_of(entry: &Entry) -> String {
    with_its_environment(
        &format!("{:?}", entry.text(Field::Title)),
        entry.text(Field::Environment),
    )
}

fn line_of_a_key(key: &Entry) -> String {
    let mut parts = vec![key.text(Field::Title)];
    if !key.text(Field::Environment).is_empty() {
        parts.push(key.text(Field::Environment));
    }
    parts.push(key.text(Field::Url));
    let line = parts.join(BETWEEN_THE_PARTS_OF_A_LINE);
    let mark = match key.text(Field::Level) {
        LEVEL_OF_AN_ASKED_KEY => " [쓸 때마다 물음]",
        LEVEL_OF_A_MAKER => " [발급용]",
        _ => "",
    };
    format!("{line}  [키]{mark}")
}

pub fn line_of(entry: &Entry) -> String {
    if entry.is_a_key() {
        return line_of_a_key(entry);
    }
    let name = entry.text(Field::Title);
    match site::label_of(entry.text(Field::Url)) {
        Some(site) => format!("{name}{BETWEEN_THE_PARTS_OF_A_LINE}{site}"),
        None => name.to_owned(),
    }
}

pub fn options_that_change(keys: &[Entry]) -> String {
    let options: Vec<String> = keys
        .iter()
        .map(|key| {
            let scheme = key.text(Field::Scheme);
            match key.text(Field::Environment) {
                "" => format!("--key {scheme}"),
                environment => format!("--key {scheme} --environment {environment}"),
            }
        })
        .collect();
    options.join(" 또는 ")
}

pub fn keys_to_pick(name: &str, keys: &[Entry]) -> KeysToPick {
    let options: Vec<String> = keys
        .iter()
        .map(|key| match key.text(Field::Environment) {
            "" => String::from("--environment 없이"),
            environment => format!("--environment {environment}"),
        })
        .collect();
    KeysToPick {
        name: name.to_owned(),
        options: options.join(", "),
    }
}

pub fn identifier_of(entry: &Entry) -> Option<String> {
    entry.step().id.filter(|id| !id.is_empty())
}

pub fn identifier_now(entries: &[Entry], id: Option<String>) -> Option<String> {
    let step = entries
        .iter()
        .map(Entry::step)
        .find(|step| id.is_some() && step.id == id);
    match step {
        Some(step) => moves_in(entries).end_of(&step),
        None => id,
    }
}

pub fn the_entry_now(entries: &mut [Entry], id: Option<String>) -> Option<&mut Entry> {
    let id = identifier_now(entries, id)?;
    entries
        .iter_mut()
        .find(|entry| entry.step().id.as_ref() == Some(&id))
}
