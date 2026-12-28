use std::process::ExitCode;
use std::{env, fs};
use vault::ProgramsOfTheCodes;
use vault_update::build::Build;

const VARIABLE_OF_THE_BUILD: &str = "VAULT_BUILD_OF_A_TEST";

fn build_of_the_test() -> Option<Build> {
    let text = fs::read(env::var_os(VARIABLE_OF_THE_BUILD)?).ok()?;
    serde_json::from_slice(&text).ok()
}

fn main() -> ExitCode {
    let Some(build) = build_of_the_test() else {
        eprintln!("{VARIABLE_OF_THE_BUILD} names no build of a test");
        return ExitCode::FAILURE;
    };
    match vault::run(build, &ProgramsOfTheCodes::of_a_mac()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            if let Some(message) = failure.message() {
                eprintln!("{message}");
            }
            ExitCode::from(failure.status())
        }
    }
}
