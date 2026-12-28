use signal_hook::low_level::emulate_default_handler;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::process::ExitCode;
use vault_key::acts::{self, Program, STATUS_OF_A_FAILURE};
use vault_key::command::act_from;
use vault_key::enclave::HelperProgram;

const NAME_OF_VAULT: &str = "vault";
const NAME_OF_THE_HELPER: &str = "vault-key-presence";
const WORD_OF_THE_AGENT: &str = "agent";

enum Failure {
    ItsOwnPathNotRead(io::Error),
    Act(acts::Failure),
}

fn this_program() -> io::Result<Program> {
    let file = env::current_exe().and_then(fs::canonicalize)?;
    Ok(Program {
        helper: HelperProgram {
            program: file.with_file_name(NAME_OF_THE_HELPER),
            words: Vec::new(),
        },
        words_of_the_agent: vec![WORD_OF_THE_AGENT.to_owned()],
        file,
    })
}

fn naming_the_vault_beside_this_program(failure: acts::Failure) -> acts::Failure {
    if let acts::Failure::EnrollmentAsked(cause, file) = failure {
        acts::Failure::EnrollmentAsked(cause, file.with_file_name(NAME_OF_VAULT))
    } else {
        failure
    }
}

fn status_of_the_act(arguments: &[OsString]) -> Result<u8, Failure> {
    let act = act_from(arguments)
        .map_err(acts::Failure::Misuse)
        .map_err(Failure::Act)?;
    let program = this_program().map_err(Failure::ItsOwnPathNotRead)?;
    acts::status_of_the_act(act, &program)
        .map_err(naming_the_vault_beside_this_program)
        .map_err(Failure::Act)
}

fn main() -> ExitCode {
    let arguments: Vec<OsString> = env::args_os().skip(1).collect();
    match status_of_the_act(&arguments) {
        Ok(status) => ExitCode::from(status),
        Err(Failure::Act(acts::Failure::EndedByASignal(signal))) => {
            match emulate_default_handler(signal) {
                Ok(()) | Err(_) => ExitCode::from(STATUS_OF_A_FAILURE),
            }
        }
        Err(Failure::Act(failure)) => {
            eprintln!("{failure}");
            ExitCode::from(failure.status())
        }
        Err(Failure::ItsOwnPathNotRead(cause)) => {
            eprintln!("vault-key 의 위치를 읽지 못했습니다: {cause}.");
            ExitCode::from(STATUS_OF_A_FAILURE)
        }
    }
}
