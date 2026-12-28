use super::{is_installed, Failure, NAME_OF_THE_HELPER};
use crate::command_line::CommandOfTheKeys;
use crate::own_file::{NoPlace, OwnFile, PART};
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

fn helper_of(own_file: &OwnFile) -> Result<HelperProgram, NoPlace> {
    if VAULT_IS_THE_HELPER {
        Ok(HelperProgram {
            program: own_file.path()?.to_owned(),
            words: part("presence"),
        })
    } else {
        Ok(HelperProgram {
            program: own_file.beside(NAME_OF_THE_HELPER)?,
            words: Vec::new(),
        })
    }
}

fn program_at(own_file: &OwnFile) -> Result<Program, NoPlace> {
    Ok(Program {
        file: own_file.path()?.to_owned(),
        words_of_the_agent: part("agent"),
        helper: helper_of(own_file)?,
    })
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
    let status = acts::status_when_a_needed_program_is_found(act, || program_at(own_file))
        .map_err(Failure::OwnFile)?;
    match status {
        Ok(0) => Ok(()),
        Ok(status) => Err(Failure::Ended { status }),
        Err(failure) => Err(failure_of(&failure)),
    }
}

pub fn run(command: &CommandOfTheKeys) -> Result<(), Failure> {
    let own_file = OwnFile::of_this_process();
    if is_installed(&own_file) == Ok(false) {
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
    Some(done(act, &OwnFile::of_this_process()))
}

#[cfg(test)]
mod tests {
    use super::done;
    use crate::own_file::OwnFile;
    use std::io;
    use vault_key::command::act_of_a_part;

    #[test]
    fn a_part_that_starts_another_one_is_refused_when_vault_does_not_find_its_own_file() {
        let own_file = OwnFile::at(Err(io::ErrorKind::NotFound.into()));

        let act = act_of_a_part(&["login".into(), "ask".into()]).unwrap();
        let refused = done(act, &own_file).unwrap_err();

        assert_eq!(
            refused.to_string(),
            "vault 파일의 위치를 찾지 못했습니다 (entity not found)"
        );
    }
}
