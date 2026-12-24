use crate::code::SECRET_BYTES;
use crate::terminal::TerminalPlace;
use std::env;
use std::ffi::OsString;
use std::fmt;
use std::io;
use std::num::ParseIntError;
use std::path::PathBuf;
use std::process::Command;
use std::time::SystemTime;
use vault_key::sealed::{self, random_bytes};

const PATH_OF_ID: &str = "/usr/bin/id";
const PATH_OF_SUDO: &str = "/usr/bin/sudo";
const PATH_OF_VISUDO: &str = "/usr/sbin/visudo";
const FOLDER_OF_THE_RULES_OF_SUDO: &str = "/etc/sudoers.d";
const PATH_OF_THE_CONTROLLING_TERMINAL: &str = "/dev/tty";
const ID_OF_ROOT: u32 = 0;

pub type Secret = [u8; SECRET_BYTES];

pub struct UserOfSudo {
    pub id: Option<OsString>,
    pub name: Option<OsString>,
}

pub struct Machine {
    pub user: u32,
    pub trusted_owner: u32,
    pub program: PathBuf,
    pub folder_of_the_rule: PathBuf,
    pub sudo: PathBuf,
    pub visudo: PathBuf,
    pub terminal: TerminalPlace,
    pub clock: Box<dyn Fn() -> SystemTime>,
    pub new_secret: Box<dyn Fn() -> Result<Secret, sealed::Failure>>,
    pub user_of_sudo: UserOfSudo,
}

#[derive(Debug)]
pub enum Failure {
    IdNotRun(io::Error),
    IdNotANumber(ParseIntError),
    ItsOwnPathNotRead(io::Error),
    #[cfg(feature = "stand-ins")]
    StandInNotRead(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::IdNotRun(cause) => write!(
                formatter,
                "{PATH_OF_ID} 로 이 프로그램을 실행한 사용자를 알아내지 못했습니다: {cause}"
            ),
            Self::IdNotANumber(cause) => write!(
                formatter,
                "{PATH_OF_ID} 가 사용자 id 를 숫자로 주지 않았습니다: {cause}"
            ),
            Self::ItsOwnPathNotRead(cause) => {
                write!(
                    formatter,
                    "vault-key-code 의 위치를 읽지 못했습니다: {cause}"
                )
            }
            #[cfg(feature = "stand-ins")]
            Self::StandInNotRead(name) => write!(formatter, "{name} 를 읽지 못했습니다"),
        }
    }
}

fn id_of_the_user_it_runs_as() -> Result<u32, Failure> {
    let output = Command::new(PATH_OF_ID)
        .arg("-u")
        .env_clear()
        .output()
        .map_err(Failure::IdNotRun)?;
    String::from_utf8_lossy(&output.stdout)
        .trim()
        .parse()
        .map_err(Failure::IdNotANumber)
}

pub fn machine_of_this_mac() -> Result<Machine, Failure> {
    Ok(Machine {
        user: id_of_the_user_it_runs_as()?,
        trusted_owner: ID_OF_ROOT,
        program: env::current_exe().map_err(Failure::ItsOwnPathNotRead)?,
        folder_of_the_rule: PathBuf::from(FOLDER_OF_THE_RULES_OF_SUDO),
        sudo: PathBuf::from(PATH_OF_SUDO),
        visudo: PathBuf::from(PATH_OF_VISUDO),
        terminal: TerminalPlace {
            input: PathBuf::from(PATH_OF_THE_CONTROLLING_TERMINAL),
            output: PathBuf::from(PATH_OF_THE_CONTROLLING_TERMINAL),
            hides_what_is_typed: true,
        },
        clock: Box::new(SystemTime::now),
        new_secret: Box::new(random_bytes::<SECRET_BYTES>),
        user_of_sudo: UserOfSudo {
            id: env::var_os("SUDO_UID"),
            name: env::var_os("SUDO_USER"),
        },
    })
}

#[cfg(not(feature = "stand-ins"))]
pub fn machine_to_use() -> Result<Machine, Failure> {
    machine_of_this_mac()
}

#[cfg(feature = "stand-ins")]
pub fn machine_to_use() -> Result<Machine, Failure> {
    machine_of_this_mac().and_then(crate::stand_ins::over)
}
