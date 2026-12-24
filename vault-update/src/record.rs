use std::fmt;
use std::fs::File;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use time::error::{Format, IndeterminateOffset};
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use vault_file::access::{new_file, FOR_THE_USER_ALONE};

const NAME_OF_THE_RECORD: &str = "apply.log";

#[derive(Debug)]
pub enum Failure {
    NoLocalTime(IndeterminateOffset),
    TimeNotWritten(Format),
    NotWritten(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoLocalTime(cause) => {
                write!(formatter, "이 컴퓨터의 시각을 알 수 없습니다 ({cause})")
            }
            Self::TimeNotWritten(cause) => {
                write!(formatter, "기록에 시각을 적지 못했습니다 ({cause})")
            }
            Self::NotWritten(cause) => write!(formatter, "기록을 쓰지 못했습니다 ({cause})"),
        }
    }
}

#[must_use]
pub fn file_in(folder: &Path) -> PathBuf {
    folder.join(NAME_OF_THE_RECORD)
}

pub struct Record {
    file: File,
}

impl Record {
    pub fn beginning_in(folder: &Path) -> Result<Self, Failure> {
        new_file(&file_in(folder), FOR_THE_USER_ALONE)
            .map(|file| Self { file })
            .map_err(Failure::NotWritten)
    }

    pub fn keep(&mut self, line: &str) -> Result<(), Failure> {
        let moment = OffsetDateTime::now_local()
            .map_err(Failure::NoLocalTime)?
            .truncate_to_second()
            .format(&Rfc3339)
            .map_err(Failure::TimeNotWritten)?;
        self.file
            .write_all(format!("{moment} {line}\n").as_bytes())
            .map_err(Failure::NotWritten)
    }
}
