use crate::asked_keys::{Confirmation, KeyType, LevelInTheFile, UseOfAKey};
use crate::keys::KIND_OF_A_KEY;
use crate::moves::{Moves, Step};
use crate::sealed::{self, random_bytes};
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use zeroize::Zeroizing;

const COMPANY: &str = "company";
const MOVED_TO: &str = "movedTo";
const PASSKEY: &str = "passkey";
const PASSWORD_TO_CHANGE_SINCE: &str = "passwordToChangeSince";
const PASSWORD_BEING_SET: &str = "passwordBeingSet";
const PASSWORD_CHANGED_AT: &str = "passwordChangedAt";
const CHANGE_FAILURE: &str = "changeFailure";
const FIELDS_OF_A_CHANGE: [&str; 5] = [
    "change",
    PASSWORD_BEING_SET,
    "passwordKept",
    PASSWORD_CHANGED_AT,
    CHANGE_FAILURE,
];

const VERSION_4: u128 = 0x4 << 76;
const BITS_OF_THE_VERSION: u128 = 0xf << 76;
const VARIANT_OF_A_UUID: u128 = 0b10 << 62;
const BITS_OF_THE_VARIANT: u128 = 0b11 << 62;

#[derive(Clone, Copy)]
pub enum Field {
    Id,
    Title,
    Url,
    Username,
    Password,
    Notes,
    CreatedAt,
    UpdatedAt,
    Kind,
    Scheme,
    Environment,
    Level,
    Type,
    Confirmation,
}

impl Field {
    fn name(self) -> &'static str {
        match self {
            Self::Id => "id",
            Self::Title => "title",
            Self::Url => "url",
            Self::Username => "username",
            Self::Password => "password",
            Self::Notes => "notes",
            Self::CreatedAt => "createdAt",
            Self::UpdatedAt => "updatedAt",
            Self::Kind => "kind",
            Self::Scheme => "scheme",
            Self::Environment => "environment",
            Self::Level => "level",
            Self::Type => "type",
            Self::Confirmation => "confirmation",
        }
    }

    fn is_of_a_key_alone(self) -> bool {
        match self {
            Self::Kind
            | Self::Scheme
            | Self::Environment
            | Self::Level
            | Self::Type
            | Self::Confirmation => true,
            Self::Id
            | Self::Title
            | Self::Url
            | Self::Username
            | Self::Password
            | Self::Notes
            | Self::CreatedAt
            | Self::UpdatedAt => false,
        }
    }
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(from = "Box<RawValue>", untagged)]
enum Held {
    Text(Zeroizing<String>),
    NoText(Box<RawValue>),
}

impl Held {
    fn of_the_text(text: &str) -> Self {
        Self::Text(Zeroizing::new(text.to_owned()))
    }
}

impl From<Box<RawValue>> for Held {
    fn from(raw: Box<RawValue>) -> Self {
        match serde_json::from_str(raw.get()) {
            Ok(text) => Self::Text(text),
            Err(_of_another_kind) => Self::NoText(raw),
        }
    }
}

#[derive(Clone, Deserialize, Serialize)]
pub struct Entry(BTreeMap<String, Held>);

pub fn new_id() -> Result<String, sealed::Failure> {
    let random = u128::from_be_bytes(random_bytes()?);
    let id = random & !BITS_OF_THE_VERSION & !BITS_OF_THE_VARIANT | VERSION_4 | VARIANT_OF_A_UUID;
    Ok(format!(
        "{:08x}-{:04x}-{:04x}-{:04x}-{:012x}",
        id >> 96,
        (id >> 80) & 0xffff,
        (id >> 64) & 0xffff,
        (id >> 48) & 0xffff,
        id & 0xffff_ffff_ffff
    ))
}

impl Entry {
    pub fn new_at(moment: &str) -> Result<Self, sealed::Failure> {
        let id = new_id()?;
        Ok(Self(
            [
                (Field::Id, id.as_str()),
                (Field::Title, ""),
                (Field::Url, ""),
                (Field::Username, ""),
                (Field::Password, ""),
                (Field::Notes, ""),
                (Field::CreatedAt, moment),
                (Field::UpdatedAt, moment),
            ]
            .into_iter()
            .map(|(field, text)| (field.name().to_owned(), Held::of_the_text(text)))
            .collect(),
        ))
    }

    fn text_if_any(&self, name: &str) -> Option<&str> {
        match self.0.get(name)? {
            Held::Text(text) => Some(text.as_str()),
            Held::NoText(_) => None,
        }
    }

