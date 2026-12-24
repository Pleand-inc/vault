use crate::vault_file::{Entry, Word};
use ::vault_file::keys::{host_and_path_of, KIND_OF_A_KEY, LEVEL_OF_AN_ASKED_KEY};
pub use ::vault_file::keys::{is_an_environment, Scheme, MOST_CHARACTERS_OF_AN_ENVIRONMENT};
use ::vault_file::moves::{Moves, Step};
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Level {
    Asked,
    Open,
}

#[derive(Clone)]
pub struct Key {
    pub name: String,
    pub environment: Option<String>,
    pub level: Level,
    pub host: String,
    pub path: String,
    pub scheme: Scheme,
    pub access_key_id: String,
    pub value: Zeroizing<String>,
}

#[must_use]
pub fn label_of(name: &str, environment: Option<&str>) -> String {
    match environment {
        Some(environment) => format!("{name} ({environment})"),
        None => name.to_owned(),
    }
}

fn is_the_level_of_an_asked_key(word: &str) -> bool {
    word == LEVEL_OF_AN_ASKED_KEY
}

fn is_missing_or(is_of_its_form: fn(&str) -> bool, written: Option<&Word>) -> bool {
    match written {
        None => true,
        Some(Word::Text(word)) => is_of_its_form(word),
        Some(Word::NoText(_)) => false,
    }
}

fn text_of(written: Option<&Word>) -> Option<String> {
    match written {
        Some(Word::Text(word)) => Some(word.clone()),
        None | Some(Word::NoText(_)) => None,
    }
}

fn key_of(entry: Entry) -> Option<Key> {
    let is_of_the_form_of_a_key = entry.kind.as_deref() == Some(KIND_OF_A_KEY)
        && is_missing_or(is_an_environment, entry.environment.as_ref())
        && is_missing_or(is_the_level_of_an_asked_key, entry.level.as_ref());
    if !is_of_the_form_of_a_key {
        return None;
    }
    let level = if entry.level.is_some() {
        Level::Asked
    } else {
        Level::Open
    };
    let scheme = Scheme::of_the_name(entry.scheme.as_deref()?)?;
    let (host, path) = host_and_path_of(&entry.url)?;
    Some(Key {
        name: entry.title,
        environment: text_of(entry.environment.as_ref()),
        level,
        host,
        path,
        scheme,
        access_key_id: entry.username,
        value: entry.password,
    })
}

fn step_of(entry: &Entry) -> Step {
    Step {
        id: text_of(entry.id.as_ref()),
        moved_to: text_of(entry.moved_to.as_ref()),
    }
}

#[must_use]
pub fn keys_of(entries: Vec<Entry>) -> Vec<Key> {
    let moves = Moves::of(entries.iter().map(step_of).collect());
    entries
        .into_iter()
        .filter(|entry| !moves.is_an_old_entry(&step_of(entry)))
        .filter_map(key_of)
        .collect()
}
