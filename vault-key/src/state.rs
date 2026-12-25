use crate::keys::label_of;
use crate::protocol::{AskedKeys, OpenKeyOfADevice, Window};
use std::fmt;
use std::num::TryFromIntError;
use time::error::{ComponentRange, Format, IndeterminateOffset};
use time::macros::format_description;
use time::{OffsetDateTime, UtcOffset};

pub const WORDS_OF_CLOSED_KEYS: &str = "키가 닫혀 있습니다.";
pub const WORDS_OF_CLOSED_ASKED_KEYS: &str =
    "쓸 때마다 묻는 키는 닫혔습니다. 인증 앱의 새 코드로 다시 열 수 있습니다.";
pub const WORDS_OF_KEYS_OF_AN_OLDER_PROCESS: &str =
    "업데이트하기 전의 vault-key 가 키를 쥐고 있습니다. vault-key 가 업데이트되어 다음 실행이 그 키를 닫습니다.";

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

pub fn words_of_open_keys(until: OffsetDateTime, now: OffsetDateTime) -> Result<String, Failure> {
    let end = time_of_the_day(until, now)?;
    Ok(format!("키가 {end} 까지 열려 있습니다."))
}

pub fn words_of_open_asked_keys(
    until: OffsetDateTime,
    now: OffsetDateTime,
) -> Result<String, Failure> {
    let end = time_of_the_day(until, now)?;
    Ok(format!("쓸 때마다 묻는 키는 {end} 까지 열려 있습니다."))
}

fn words_of_an_open_key_of_a_device(
    label: &str,
    until: OffsetDateTime,
    now: OffsetDateTime,
) -> Result<String, Failure> {
    let end = time_of_the_day(until, now)?;
    Ok(format!("{label} 키가 {end} 까지 열려 있습니다."))
}

pub fn words_of_each_open_key(
    (window, keys_of_devices): (Option<&Window>, &[OpenKeyOfADevice]),
    now: OffsetDateTime,
    time_of: &dyn Fn(u64) -> Result<OffsetDateTime, Failure>,
) -> Result<Vec<String>, Failure> {
    let of_the_window = window.map(|window| words_of_open_keys(time_of(window.unix_time)?, now));
    let of_the_asked_keys =
        window
            .and_then(|window| window.asked_keys.as_ref())
            .map(|asked_keys| match asked_keys {
                AskedKeys::Closed => Ok(String::from(WORDS_OF_CLOSED_ASKED_KEYS)),
                AskedKeys::OpenUntil { unix_time } => {
                    words_of_open_asked_keys(time_of(*unix_time)?, now)
                }
            });
    let of_the_devices = keys_of_devices.iter().map(|key| {
        let label = label_of(&key.name, key.environment.as_deref());
        words_of_an_open_key_of_a_device(&label, time_of(key.unix_time)?, now)
    });
    of_the_window
        .into_iter()
        .chain(of_the_asked_keys)
        .chain(of_the_devices)
        .collect()
}
