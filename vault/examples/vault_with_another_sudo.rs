use std::env;
use std::process::ExitCode;
use vault::ProgramsOfTheCodes;
use vault_update::build::{Build, ValuesOfABuild};

const VARIABLE_OF_SUDO: &str = "SUDO_OF_A_TEST";
const VARIABLE_OF_VAULT_KEY_CODE: &str = "VAULT_KEY_CODE_OF_A_TEST";

fn main() -> ExitCode {
    let (Some(sudo), Some(vault_key_code)) = (
        env::var_os(VARIABLE_OF_SUDO),
        env::var_os(VARIABLE_OF_VAULT_KEY_CODE),
    ) else {
        eprintln!("{VARIABLE_OF_SUDO} and {VARIABLE_OF_VAULT_KEY_CODE} name no programs of a test");
        return ExitCode::FAILURE;
    };
    let build = Build::with(&ValuesOfABuild {
        version: None,
        default_source: None,
    });
    let programs = ProgramsOfTheCodes {
        sudo: sudo.into(),
        vault_key_code: vault_key_code.into(),
    };
    match vault::run(build, &programs) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            if let Some(message) = failure.message() {
                eprintln!("{message}");
            }
            ExitCode::from(failure.status())
        }
    }
}
