use std::process::ExitCode;
use vault_update::build::{Build, ValuesOfABuild};

fn main() -> ExitCode {
    let build = Build::with(&ValuesOfABuild {
        version: option_env!("VAULT_BUILD_VERSION"),
        default_source: option_env!("VAULT_UPDATE_SOURCE"),
    });
    match vault::run(build) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            if let Some(message) = failure.message() {
                eprintln!("{message}");
            }
            ExitCode::from(failure.status())
        }
    }
}
