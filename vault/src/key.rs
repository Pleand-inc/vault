#[cfg(unix)]
mod in_the_place_of_vault;

#[cfg(unix)]
pub use in_the_place_of_vault::run;

use std::fmt;
use std::path::PathBuf;
use std::{env, fs, io};

const NAME_OF_THE_PROGRAM: &str = "vault-key";
const SCRIPT_THAT_INSTALLS: &str = if cfg!(target_os = "macos") {
    "scripts/install.sh"
} else {
    "scripts/install-in-wsl.sh"
};

#[derive(Debug)]
pub enum Failure {
    OfMacosAndLinuxAlone,
    NoPlaceOfThisProgram(io::Error),
    NotInstalled,
    NotStarted(PathBuf, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OfMacosAndLinuxAlone => formatter.write_str(
                "vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.",
            ),
            Self::NoPlaceOfThisProgram(cause) => {
                write!(formatter, "vault 파일의 위치를 찾지 못했습니다 ({cause})")
            }
            Self::NotInstalled => write!(
                formatter,
                "vault-key 가 설치되어 있지 않습니다. vault 저장소의 {SCRIPT_THAT_INSTALLS} 로 설치하세요"
            ),
            Self::NotStarted(program, cause) => write!(
                formatter,
                "{} 를 시작하지 못했습니다 ({cause})",
                program.display()
            ),
        }
    }
}

pub fn file_of_vault_key() -> io::Result<PathBuf> {
    Ok(fs::canonicalize(env::current_exe()?)?.with_file_name(NAME_OF_THE_PROGRAM))
}

#[cfg(not(unix))]
pub fn run(_command: &crate::command_line::CommandOfTheKeys) -> Result<(), Failure> {
    Err(Failure::OfMacosAndLinuxAlone)
}
