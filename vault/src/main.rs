use std::process::ExitCode;
use vault::ProgramsOfTheCodes;
use vault_update::build::{Build, ValuesOfABuild};

fn main() -> ExitCode {
    let build = Build::with(&ValuesOfABuild {
        version: option_env!("VAULT_BUILD_VERSION"),
        default_source: option_env!("VAULT_UPDATE_SOURCE"),
    });
    match vault::run(build, &ProgramsOfTheCodes::of_a_mac()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            if !failure.is_told_already() {
                eprintln!("vault: {failure}");
            }
            ExitCode::from(failure.status())
        }
    }
}
