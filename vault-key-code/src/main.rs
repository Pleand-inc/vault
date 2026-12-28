use std::env;
use std::ffi::OsString;
use std::fmt;
use std::process::ExitCode;
use vault_key_code::act::{self, act_from, Act, ActOfRoot, USAGE};
use vault_key_code::machine::{self, machine_to_use};
use vault_key_code::part::{self, status_of_the_part};
use vault_key_code::program::{self, is_a_misuse, run};

const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;

enum Failure {
    Misuse(act::Failure),
    Machine(machine::Failure),
    Program(program::Failure),
    Part(part::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Misuse(cause) => write!(formatter, "{cause}.\n\n{USAGE}"),
            Self::Machine(cause) => write!(formatter, "{cause}."),
            Self::Program(cause) => write!(formatter, "{cause}"),
            Self::Part(cause) => write!(formatter, "{cause}"),
        }
    }
}

fn status_of(failure: &Failure) -> u8 {
    match failure {
        Failure::Misuse(_) => STATUS_OF_A_MISUSE,
        Failure::Program(cause) if is_a_misuse(cause) => STATUS_OF_A_MISUSE,
        Failure::Machine(_) | Failure::Program(_) => STATUS_OF_A_FAILURE,
        Failure::Part(cause) => cause.status(),
    }
}

fn status_after(act: &ActOfRoot) -> Result<u8, Failure> {
    let machine = machine_to_use().map_err(Failure::Machine)?;
    println!("{}", run(act, &machine).map_err(Failure::Program)?);
    Ok(0)
}

fn status_after_the_act_in(arguments: &[OsString]) -> Result<u8, Failure> {
    match act_from(arguments).map_err(Failure::Misuse)? {
        Act::OfRoot(act) => status_after(&act),
        Act::OfTheUser(part) => status_of_the_part(part).map_err(Failure::Part),
    }
}

fn main() -> ExitCode {
    let arguments: Vec<OsString> = env::args_os().skip(1).collect();
    match status_after_the_act_in(&arguments) {
        Ok(status) => ExitCode::from(status),
        Err(failure) => {
            eprintln!("{failure}");
            ExitCode::from(status_of(&failure))
        }
    }
}
