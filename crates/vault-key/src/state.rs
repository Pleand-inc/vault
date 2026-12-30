use crate::keys::label_of;
use crate::protocol::{AskedKeys, GroupOfOpenKeys, OpenKey, OpenKeysOfTheVault, Window};
use std::fmt;
use std::num::TryFromIntError;
use time::error::{ComponentRange, Format, IndeterminateOffset};
use time::macros::format_description;
use time::{OffsetDateTime, UtcOffset};

pub const WORDS_OF_CLOSED_KEYS: &str = "키가 닫혀 있습니다.";
pub const WORDS_OF_CLOSED_ASKED_KEYS: &str =
    "중요한 키는 닫혔습니다. 인증 앱의 새 코드로 다시 열 수 있습니다.";
pub const WORDS_OF_KEYS_OF_AN_OLDER_PROCESS: &str =
    "업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.";

#[derive(Debug)]
pub enum Failure {
    TimeOutOfRange(TryFromIntError),
    NotATime(ComponentRange),
    NoLocalOffset(IndeterminateOffset),
    TimeNotWritten(Format),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TimeOutOfRange(cause) => {
                write!(formatter, "키가 닫히는 시각이 범위를 벗어났습니다: {cause}")
            }
            Self::NotATime(cause) => {
                write!(formatter, "키가 닫히는 시각을 읽지 못했습니다: {cause}")
            }
            Self::NoLocalOffset(cause) => {
                write!(formatter, "이 Mac 의 시간대를 읽지 못했습니다: {cause}")
            }
            Self::TimeNotWritten(cause) => {
                write!(formatter, "키가 닫히는 시각을 쓰지 못했습니다: {cause}")
            }
        }
    }
}

pub fn local_time_of(unix_time: u64) -> Result<OffsetDateTime, Failure> {
    let seconds = i64::try_from(unix_time).map_err(Failure::TimeOutOfRange)?;
    let moment = OffsetDateTime::from_unix_timestamp(seconds).map_err(Failure::NotATime)?;
    let offset = UtcOffset::local_offset_at(moment).map_err(Failure::NoLocalOffset)?;
    Ok(moment.to_offset(offset))
}

pub fn local_time_now() -> Result<OffsetDateTime, Failure> {
    OffsetDateTime::now_local().map_err(Failure::NoLocalOffset)
}

fn time_of_the_day(until: OffsetDateTime, now: OffsetDateTime) -> Result<String, Failure> {
    if until.date() == now.date() {
        until.format(format_description!("[hour]:[minute]"))
    } else {
        until.format(format_description!("[year]-[month]-[day] [hour]:[minute]"))
    }
    .map_err(Failure::TimeNotWritten)
}

fn words_of_a_whole_group_of_usual_keys(end: &str) -> String {
    format!("키가 {end} 까지 열려 있습니다.")
}

fn words_of_a_whole_group_of_asked_keys(end: &str) -> String {
    format!("중요한 키는 {end} 까지 열려 있습니다.")
}

fn words_of_keys_with_one_end(labels: &[String], end: &str) -> String {
    format!("{} 키가 {end} 까지 열려 있습니다.", labels.join(", "))
}

pub fn words_of_open_keys(until: OffsetDateTime, now: OffsetDateTime) -> Result<String, Failure> {
    time_of_the_day(until, now).map(|end| words_of_a_whole_group_of_usual_keys(&end))
}

pub fn words_of_open_asked_keys(
    until: OffsetDateTime,
    now: OffsetDateTime,
) -> Result<String, Failure> {
    time_of_the_day(until, now).map(|end| words_of_a_whole_group_of_asked_keys(&end))
}

fn label_of_the_open(key: &OpenKey) -> String {
    label_of(&key.name, key.environment.as_deref())
}

struct KeysWithOneEnd {
    end: String,
    labels: Vec<String>,
}

fn words_of_a_group(
    group: &GroupOfOpenKeys,
    words_of_the_whole: fn(&str) -> String,
    end_at: &dyn Fn(u64) -> Result<String, Failure>,
) -> Result<Vec<String>, Failure> {
    let mut keys: Vec<&OpenKey> = group.keys.iter().collect();
    keys.sort_by_key(|key| key.unix_time);
    let mut ends: Vec<KeysWithOneEnd> = Vec::new();
    for key in keys {
        let end = end_at(key.unix_time)?;
        let label = label_of_the_open(key);
        match ends.last_mut() {
            Some(before) if before.end == end => before.labels.push(label),
            Some(_) | None => ends.push(KeysWithOneEnd {
                end,
                labels: vec![label],
            }),
        }
    }
    Ok(match ends.as_slice() {
        [one] if group.is_whole => vec![words_of_the_whole(&one.end)],
        ends => ends
            .iter()
            .map(|each| words_of_keys_with_one_end(&each.labels, &each.end))
            .collect(),
    })
}

fn words_of_the_window(
    window: &Window,
    end_at: &dyn Fn(u64) -> Result<String, Failure>,
) -> Result<Vec<String>, Failure> {
    let mut words = vec![words_of_a_whole_group_of_usual_keys(&end_at(
        window.unix_time,
    )?)];
    match window.asked_keys {
        None => {}
        Some(AskedKeys::Closed) => words.push(String::from(WORDS_OF_CLOSED_ASKED_KEYS)),
        Some(AskedKeys::OpenUntil { unix_time }) => {
            words.push(words_of_a_whole_group_of_asked_keys(&end_at(unix_time)?));
        }
    }
    Ok(words)
}

fn words_of_the_keys_with_their_own_ends(
    keys: &OpenKeysOfTheVault,
    window: Option<&Window>,
    end_at: &dyn Fn(u64) -> Result<String, Failure>,
) -> Result<Vec<String>, Failure> {
    let mut words = words_of_a_group(&keys.usual, words_of_a_whole_group_of_usual_keys, end_at)?;
    let needs_a_new_code =
        window.is_some_and(|window| window.asked_keys == Some(AskedKeys::Closed));
    if needs_a_new_code {
        words.push(String::from(WORDS_OF_CLOSED_ASKED_KEYS));
    } else {
        words.extend(words_of_a_group(
            &keys.asked,
            words_of_a_whole_group_of_asked_keys,
            end_at,
        )?);
    }
    Ok(words)
}

pub fn words_of_each_open_key(
    (window, keys_with_their_own_ends, keys_of_devices): (
        Option<&Window>,
        Option<&OpenKeysOfTheVault>,
        &[OpenKey],
    ),
    now: OffsetDateTime,
    time_of: &dyn Fn(u64) -> Result<OffsetDateTime, Failure>,
) -> Result<Vec<String>, Failure> {
    let end_at = |unix_time| time_of_the_day(time_of(unix_time)?, now);
    let mut words = match (keys_with_their_own_ends, window) {
        (Some(keys), window) => words_of_the_keys_with_their_own_ends(keys, window, &end_at)?,
        (None, Some(window)) => words_of_the_window(window, &end_at)?,
        (None, None) => Vec::new(),
    };
    for key in keys_of_devices {
        let end = end_at(key.unix_time)?;
        words.push(words_of_keys_with_one_end(&[label_of_the_open(key)], &end));
    }
    Ok(words)
}
