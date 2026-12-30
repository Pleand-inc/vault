use crate::vault_file::{Entry, Word};
use ::vault_file::asked_keys::{Confirmation, Importance, KeyType, LevelInTheFile, UseOfAKey};
use ::vault_file::keys::{host_and_path_of, KIND_OF_A_KEY};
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

pub struct KeyOfTheVault {
    pub key: Key,
    pub company: Option<String>,
    pub changes_by_itself: bool,
}

#[must_use]
pub fn label_of(name: &str, environment: Option<&str>) -> String {
    match environment {
        Some(environment) => format!("{name} ({environment})"),
        None => name.to_owned(),
    }
}

fn is_the_level_of_an_asked_key(word: &str) -> bool {
    word == LevelInTheFile::Asked.word()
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

fn use_of(entry: &Entry) -> UseOfAKey {
    let word_of = |written: Option<&Word>| text_of(written).unwrap_or_default();
    UseOfAKey {
        environment: text_of(entry.environment.as_ref()),
        level: LevelInTheFile::of_the_word(&word_of(entry.level.as_ref())),
        key_type: KeyType::of_the_word(&word_of(entry.key_type.as_ref())),
        confirmation: Confirmation::of_the_word(&word_of(entry.confirmation.as_ref())),
    }
}

fn key_of(
    entry: Entry,
    importance_for: &impl Fn(Option<&str>) -> Importance,
) -> Option<KeyOfTheVault> {
    let has_words_of_a_key = is_missing_or(is_an_environment, entry.environment.as_ref())
        && is_missing_or(is_the_level_of_an_asked_key, entry.level.as_ref());
    if !has_words_of_a_key {
        return None;
    }
    let company = text_of(entry.company.as_ref());
    let level = if use_of(&entry).is_asked_for(&importance_for(company.as_deref())) {
        Level::Asked
    } else {
        Level::Open
    };
    let changes_by_itself = entry.change.is_some();
    let key = key_of_its_fields(FieldsOfAKey {
        kind: entry.kind?,
        name: entry.title,
        environment: text_of(entry.environment.as_ref()),
        level,
        address: entry.url,
        scheme: entry.scheme?,
        access_key_id: entry.username,
        value: entry.password,
    })?;
    Some(KeyOfTheVault {
        key,
        company,
        changes_by_itself,
    })
}

pub struct FieldsOfAKey {
    pub kind: String,
    pub name: String,
    pub environment: Option<String>,
    pub level: Level,
    pub address: String,
    pub scheme: String,
    pub access_key_id: String,
    pub value: Zeroizing<String>,
}

#[must_use]
pub fn key_of_its_fields(fields: FieldsOfAKey) -> Option<Key> {
    let is_of_the_form_of_a_key =
        fields.kind == KIND_OF_A_KEY && fields.environment.as_deref().is_none_or(is_an_environment);
    if !is_of_the_form_of_a_key {
        return None;
    }
    let scheme = Scheme::of_the_name(&fields.scheme)?;
    let (host, path) = host_and_path_of(&fields.address)?;
    Some(Key {
        name: fields.name,
        environment: fields.environment,
        level: fields.level,
        host,
        path,
        scheme,
        access_key_id: fields.access_key_id,
        value: fields.value,
    })
}

fn step_of(entry: &Entry) -> Step {
    Step {
        id: text_of(entry.id.as_ref()),
        moved_to: text_of(entry.moved_to.as_ref()),
    }
}

#[must_use]
pub fn keys_of(
    entries: Vec<Entry>,
    importance_for: &impl Fn(Option<&str>) -> Importance,
) -> Vec<KeyOfTheVault> {
    let moves = Moves::of(entries.iter().map(step_of).collect());
    entries
        .into_iter()
        .filter(|entry| !moves.is_an_old_entry(&step_of(entry)))
        .filter_map(|entry| key_of(entry, importance_for))
        .collect()
}
