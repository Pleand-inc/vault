use std::process::ExitCode;
use vault_update::build::{Build, ValuesOfABuild};

fn main() -> ExitCode {
    let build = Build::with(&ValuesOfABuild {
        version: option_env!("VAULT_BUILD_VERSION"),
        default_source: option_env!("VAULT_UPDATE_SOURCE"),
        access_token: option_env!("VAULT_UPDATE_ACCESS_TOKEN"),
    });
    match vault::run(build) {
        Ok(()) => ExitCode::SUCCESS,
        Err(failure) => {
            if !failure.is_told_already() {
                eprintln!("vault: {failure}");
            }
            ExitCode::from(failure.status())
        }
    }
}
