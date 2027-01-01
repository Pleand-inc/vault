use crate::keys::Level;
use crate::protocol::{Act, Names, Why};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fmt;
use std::fs::{self, DirBuilder, File, OpenOptions, Permissions};
use std::io::{self, Read, Write};
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use time::error::Format;
use time::macros::format_description;
use time::OffsetDateTime;

pub const MOST_LINES: usize = 10_000;
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o600;
const MODE_OF_A_FOLDER_OF_ITS_OWNER: u32 = 0o700;
const END_OF_A_LINE: u8 = b'\n';

#[derive(Debug)]
pub enum Failure {
    NotOpened { file: PathBuf, cause: io::Error },
    NotWritten { file: PathBuf, cause: io::Error },
    NotRead { file: PathBuf, cause: io::Error },
    NotALine(serde_json::Error),
    TimeNotWritten(Format),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotOpened { file, cause } => write!(
                formatter,
                "기록 파일 {} 을 열지 못했습니다: {cause}",
                file.display()
            ),
            Self::NotWritten { file, cause } => write!(
                formatter,
                "기록 파일 {} 에 쓰지 못했습니다: {cause}",
                file.display()
            ),
            Self::NotRead { file, cause } => write!(
                formatter,
                "기록 파일 {} 을 읽지 못했습니다: {cause}",
                file.display()
            ),
            Self::NotALine(cause) => write!(formatter, "기록할 줄을 만들지 못했습니다: {cause}"),
            Self::TimeNotWritten(cause) => {
                write!(formatter, "기록할 시각을 쓰지 못했습니다: {cause}")
            }
        }
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum By {
    Code,
    Presence,
    Window,
    Device,
    Held,
    Added,
    AddedAsAValue,
    Allowed,
    AllowedAsAValue,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct KeyOfALine {
    pub name: String,
    pub level: Option<Level>,
    pub by: Option<By>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AccountOfALine {
    First,
    Further { address: String },
}

impl From<Option<String>> for AccountOfALine {
    fn from(written: Option<String>) -> Self {
        written.map_or(Self::First, |address| Self::Further { address })
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Refusal {
    NotEnrolled,
    PresenceRefused,
    PresenceStale,
    NoKey,
    NoKeyForTheEnvironment,
    TwoKeys,
    NamedTwice,
    KeysDiffer,
    NewCodeNeeded,
    MinutesOutOfRange,
    Trouble,
    KeysNotOpen,
    AskedKey,
    DeviceRefused,
    DeviceDidNotAnswer,
    DeviceCannotGive,
    AnswerNotOpened,
    DeviceNotAsked,
    ConnectionEnded,
    Withdrawn,
    ScreenLocked,
    ServerNotReached,
    NotConnected,
    OlderProcess,
    NotRecorded,
    Failed,
    AddedKeyEnded,
    AddedKeyNotOpen,
    FormNotOfTheScheme,
    NoAddedKey,
}

impl From<&Why> for Refusal {
    fn from(why: &Why) -> Self {
        match why {
            Why::NotEnrolled => Self::NotEnrolled,
            Why::PresenceRefused => Self::PresenceRefused,
            Why::PresenceStale => Self::PresenceStale,
            Why::NoKey { .. } => Self::NoKey,
            Why::NoKeyForTheEnvironment { .. } => Self::NoKeyForTheEnvironment,
            Why::TwoKeys { .. } => Self::TwoKeys,
            Why::NamedTwice { .. } => Self::NamedTwice,
            Why::KeysDiffer { .. } => Self::KeysDiffer,
            Why::NewCodeNeeded { .. } => Self::NewCodeNeeded,
            Why::WindowOutOfRange { .. } => Self::MinutesOutOfRange,
            Why::KeysNotOpen => Self::KeysNotOpen,
            Why::AskedKeyAtAStandingAddress { .. } => Self::AskedKey,
            Why::NotRecorded { .. } | Why::Trouble { .. } => Self::Trouble,
        }
    }
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct FirstLine {
    pub id: String,
    pub time: String,
    pub act: Act,
    pub environment: Option<String>,
    pub keys: Vec<KeyOfALine>,
    pub refused: Option<Refusal>,
    pub program: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct EndLine {
    pub id: String,
    pub time: String,
    pub requests: usize,
    pub status: Option<u8>,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(tag = "act", rename = "login")]
pub struct LineOfALogin {
    pub id: String,
    pub time: String,
    pub page: String,
    pub by: Option<By>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
    pub refused: Option<Refusal>,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum ActOnAnAddedKey {
    Add,
    Remove,
    HandOver,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct LineOfAnAddedKey {
    pub id: String,
    pub time: String,
    pub act: ActOnAnAddedKey,
    pub name: String,
    pub environment: Option<String>,
    pub scheme: String,
    pub program: Option<String>,
}

fn keys_of_a_refusal(names: &Names) -> Vec<KeyOfALine> {
    [&names.name]
        .into_iter()
        .chain(&names.then)
        .map(|name| KeyOfALine {
            name: name.clone(),
            level: None,
            by: None,
            account: None,
        })
        .collect()
}

pub fn utc_of(moment: SystemTime) -> Result<String, Failure> {
    OffsetDateTime::from(moment)
        .format(format_description!(
            "[year]-[month]-[day]T[hour]:[minute]:[second]Z"
        ))
        .map_err(Failure::TimeNotWritten)
}

#[must_use]
pub fn file_name_of(program: &str) -> Option<String> {
    Path::new(program)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
}

pub struct RunToRecord {
    pub act: Act,
    pub names: Names,
    pub program: Option<String>,
}

impl RunToRecord {
    pub fn line(&self, id: String, now: SystemTime) -> Result<FirstLine, Failure> {
        Ok(FirstLine {
            id,
            time: utc_of(now)?,
            act: self.act,
            environment: self.names.environment.clone(),
            keys: keys_of_a_refusal(&self.names),
            refused: None,
            program: self.program.as_deref().and_then(file_name_of),
        })
    }
}

impl FirstLine {
    fn is_a_refusal_of_a_standing_address(&self) -> bool {
        self.act == Act::Stand && self.refused.is_some()
    }

    fn repeats(&self, before: &Self) -> bool {
        self.is_a_refusal_of_a_standing_address()
            && before.is_a_refusal_of_a_standing_address()
            && self.refused == before.refused
            && self.environment == before.environment
            && self.keys == before.keys
    }
}

struct Opened {
    record: File,
    _locked_while_it_is_held: File,
}

fn opened(file: &Path) -> io::Result<Opened> {
    let its_folder = file.parent().unwrap_or(file);
    DirBuilder::new()
        .recursive(true)
        .mode(MODE_OF_A_FOLDER_OF_ITS_OWNER)
        .create(its_folder)?;
    let folder = File::open(its_folder)?;
    folder.lock()?;
    let record = OpenOptions::new()
        .read(true)
        .append(true)
        .create(true)
        .mode(MODE_OF_ITS_OWNER_ALONE)
        .open(file)?;
    record.set_permissions(Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE))?;
    Ok(Opened {
        record,
        _locked_while_it_is_held: folder,
    })
}

fn lines_of(text: &[u8]) -> Vec<&[u8]> {
    text.split(|byte| *byte == END_OF_A_LINE)
        .filter(|line| !line.is_empty())
        .collect()
}

fn text_of(lines: &[&[u8]]) -> Vec<u8> {
    lines
        .iter()
        .flat_map(|line| line.iter().copied().chain([END_OF_A_LINE]))
        .collect()
}

fn append(record: &mut File, before: &[u8], line: &[u8]) -> io::Result<()> {
    let length_before = record.metadata()?.len();
    let ends_with_a_line = before.last().is_none_or(|last| *last == END_OF_A_LINE);
    let mut written = Vec::new();
    if !ends_with_a_line {
        written.push(END_OF_A_LINE);
    }
    written.extend_from_slice(&text_of(&[line]));
    record
        .write_all(&written)
        .or_else(|cause| record.set_len(length_before).and(Err(cause)))
}

fn write_beside_and_rename(file: &Path, text: &[u8]) -> io::Result<()> {
    let beside = file.with_extension("writing");
    let mut writing = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(MODE_OF_ITS_OWNER_ALONE)
        .open(&beside)?;
    writing.set_permissions(Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE))?;
    writing
        .write_all(text)
        .and_then(|()| fs::rename(&beside, file))
        .or_else(|cause| fs::remove_file(&beside).and(Err(cause)))
}

fn write_unless(
    is_not_needed_after: &dyn Fn(&[u8]) -> bool,
    file: &Path,
    line: &impl Serialize,
) -> Result<(), Failure> {
    let line = serde_json::to_vec(line).map_err(Failure::NotALine)?;
    let mut opened = opened(file).map_err(|cause| Failure::NotOpened {
        file: file.to_owned(),
        cause,
    })?;
    let not_written = |cause| Failure::NotWritten {
        file: file.to_owned(),
        cause,
    };
    let mut before = Vec::new();
    opened
        .record
        .read_to_end(&mut before)
        .map_err(not_written)?;
    let mut lines = lines_of(&before);
    if lines.last().is_some_and(|last| is_not_needed_after(last)) {
        return Ok(());
    }
    if lines.len() < MOST_LINES {
        return append(&mut opened.record, &before, &line).map_err(not_written);
    }
    let count_of_the_oldest = lines.len() + 1 - MOST_LINES;
    lines.drain(..count_of_the_oldest);
    lines.push(&line);
    write_beside_and_rename(file, &text_of(&lines)).map_err(not_written)
}

pub fn check_that_it_can_be_written(file: &Path) -> Result<(), Failure> {
    opened(file).map(drop).map_err(|cause| Failure::NotOpened {
        file: file.to_owned(),
        cause,
    })
}

pub fn write_a_first_line(file: &Path, line: &FirstLine) -> Result<(), Failure> {
    let repeats = |last: &[u8]| {
        serde_json::from_slice::<FirstLine>(last).is_ok_and(|before| line.repeats(&before))
    };
    write_unless(&repeats, file, line)
}

pub fn write_an_end(file: &Path, line: &EndLine) -> Result<(), Failure> {
    write_unless(&|_last| false, file, line)
}

pub fn write_a_login(file: &Path, line: &LineOfALogin) -> Result<(), Failure> {
    write_unless(&|_last| false, file, line)
}

pub fn write_of_an_added_key(file: &Path, line: &LineOfAnAddedKey) -> Result<(), Failure> {
    write_unless(&|_last| false, file, line)
}

pub fn last_lines(file: &Path, count: usize) -> Result<Vec<u8>, Failure> {
    let text = match fs::read(file) {
        Ok(text) => text,
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(cause) => {
            return Err(Failure::NotRead {
                file: file.to_owned(),
                cause,
            })
        }
    };
    let lines = lines_of(&text);
    let of_the_last = lines.iter().rev().take(count).rev().copied();
    Ok(text_of(&of_the_last.collect::<Vec<_>>()))
}

fn each_that_is_read<Line: DeserializeOwned>(text: &[u8]) -> impl Iterator<Item = Line> + '_ {
    lines_of(text)
        .into_iter()
        .filter_map(|line| serde_json::from_slice(line).ok())
}

const fn tells_an_account(by: By) -> bool {
    match by {
        By::Code | By::Presence | By::Window | By::Device => true,
        By::Held | By::Added | By::AddedAsAValue | By::Allowed | By::AllowedAsAValue => false,
    }
}

pub fn accounts_that_gave_the_keys(
    file: &Path,
    environment: Option<&str>,
) -> Result<HashMap<String, AccountOfALine>, Failure> {
    let text = last_lines(file, MOST_LINES)?;
    Ok(each_that_is_read::<FirstLine>(&text)
        .filter(|line| line.act == Act::Run && line.environment.as_deref() == environment)
        .flat_map(|line| line.keys)
        .filter(|key| key.by.is_some_and(tells_an_account))
        .map(|key| (key.name, key.account.into()))
        .collect())
}

pub fn account_that_gave_the_login(
    file: &Path,
    page: &str,
) -> Result<Option<AccountOfALine>, Failure> {
    let text = last_lines(file, MOST_LINES)?;
    Ok(each_that_is_read::<LineOfALogin>(&text)
        .filter(|line| line.page == page && line.by == Some(By::Device))
        .last()
        .map(|line| line.account.into()))
}
