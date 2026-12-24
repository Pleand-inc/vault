use crate::places::text_of;
use serde::Deserialize;
use std::fmt;
use std::fs;
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};

const LOWEST_PORT: i64 = 1024;
const HIGHEST_PORT: i64 = 65535;
const FEWEST_CHARACTERS_OF_A_TOKEN: usize = 32;
const MODE_OF_A_READING_BY_OTHERS: u32 = 0o044;

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    NotAStanding(serde_json::Error),
    NoStanding,
    ReadByOthers(PathBuf),
    NoPort,
    PortOutOfRange(i64),
    NoToken,
    TokenTooShort(usize),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotRead(cause) => {
                write!(formatter, "설정 파일 vault-key.json 을 읽지 못했습니다: {cause}")
            }
            Self::NotAStanding(cause) => write!(
                formatter,
                "설정 파일 vault-key.json 의 standing 을 읽지 못했습니다({}행 {}열). port 는 수로, token 은 글로 적으세요",
                cause.line(),
                cause.column()
            ),
            Self::NoStanding => formatter.write_str(
                "설정 파일 vault-key.json 에 standing 이 없습니다. standing 에 port 와 token 을 적으세요",
            ),
            Self::ReadByOthers(path) => write!(
                formatter,
                "{0} 를 다른 사용자도 읽을 수 있습니다. chmod 600 '{0}' 으로 고치세요",
                path.display()
            ),
            Self::NoPort => write!(
                formatter,
                "standing.port 가 없습니다. {LOWEST_PORT} 에서 {HIGHEST_PORT} 사이의 수를 적으세요"
            ),
            Self::PortOutOfRange(port) => write!(
                formatter,
                "standing.port 가 {port} 입니다. {LOWEST_PORT} 에서 {HIGHEST_PORT} 사이의 수를 적으세요"
            ),
            Self::NoToken => write!(
                formatter,
                "standing.token 이 없습니다. {FEWEST_CHARACTERS_OF_A_TOKEN}자 이상의 글을 적으세요"
            ),
            Self::TokenTooShort(count) => write!(
                formatter,
                "standing.token 이 {count}자입니다. {FEWEST_CHARACTERS_OF_A_TOKEN}자 이상의 글을 적으세요"
            ),
        }
    }
}

pub struct Standing {
    pub port: u16,
    pub token: String,
}

#[derive(Deserialize)]
struct Settings {
    standing: Option<StandingAsWritten>,
}

#[derive(Deserialize)]
struct StandingAsWritten {
    port: Option<i64>,
    token: Option<String>,
}

fn port_of(written: Option<i64>) -> Result<u16, Failure> {
    let port = written.ok_or(Failure::NoPort)?;
    u16::try_from(port)
        .ok()
        .filter(|_| (LOWEST_PORT..=HIGHEST_PORT).contains(&port))
        .ok_or(Failure::PortOutOfRange(port))
}

fn token_of(written: Option<String>) -> Result<String, Failure> {
    let token = written.ok_or(Failure::NoToken)?;
    let count = token.chars().count();
    if count < FEWEST_CHARACTERS_OF_A_TOKEN {
        return Err(Failure::TokenTooShort(count));
    }
    Ok(token)
}

fn is_read_by_others(settings_file: &Path) -> Result<bool, Failure> {
    let mode = fs::metadata(settings_file)
        .map_err(Failure::NotRead)?
        .permissions()
        .mode();
    Ok(mode & MODE_OF_A_READING_BY_OTHERS != 0)
}

pub fn standing_in(settings_file: &Path) -> Result<Standing, Failure> {
    let text = text_of(settings_file)
        .map_err(Failure::NotRead)?
        .ok_or(Failure::NoStanding)?;
    let settings: Settings = serde_json::from_str(&text).map_err(Failure::NotAStanding)?;
    let written = settings.standing.ok_or(Failure::NoStanding)?;
    if is_read_by_others(settings_file)? {
        return Err(Failure::ReadByOthers(settings_file.to_owned()));
    }
    Ok(Standing {
        port: port_of(written.port)?,
        token: token_of(written.token)?,
    })
}