    #[must_use]
    pub fn text(&self, field: Field) -> &str {
        self.text_if_any(field.name()).unwrap_or_default()
    }

    pub fn set(&mut self, field: Field, text: &str) {
        let holds_no_text = matches!(self.0.get(field.name()), Some(Held::NoText(_)));
        if text.is_empty() && holds_no_text {
            return;
        }
        if text.is_empty() && field.is_of_a_key_alone() {
            self.take_out(field);
            return;
        }
        self.0
            .insert(field.name().to_owned(), Held::of_the_text(text));
    }

    pub fn take_out(&mut self, field: Field) {
        self.0.remove(field.name());
    }

    #[must_use]
    pub fn use_of_the_key(&self) -> UseOfAKey {
        UseOfAKey {
            environment: self
                .text_if_any(Field::Environment.name())
                .filter(|environment| !environment.is_empty())
                .map(ToOwned::to_owned),
            level: LevelInTheFile::of_the_word(self.text(Field::Level)),
            key_type: KeyType::of_the_word(self.text(Field::Type)),
            confirmation: Confirmation::of_the_word(self.text(Field::Confirmation)),
        }
    }

    #[must_use]
    pub fn company(&self) -> Option<&str> {
        self.text_if_any(COMPANY)
    }

    #[must_use]
    pub fn is_a_key(&self) -> bool {
        self.text(Field::Kind) == KIND_OF_A_KEY
    }

    #[must_use]
    pub fn has_a_passkey(&self) -> bool {
        self.0.contains_key(PASSKEY)
    }

    pub fn replace_the_password(&mut self, password: &str, moment: &str) {
        if password == self.text(Field::Password) {
            return;
        }
        self.set(Field::Password, password);
        self.0.remove(PASSWORD_TO_CHANGE_SINCE);
        self.0.remove(PASSWORD_BEING_SET);
        self.0.remove(CHANGE_FAILURE);
        self.0
            .insert(PASSWORD_CHANGED_AT.to_owned(), Held::of_the_text(moment));
    }

    pub fn drop_the_fields_of_a_change(&mut self) {
        for name in FIELDS_OF_A_CHANGE {
            self.0.remove(name);
        }
    }

    #[must_use]
    pub fn step(&self) -> Step {
        Step {
            id: self.text_if_any(Field::Id.name()).map(ToOwned::to_owned),
            moved_to: self.text_if_any(MOVED_TO).map(ToOwned::to_owned),
        }
    }
}

#[must_use]
pub fn moves_in(entries: &[Entry]) -> Moves {
    Moves::of(entries.iter().map(Entry::step).collect())
}

#[must_use]
pub fn entries_in_use(entries: &[Entry]) -> Vec<&Entry> {
    let moves = moves_in(entries);
    entries
        .iter()
        .filter(|entry| !moves.is_an_old_entry(&entry.step()))
        .collect()
}

