#[cfg(target_os = "macos")]
mod files;
#[cfg(target_os = "macos")]
mod part_code;
#[cfg(target_os = "macos")]
mod part_install;
#[cfg(target_os = "macos")]
mod rule_of_the_update;
#[cfg(target_os = "macos")]
mod sudoers;
#[cfg(target_os = "macos")]
mod through_sudo;

#[cfg(target_os = "macos")]
pub use through_sudo::run;

use crate::console;
use crate::signals;
use crate::surroundings;
use std::fmt;
use std::io;

#[derive(Debug)]
pub enum Failure {
    OfMacosAlone,
    NoTerminal(console::Failure),
    NoFileOfTheVault(surroundings::Failure),
    SignalsNotHeard(signals::NotHeard),
    NotRun(io::Error),
    NotEnrolled { status: u8 },
    OfAnAct { message: String, status: u8 },
    NotPrinted(io::Error),
    Ended { status: u8 },
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OfMacosAlone => {
                formatter.write_str("인증 앱의 코드로 키를 여는 것은 macOS 에서만 됩니다")
            }
            Self::NoTerminal(cause) => cause.fmt(formatter),
            Self::NoFileOfTheVault(cause) => cause.fmt(formatter),
            Self::SignalsNotHeard(cause) => cause.fmt(formatter),
            Self::NotRun(cause) => write!(formatter, "sudo 를 실행하지 못했습니다 ({cause})"),
            Self::NotEnrolled { .. } => formatter.write_str(
                "이 사용자는 인증 앱의 코드로 키를 열도록 등록되어 있지 않습니다. vault otp enroll 로 등록하세요",
            ),
            Self::OfAnAct { message, .. } => formatter.write_str(message),
            Self::NotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})")
            }
            Self::Ended { status } => write!(formatter, "sudo 가 {status} 로 끝났습니다"),
        }
    }
}

#[cfg(target_os = "macos")]
pub fn run_a_part(arguments: &[std::ffi::OsString]) -> Option<Result<(), Failure>> {
    part_code::run_a_part(arguments).or_else(|| part_install::run_a_part(arguments))
}

#[cfg(not(target_os = "macos"))]
pub fn run_a_part(_arguments: &[std::ffi::OsString]) -> Option<Result<(), Failure>> {
    None
}

#[cfg(not(target_os = "macos"))]
pub fn run(
    _command: &crate::command_line::CommandOfTheCodes,
    _surroundings: &surroundings::Surroundings,
) -> Result<(), Failure> {
    Err(Failure::OfMacosAlone)
}
