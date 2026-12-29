use super::code::SECRET_BYTES;
use super::places::{CODE_FOLDER, FOLDER_OF_THE_LINK, INSTALLED_VAULT};
use super::replaceable::Trust;
use super::terminal::TerminalPlace;
use crate::own_file::{NoPlace, OwnFile};
use rustix::fs::Uid;
use std::env;
use std::ffi::OsString;
use std::fmt;
use std::fs::File;
use std::io;
use std::os::unix::fs::MetadataExt;
use std::path::PathBuf;
use std::process::Command;
use std::time::SystemTime;
use vault_key::sealed::{self, random_bytes};

const PATH_OF_ID: &str = "/usr/bin/id";
const PATH_OF_SUDO: &str = "/usr/bin/sudo";
const PATH_OF_VISUDO: &str = "/usr/sbin/visudo";
const PATH_OF_DSCL: &str = "/usr/bin/dscl";
const FOLDER_OF_THE_RULES_OF_SUDO: &str = "/etc/sudoers.d";
const PATH_OF_THE_CONTROLLING_TERMINAL: &str = "/dev/tty";
const ID_OF_ROOT: u32 = 0;

pub type Secret = [u8; SECRET_BYTES];
pub type GiveTo = dyn Fn(&File, u32) -> io::Result<()>;

pub struct UserOfSudo {
    pub id: Option<OsString>,
    pub name: Option<OsString>,
}

pub struct Machine {
    pub name_of_the_user: Box<dyn Fn() -> Result<String, Failure>>,
    pub trust: Trust,
    pub vault: PathBuf,
    pub installed_vault: PathBuf,
    pub folder_of_the_link: PathBuf,
    pub code_folder: PathBuf,
    pub folder_of_the_rules: PathBuf,
    pub sudo: PathBuf,
    pub visudo: PathBuf,
    pub dscl: PathBuf,
    pub terminal: TerminalPlace,
    pub clock: Box<dyn Fn() -> SystemTime>,
    pub new_secret: Box<dyn Fn() -> Result<Secret, sealed::Failure>>,
    pub give_to: Box<GiveTo>,
    pub user_of_sudo: UserOfSudo,
}

#[derive(Debug)]
pub enum Failure {
    IdNotRun(io::Error),
    ItsOwnFileNotFound(NoPlace),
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
            Self::ItsOwnFileNotFound(cause) => cause.fmt(formatter),
            #[cfg(feature = "stand-ins")]
            Self::StandInNotRead(name) => write!(formatter, "{name} 를 읽지 못했습니다"),
        }
    }
}

fn name_of_the_user_it_runs_as() -> Result<String, Failure> {
    let output = Command::new(PATH_OF_ID)
        .arg("-un")
        .env_clear()
        .output()
        .map_err(Failure::IdNotRun)?;
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn give(file: &File, number: u32) -> io::Result<()> {
    rustix::fs::fchown(file, Some(Uid::from_raw(number)), None).map_err(io::Error::from)
}

fn machine_of_this_mac() -> Result<Machine, Failure> {
    let own_file = OwnFile::of_this_process();
    Ok(Machine {
        name_of_the_user: Box::new(name_of_the_user_it_runs_as),
        trust: Trust {
            owner_beside_root: ID_OF_ROOT,
            owner_of: Box::new(|_path, metadata| metadata.uid()),
        },
        vault: own_file
            .path()
            .map_err(Failure::ItsOwnFileNotFound)?
            .to_owned(),
        installed_vault: PathBuf::from(INSTALLED_VAULT),
        folder_of_the_link: PathBuf::from(FOLDER_OF_THE_LINK),
        code_folder: PathBuf::from(CODE_FOLDER),
        folder_of_the_rules: PathBuf::from(FOLDER_OF_THE_RULES_OF_SUDO),
        sudo: PathBuf::from(PATH_OF_SUDO),
        visudo: PathBuf::from(PATH_OF_VISUDO),
        dscl: PathBuf::from(PATH_OF_DSCL),
        terminal: TerminalPlace {
            input: PathBuf::from(PATH_OF_THE_CONTROLLING_TERMINAL),
            output: PathBuf::from(PATH_OF_THE_CONTROLLING_TERMINAL),
            hides_what_is_typed: true,
        },
        clock: Box::new(SystemTime::now),
        new_secret: Box::new(random_bytes::<SECRET_BYTES>),
        give_to: Box::new(give),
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
    machine_of_this_mac().and_then(super::stand_ins::over)
}
