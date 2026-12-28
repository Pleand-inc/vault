mod account;
mod act;
mod check;
mod code;
mod enrollment;
mod machine;
mod places;
mod program;
mod qr;
mod replaceable;
mod rule;
#[cfg(feature = "stand-ins")]
mod stand_ins;
mod starter;
mod terminal;

use super::Failure;
use crate::own_file::PART;
use act::{act_from, USAGE};
use machine::machine_to_use;
use std::ffi::OsString;
use std::fmt::Display;
use std::io::{self, Write};

const WORD_OF_THE_CODES: &str = "code";
const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;
const STATUS_OF_AN_INTERRUPTED_ENROLLMENT: u8 = 130;

fn failed(message: &impl Display) -> Failure {
    Failure::OfAnAct {
        message: message.to_string(),
        status: STATUS_OF_A_FAILURE,
    }
}

fn failure_of(failure: &program::Failure) -> Failure {
    match failure {
        program::Failure::Terminal(terminal::Failure::Interrupted) => Failure::Ended {
            status: STATUS_OF_AN_INTERRUPTED_ENROLLMENT,
        },
        program::Failure::NoTerminal(_) => Failure::OfAnAct {
            message: failure.to_string(),
            status: STATUS_OF_A_MISUSE,
        },
        program::Failure::OfAnotherUser(_)
        | program::Failure::NoUserOfSudo
        | program::Failure::UserOfSudoNotANumber(_)
        | program::Failure::ItsOwnFileNotResolved(_)
        | program::Failure::Replaceable(_)
        | program::Failure::Rules(_)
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
        | program::Failure::Used(_)
        | program::Failure::Wrong(_)
        | program::Failure::Ended
        | program::Failure::Starter(_) => failed(failure),
    }
}

fn done(words: &[OsString]) -> Result<(), Failure> {
    let act = act_from(words).map_err(|misuse| Failure::OfAnAct {
        message: format!("{misuse}.\n\n{USAGE}"),
        status: STATUS_OF_A_MISUSE,
    })?;
    let machine = machine_to_use().map_err(|cause| failed(&format!("{cause}.")))?;
    let told = program::run(&act, &machine).map_err(|failure| failure_of(&failure))?;
    writeln!(io::stdout(), "{told}").map_err(Failure::NotPrinted)
}

pub fn run_a_part(arguments: &[OsString]) -> Option<Result<(), Failure>> {
    let [part, codes, words @ ..] = arguments else {
        return None;
    };
    (part == PART && codes == WORD_OF_THE_CODES).then(|| done(words))
}
