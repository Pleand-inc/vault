pub mod account;
mod act;
mod check;
mod code;
pub mod enrollment;
pub mod machine;
pub mod places;
pub mod program;
mod qr;
pub mod replaceable;
pub mod rule;
#[cfg(feature = "stand-ins")]
mod stand_ins;
mod starter;
mod terminal;

use super::Failure;
use crate::own_file::PART;
use act::{act_from, USAGE};
use machine::{machine_to_use, Machine};
use std::ffi::OsString;
use std::fmt::Display;
use std::io::{self, Write};

pub const WORD_OF_THE_CODES: &str = "code";
const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;
const STATUS_OF_AN_INTERRUPTED_ENROLLMENT: u8 = 130;

fn failed(message: &impl Display) -> Failure {
    Failure::OfAnAct {
        message: message.to_string(),
        status: STATUS_OF_A_FAILURE,
    }
}

impl From<program::Failure> for Failure {
    fn from(failure: program::Failure) -> Self {
        match failure {
            program::Failure::Terminal(terminal::Failure::Interrupted) => Self::Ended {
                status: STATUS_OF_AN_INTERRUPTED_ENROLLMENT,
            },
            program::Failure::NoTerminal(_) => Self::OfAnAct {
                message: failure.to_string(),
                status: STATUS_OF_A_MISUSE,
            },
            program::Failure::UserNotKnown(_)
            | program::Failure::OfAnotherUser(_)
            | program::Failure::NoUserOfSudo
            | program::Failure::UserOfSudoNotANumber(_)
            | program::Failure::ItsOwnFileNotResolved(_)
            | program::Failure::Replaceable(_)
            | program::Failure::Rules(_)
            | program::Failure::RulesNotDeleted(_)
            | program::Failure::Terminal(_)
            | program::Failure::VaultNotRead(_)
            | program::Failure::Vault(_)
            | program::Failure::NoSecret(_)
            | program::Failure::QrNotMade(_)
            | program::Failure::Code(_)
            | program::Failure::WrongFirstCode
            | program::Failure::AccountNotMade(_)
            | program::Failure::AccountNotDeleted(_)
            | program::Failure::Enrollment(_)
            | program::Failure::NoEnrollment
            | program::Failure::EnrollmentOfAnotherUser(_)
            | program::Failure::EnrollmentWithoutItsRules
            | program::Failure::Used(_)
            | program::Failure::Wrong(_)
            | program::Failure::Ended
            | program::Failure::Starter(_) => failed(&failure),
        }
    }
}

pub fn machine_of_the_codes() -> Result<Machine, Failure> {
    machine_to_use().map_err(|cause| failed(&format!("{cause}.")))
}

fn done(words: &[OsString]) -> Result<(), Failure> {
    let act = act_from(words).map_err(|misuse| Failure::OfAnAct {
        message: format!("{misuse}.\n\n{USAGE}"),
        status: STATUS_OF_A_MISUSE,
    })?;
    match program::run(&act, &machine_of_the_codes()?)? {
        Some(told) => writeln!(io::stdout(), "{told}").map_err(Failure::NotPrinted),
        None => Ok(()),
    }
}

pub fn run_a_part(arguments: &[OsString]) -> Option<Result<(), Failure>> {
    let [part, codes, words @ ..] = arguments else {
        return None;
    };
    (part == PART && codes == WORD_OF_THE_CODES).then(|| done(words))
}
