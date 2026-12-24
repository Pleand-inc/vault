use std::env;
use std::ffi::OsString;
use std::fmt;
use std::process::ExitCode;
use vault_key_code::machine::{self, machine_to_use};
use vault_key_code::program::{self, is_a_misuse, run};

const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;

enum Failure {
    Machine(machine::Failure),
    Program(program::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Machine(cause) => write!(formatter, "{cause}."),
            Self::Program(cause) => write!(formatter, "{cause}"),
        }
    }
}

fn status_of(failure: &Failure) -> u8 {
    match failure {
        Failure::Program(cause) if is_a_misuse(cause) => STATUS_OF_A_MISUSE,
        Failure::Machine(_) | Failure::Program(_) => STATUS_OF_A_FAILURE,
    }
}

fn said(arguments: &[OsString]) -> Result<String, Failure> {
    let machine = machine_to_use().map_err(Failure::Machine)?;
    run(arguments, &machine).map_err(Failure::Program)
}

fn main() -> ExitCode {
    let arguments: Vec<OsString> = env::args_os().skip(1).collect();
    match said(&arguments) {
        Ok(message) => {
            println!("{message}");
            ExitCode::SUCCESS
        }
        Err(failure) => {
            eprintln!("{failure}");
            ExitCode::from(status_of(&failure))
        }
    }
}