#[must_use]
pub fn without_the_entry(entries: Vec<Entry>, id: Option<&str>) -> Vec<Entry> {
    let moves = moves_in(&entries);
    entries
        .into_iter()
        .filter(|entry| moves.end_of(&entry.step()).as_deref() != id)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::{
        entries_in_use, new_id, without_the_entry, Confirmation, Entry, Field, KeyType,
        LevelInTheFile, UseOfAKey,
    };
    use std::collections::HashSet;

    const FIELDS_AROUND_A_CHANGE: &str = r#"{"change":"c","changeFailure":"f","id":"1","password":"old","passwordBeingSet":"s","passwordChangedAt":"a","passwordKept":"k","passwordToChangeSince":"t"}"#;

    fn entry_of(text: &str) -> Entry {
        serde_json::from_str(text).unwrap()
    }

    fn text_of(entry: &Entry) -> String {
        serde_json::to_string(entry).unwrap()
    }

    fn ids_of(entries: &[&Entry]) -> Vec<String> {
        entries
            .iter()
            .map(|entry| entry.text(Field::Id).to_owned())
            .collect()
    }

    #[test]
    fn a_new_entry_holds_eight_fields_with_the_moment_as_both_times() {
        let entry = Entry::new_at("2026-12-24T01:02:03.004Z").unwrap();

        assert_eq!(
            text_of(&entry),
            format!(
                r#"{{"createdAt":"2026-12-24T01:02:03.004Z","id":"{}","notes":"","password":"","title":"","updatedAt":"2026-12-24T01:02:03.004Z","url":"","username":""}}"#,
                entry.text(Field::Id)
            )
        );
    }

    #[test]
    fn a_new_identifier_is_a_uuid_of_version_4_and_none_comes_twice() {
        let ids: Vec<String> = (0..100).map(|_| new_id().unwrap()).collect();

        for id in &ids {
            let parts: Vec<&str> = id.split('-').collect();
            let lengths: Vec<usize> = parts.iter().map(|part| part.len()).collect();
            assert_eq!(lengths, [8, 4, 4, 4, 12], "{id}");
            assert!(
                parts
                    .concat()
                    .chars()
                    .all(|digit| matches!(digit, '0'..='9' | 'a'..='f')),
                "{id}"
            );
            assert!(parts[2].starts_with('4'), "{id}");
            assert!(parts[3].starts_with(['8', '9', 'a', 'b']), "{id}");
        }
        assert_eq!(ids.iter().collect::<HashSet<_>>().len(), ids.len());
    }

    #[test]
    fn an_entry_that_is_read_and_written_keeps_each_field_with_its_value() {
        for text in [
            r#"{"favorite":true,"id":"1"}"#,
            r#"{"folder":{"tags":["x", "y"]},"id":"1"}"#,
            r#"{"id":"1","order":12345678901234567890}"#,
            r#"{"id":"1","notes":["a","list"],"title":42}"#,
            r#"{"confirmation":"important","environment":"production","id":"1","kind":"key","level":"asked","scheme":"sigv4","type":"usage-fees"}"#,
            r#"{"confirmation":"high","id":"1","kind":"key","type":"other"}"#,
            r#"{"confirmation":7,"id":"1","kind":"key","type":7}"#,
        ] {
            assert_eq!(text_of(&entry_of(text)), text);
        }
    }

    #[test]
    fn a_field_that_is_missing_or_holds_no_text_reads_as_an_empty_text() {
        let entry = entry_of(r#"{"title":42}"#);

        assert_eq!(entry.text(Field::Title), "");
        assert_eq!(entry.text(Field::Url), "");
    }

    #[test]
    fn each_field_is_set_under_its_name() {
        for (field, name) in [
            (Field::Id, "id"),
            (Field::Title, "title"),
            (Field::Url, "url"),
            (Field::Username, "username"),
            (Field::Password, "password"),
            (Field::Notes, "notes"),
            (Field::CreatedAt, "createdAt"),
            (Field::UpdatedAt, "updatedAt"),
            (Field::Kind, "kind"),
            (Field::Scheme, "scheme"),
            (Field::Environment, "environment"),
            (Field::Level, "level"),
            (Field::Type, "type"),
            (Field::Confirmation, "confirmation"),
        ] {
            let mut entry = entry_of("{}");

            entry.set(field, "a value");

            assert_eq!(text_of(&entry), format!(r#"{{"{name}":"a value"}}"#));
            assert_eq!(entry.text(field), "a value");
        }
    }

    #[test]
    fn an_empty_text_takes_away_a_field_of_a_key_and_empties_another_one() {
        let mut entry = entry_of(
            r#"{"confirmation":"usual","environment":"e","kind":"key","level":"asked","notes":"n","scheme":"s","type":"usage-fees"}"#,
        );

        for field in [
            Field::Kind,
            Field::Scheme,
            Field::Environment,
            Field::Level,
            Field::Type,
            Field::Confirmation,
            Field::Notes,
        ] {
            entry.set(field, "");
        }

        assert_eq!(text_of(&entry), r#"{"notes":""}"#);
    }

    #[test]
    fn a_value_that_is_no_text_gives_way_to_a_text_but_not_to_an_empty_one() {
        let mut entry = entry_of(r#"{"kind":7,"notes":["a"]}"#);

        entry.set(Field::Notes, "");
        entry.set(Field::Kind, "");
        assert_eq!(text_of(&entry), r#"{"kind":7,"notes":["a"]}"#);

        entry.set(Field::Notes, "b");
        assert_eq!(text_of(&entry), r#"{"kind":7,"notes":"b"}"#);
    }

    #[test]
    fn a_field_that_is_taken_out_is_gone_also_when_it_holds_no_text() {
        let mut entry = entry_of(r#"{"confirmation":7,"id":"1","type":"usage-fees"}"#);

        entry.take_out(Field::Confirmation);
        entry.take_out(Field::Type);

        assert_eq!(text_of(&entry), r#"{"id":"1"}"#);
    }

    #[test]
    fn the_use_of_a_key_holds_the_words_that_it_knows_alone() {
        let known = entry_of(
            r#"{"confirmation":"usual","environment":"staging","level":"asked","type":"usage-fees"}"#,
        );
        assert_eq!(
            known.use_of_the_key(),
            UseOfAKey {
                environment: Some(String::from("staging")),
                level: Some(LevelInTheFile::Asked),
                key_type: Some(KeyType::UsageFees),
                confirmation: Some(Confirmation::Usual),
            }
        );

        for text in [
            "{}",
            r#"{"confirmation":"high","environment":"","level":"high","type":"other"}"#,
            r#"{"confirmation":7,"environment":7,"level":7,"type":7}"#,
        ] {
            assert_eq!(
                entry_of(text).use_of_the_key(),
                UseOfAKey {
                    environment: None,
                    level: None,
                    key_type: None,
                    confirmation: None,
                },
                "{text}"
            );
        }
    }

    #[test]
    fn a_new_password_of_a_login_ends_its_change_and_gives_the_moment() {
        let mut entry = entry_of(FIELDS_AROUND_A_CHANGE);

        entry.replace_the_password("new", "now");

        assert_eq!(
            text_of(&entry),
            r#"{"change":"c","id":"1","password":"new","passwordChangedAt":"now","passwordKept":"k"}"#
        );
    }

    #[test]
    fn a_new_value_of_a_key_leaves_the_key_that_is_being_made_and_those_at_the_issuer() {
        let mut entry = entry_of(
            r#"{"change":"c","changeFailure":"f","keyBeingMade":"m","keysAtTheIssuer":"i","kind":"key","password":"old","passwordToChangeSince":"t"}"#,
        );

        entry.replace_the_password("new", "now");

        assert_eq!(
            text_of(&entry),
            r#"{"change":"c","keyBeingMade":"m","keysAtTheIssuer":"i","kind":"key","password":"new","passwordChangedAt":"now"}"#
        );
    }

    #[test]
    fn a_new_value_of_a_key_leaves_the_keys_that_were_seen_and_their_uses() {
        let mut entry = entry_of(r#"{"keysSeen":"s","kind":"key","password":"old","uses":"u"}"#);

        entry.replace_the_password("new", "now");

        assert_eq!(
            text_of(&entry),
            r#"{"keysSeen":"s","kind":"key","password":"new","passwordChangedAt":"now","uses":"u"}"#
        );
    }

    #[test]
    fn the_same_password_changes_nothing() {
        let mut entry = entry_of(FIELDS_AROUND_A_CHANGE);

        entry.replace_the_password("old", "now");

        assert_eq!(text_of(&entry), FIELDS_AROUND_A_CHANGE);
    }

    #[test]
    fn the_five_fields_of_a_change_are_dropped_and_the_others_stay() {
        let mut entry = entry_of(FIELDS_AROUND_A_CHANGE);

        entry.drop_the_fields_of_a_change();

        assert_eq!(
            text_of(&entry),
            r#"{"id":"1","password":"old","passwordToChangeSince":"t"}"#
        );
    }

    #[test]
    fn an_entry_has_a_passkey_when_it_holds_the_field_of_one() {
        assert!(entry_of(r#"{"passkey":{}}"#).has_a_passkey());
        assert!(!entry_of(r#"{"password":""}"#).has_a_passkey());
    }

    #[test]
    fn a_mark_of_a_move_that_is_no_text_moves_nothing() {
        let entries: Vec<Entry> =
            serde_json::from_str(r#"[{"id":"a","movedTo":{"id":"c"}},{"id":"c"}]"#).unwrap();

        assert_eq!(ids_of(&entries_in_use(&entries)), ["a", "c"]);
    }

    #[test]
    fn an_entry_goes_with_each_older_one_that_leads_to_it_and_leaves_the_others_of_a_circle() {
        let entries: Vec<Entry> = serde_json::from_str(
            r#"[
                {"id":"old","movedTo":"b"},
                {"id":"a","movedTo":"b"},{"id":"b","movedTo":"c"},{"id":"c","movedTo":"a"}
            ]"#,
        )
        .unwrap();

        let left = without_the_entry(entries, Some("b"));

        assert_eq!(ids_of(&left.iter().collect::<Vec<_>>()), ["a", "c"]);
    }

    #[test]
    fn an_entry_without_an_identifier_goes_and_each_one_with_an_identifier_stays() {
        let entries: Vec<Entry> =
            serde_json::from_str(r#"[{"title":"no id"},{"id":"a"},{"id":"b"}]"#).unwrap();

        let left = without_the_entry(entries, None);

        assert_eq!(ids_of(&left.iter().collect::<Vec<_>>()), ["a", "b"]);
    }
}
