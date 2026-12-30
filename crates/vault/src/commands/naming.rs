use super::refusal::{KeysToPick, Refusal};
use crate::site;
use vault_file::asked_keys::{Importance, LevelInTheFile};
use vault_file::entry::{moves_in, Entry, Field};
use vault_file::keys::is_an_environment;

const BETWEEN_THE_PARTS_OF_A_LINE: &str = "  ·  ";
const BETWEEN_COMMANDS: &str = " 또는 ";
const MARKS_WITHOUT_QUOTES: [char; 4] = ['-', '_', '.', '@'];

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum KindOfAKey {
    Important,
    Usual,
    Maker,
}

impl KindOfAKey {
    pub fn of(key: &Entry, importance: &Importance) -> Self {
        let use_of_the_key = key.use_of_the_key();
        if use_of_the_key.level == Some(LevelInTheFile::Maker) {
            Self::Maker
        } else if use_of_the_key.is_asked_for(importance) {
            Self::Important
        } else {
            Self::Usual
        }
    }

    fn mark(self) -> &'static str {
        match self {
            Self::Important => " [중요한 키]",
            Self::Usual => "",
            Self::Maker => " [발급용]",
        }
    }
}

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

pub fn line_of_a_key(key: &Entry, importance: &Importance) -> String {
    let mut parts = vec![key.text(Field::Title)];
    if !key.text(Field::Environment).is_empty() {
        parts.push(key.text(Field::Environment));
    }
    parts.push(key.text(Field::Url));
    if let Some(key_type) = key.use_of_the_key().key_type {
        parts.push(key_type.name());
    }
    let line = parts.join(BETWEEN_THE_PARTS_OF_A_LINE);
    let mark = KindOfAKey::of(key, importance).mark();
    format!("{line}  [키]{mark}")
}

pub fn line_of_a_login(login: &Entry) -> String {
    let name = login.text(Field::Title);
    match site::label_of(login.text(Field::Url)) {
        Some(site) => format!("{name}{BETWEEN_THE_PARTS_OF_A_LINE}{site}"),
        None => name.to_owned(),
    }
}

fn as_a_word_of_a_shell(text: &str) -> String {
    let stands_without_quotes = !text.is_empty()
        && text
            .chars()
            .all(|each| each.is_alphanumeric() || MARKS_WITHOUT_QUOTES.contains(&each));
    if stands_without_quotes {
        text.to_owned()
    } else {
        format!("'{}'", text.replace('\'', r"'\''"))
    }
}

fn with_the_option_of_the_environment(command: &str, environment: Option<&str>) -> String {
    match environment {
        None => command.to_owned(),
        Some(environment) => format!(
            "{command} --environment {}",
            as_a_word_of_a_shell(environment)
        ),
    }
}

fn environment_in(key: &Entry) -> Option<&str> {
    Some(key.text(Field::Environment)).filter(|environment| !environment.is_empty())
}

fn command_that_changes(key: &Entry) -> String {
    let command = with_the_option_of_the_environment(
        &format!(
            "vault key add {} --vault --scheme {}",
            as_a_word_of_a_shell(key.text(Field::Title)),
            key.text(Field::Scheme)
        ),
        environment_in(key),
    );
    format!("{command} --url <주소>")
}

pub fn command_that_removes_a_key(name: Option<&str>, environment: Option<&str>) -> String {
    let name = name.map_or_else(|| String::from("<이름>"), as_a_word_of_a_shell);
    with_the_option_of_the_environment(&format!("vault key remove {name} --vault"), environment)
}

pub fn command_that_removes_a_login(name: &str) -> String {
    format!("vault login remove {}", as_a_word_of_a_shell(name))
}

pub fn commands_that_change(keys: &[Entry]) -> String {
    let commands: Vec<String> = keys.iter().map(command_that_changes).collect();
    commands.join(BETWEEN_COMMANDS)
}

pub fn commands_that_remove(keys: &[Entry]) -> String {
    let commands: Vec<String> = keys
        .iter()
        .map(|key| command_that_removes_a_key(Some(key.text(Field::Title)), environment_in(key)))
        .collect();
    commands.join(BETWEEN_COMMANDS)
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
