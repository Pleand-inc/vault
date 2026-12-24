mod acts;
mod command_line;

use acts::{do_the_act, Said};
use command_line::act_of;
use std::env;
use std::fmt;
use std::io::{self, Write};
use std::process::ExitCode;
use zeroize::Zeroizing;

const VARIABLE_OF_THE_PRIVATE_KEY: &str = "VAULT_UPDATE_SIGNING_KEY";
const STATUS_OF_A_MISUSE: u8 = 64;

enum Failure {
    CommandLine(command_line::Failure),
    Act(acts::Failure),
    NotPrinted(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::CommandLine(cause) => cause.fmt(formatter),
            Self::Act(cause) => cause.fmt(formatter),
            Self::NotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})")
            }
        }
    }
}

fn private_key_of_the_environment() -> Option<Zeroizing<String>> {
    env::var_os(VARIABLE_OF_THE_PRIVATE_KEY)
        .map(|text| Zeroizing::new(text.to_string_lossy().into_owned()))
}

fn run() -> Result<Said, Failure> {
    let act = act_of(env::args_os().skip(1)).map_err(Failure::CommandLine)?;
    let said = do_the_act(act, private_key_of_the_environment()).map_err(Failure::Act)?;
    io::stdout()
        .write_all(said.output.as_bytes())
        .map_err(Failure::NotPrinted)?;
    Ok(said)
}

fn main() -> ExitCode {
    match run() {
        Ok(said) => {
            eprint!("{}", said.note);
            ExitCode::SUCCESS
        }
        Err(Failure::CommandLine(usage @ command_line::Failure::NoCommand)) => {
            eprint!("{usage}");
            ExitCode::from(STATUS_OF_A_MISUSE)
        }
        Err(failure) => {
            eprintln!("release: {failure}");
            ExitCode::FAILURE
        }
    }
}
