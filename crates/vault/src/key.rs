#[cfg(unix)]
mod in_this_process;

#[cfg(unix)]
pub use in_this_process::{run, run_a_part};

use crate::own_file::{NoPlace, OwnFile};
use std::fmt;

const NAME_OF_THE_HELPER: &str = "vault-key-presence";

#[derive(Debug)]
pub enum Failure {
    OfMacosAndLinuxAlone,
    OwnFile(NoPlace),
    NotInstalled,
    OfAnAct { message: String, status: u8 },
    Ended { status: u8 },
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OfMacosAndLinuxAlone => formatter.write_str(
                "vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.",
            ),
            Self::OwnFile(cause) => cause.fmt(formatter),
            Self::NotInstalled => write!(
                formatter,
                "{NAME_OF_THE_HELPER} 가 설치되어 있지 않습니다. vault 저장소의 scripts/install-in-wsl.sh 로 설치하세요"
            ),
            Self::OfAnAct { message, .. } => formatter.write_str(message),
            Self::Ended { status } => write!(formatter, "vault key 가 {status} 로 끝났습니다"),
        }
    }
}

pub fn is_installed(own_file: &OwnFile) -> Result<bool, NoPlace> {
    if cfg!(target_os = "macos") {
        return Ok(true);
    }
    own_file
        .beside(NAME_OF_THE_HELPER)
        .map(|helper| helper.is_file())
}

#[cfg(not(unix))]
pub fn run(_command: &crate::command_line::CommandOfTheKeys) -> Result<(), Failure> {
    Err(Failure::OfMacosAndLinuxAlone)
}

#[cfg(not(unix))]
pub fn run_a_part(_arguments: &[std::ffi::OsString]) -> Option<Result<(), Failure>> {
    None
}
