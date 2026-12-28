use super::{is_installed, Failure, NAME_OF_THE_HELPER};
use crate::command_line::CommandOfTheKeys;
use crate::own_file::{OwnFile, PART};
use signal_hook::low_level::emulate_default_handler;
use std::ffi::OsString;
use std::iter;
use vault_key::acts::{self, Program, STATUS_OF_A_FAILURE};
use vault_key::command::{act_of_a_part, act_on_keys, Act, Misuse};
use vault_key::enclave::HelperProgram;

const VAULT_IS_THE_HELPER: bool = cfg!(all(target_os = "macos", not(feature = "stand-ins")));

fn part(word: &str) -> Vec<String> {
    vec![PART.to_owned(), word.to_owned()]
}

fn helper_of(own_file: &OwnFile) -> Result<HelperProgram, Failure> {
    if VAULT_IS_THE_HELPER {
        Ok(HelperProgram {
            program: own_file.path.clone(),
            words: part("presence"),
        })
    } else {
        Ok(HelperProgram {
            program: own_file
                .beside(NAME_OF_THE_HELPER)
                .map_err(Failure::OwnFile)?,
            words: Vec::new(),
        })
    }
}

fn ended_by(signal: i32) -> Failure {
    match emulate_default_handler(signal) {
        Ok(()) | Err(_) => Failure::Ended {
            status: STATUS_OF_A_FAILURE,
        },
    }
}

fn failure_of(failure: &acts::Failure) -> Failure {
    if let acts::Failure::EndedByASignal(signal) = failure {
        ended_by(*signal)
    } else {
        Failure::OfAnAct {
            message: failure.to_string(),
            status: failure.status(),
        }
    }
}

fn done(act: Result<Act, Misuse>, own_file: &OwnFile) -> Result<(), Failure> {
    let act = act.map_err(|misuse| failure_of(&acts::Failure::Misuse(misuse)))?;
    let program = Program {
        file: own_file.path.clone(),
        words_of_the_agent: part("agent"),
        helper: helper_of(own_file)?,
    };
    match acts::status_of_the_act(act, &program) {
        Ok(0) => Ok(()),
        Ok(status) => Err(Failure::Ended { status }),
        Err(failure) => Err(failure_of(&failure)),
    }
}

pub fn run(command: &CommandOfTheKeys) -> Result<(), Failure> {
    let own_file = OwnFile::of_this_process().map_err(Failure::OwnFile)?;
    if !is_installed(&own_file).map_err(Failure::OwnFile)? {
        return Err(Failure::NotInstalled);
    }
    let words: Vec<OsString> = iter::once(command.act.word().into())
        .chain(command.words.iter().cloned())
        .collect();
    done(act_on_keys(&words), &own_file)
}

pub fn run_a_part(arguments: &[OsString]) -> Option<Result<(), Failure>> {
    let (first, rest) = arguments.split_first()?;
    let act = act_of_a_part(rest).filter(|_| first == PART)?;
    Some(
        OwnFile::of_this_process()
            .map_err(Failure::OwnFile)
            .and_then(|own_file| done(act, &own_file)),
    )
}
