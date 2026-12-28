use crate::act::Part;
use crate::machine;
use std::env;
use std::fmt;
use std::fs;
use vault_key::acts::{self, places_of_this_user, status_of_the_act, Program};
use vault_key::command::Act;
use vault_key::enclave::HelperProgram;

const NAME_OF_THE_HELPER: &str = "vault-key-presence";

#[derive(Debug)]
pub enum Failure {
    ItsOwnPath(machine::Failure),
    Act(acts::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ItsOwnPath(cause) => write!(formatter, "{cause}."),
            Self::Act(cause) => write!(formatter, "{cause}"),
        }
    }
}

impl Failure {
    #[must_use]
    pub fn status(&self) -> u8 {
        match self {
            Self::ItsOwnPath(_) => acts::STATUS_OF_A_FAILURE,
            Self::Act(cause) => cause.status(),
        }
    }
}

fn this_program() -> Result<Program, machine::Failure> {
    let file = env::current_exe()
        .and_then(fs::canonicalize)
        .map_err(machine::Failure::ItsOwnPathNotRead)?;
    Ok(Program {
        helper: HelperProgram {
            program: file.with_file_name(NAME_OF_THE_HELPER),
            words: Vec::new(),
        },
        words_of_the_agent: Vec::new(),
        file,
    })
}

pub fn status_of_the_part(part: Part) -> Result<u8, Failure> {
    let act = match part {
        Part::Lock => Act::Lock,
        Part::Hold => Act::Hold {
            vault_file: places_of_this_user().map_err(Failure::Act)?.vault_file,
        },
    };
    let program = this_program().map_err(Failure::ItsOwnPath)?;
    status_of_the_act(act, &program).map_err(Failure::Act)
}
