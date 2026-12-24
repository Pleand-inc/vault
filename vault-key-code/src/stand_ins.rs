use crate::machine::{Failure, Machine, Secret};
use crate::terminal::TerminalPlace;
use std::env;
use std::fmt::Display;
use std::path::PathBuf;
use std::str::FromStr;
use std::time::{Duration, UNIX_EPOCH};

fn name_of(part: &str) -> String {
    format!("VAULT_KEY_CODE_{part}")
}

fn not_read(part: &str, cause: impl Display) -> Failure {
    Failure::StandInNotRead(format!("{}: {cause}", name_of(part)))
}

fn text_given(part: &str) -> Result<Option<String>, Failure> {
    env::var_os(name_of(part))
        .map(|text| {
            text.into_string()
                .map_err(|text| not_read(part, text.display()))
        })
        .transpose()
}

fn value_given<Value: FromStr<Err: Display>>(part: &str) -> Result<Option<Value>, Failure> {
    text_given(part)?
        .map(|text| text.parse().map_err(|cause| not_read(part, cause)))
        .transpose()
}

fn path_or(part: &str, real: PathBuf) -> PathBuf {
    env::var_os(name_of(part)).map_or(real, PathBuf::from)
}

fn terminal_or(real: TerminalPlace) -> TerminalPlace {
    match (
        env::var_os(name_of("TERMINAL_INPUT")),
        env::var_os(name_of("TERMINAL_OUTPUT")),
    ) {
        (Some(input), Some(output)) => TerminalPlace {
            input: PathBuf::from(input),
            output: PathBuf::from(output),
            hides_what_is_typed: false,
        },
        (Some(_) | None, None) | (None, Some(_)) => real,
    }
}

fn secret_given() -> Result<Option<Secret>, Failure> {
    text_given("SECRET")?
        .map(|text| Secret::try_from(text.as_bytes()).map_err(|cause| not_read("SECRET", cause)))
        .transpose()
}

pub fn over(machine: Machine) -> Result<Machine, Failure> {
    let new_secret: Box<dyn Fn() -> _> = match secret_given()? {
        Some(secret) => Box::new(move || Ok(secret)),
        None => machine.new_secret,
    };
    let clock: Box<dyn Fn() -> _> = match value_given::<u64>("SECONDS")? {
        Some(seconds) => Box::new(move || UNIX_EPOCH + Duration::from_secs(seconds)),
        None => machine.clock,
    };
    Ok(Machine {
        user: value_given("USER")?.unwrap_or(machine.user),
        trusted_owner: value_given("TRUSTED_OWNER")?.unwrap_or(machine.trusted_owner),
        program: path_or("PROGRAM", machine.program),
        folder_of_the_rule: path_or("RULE_FOLDER", machine.folder_of_the_rule),
        sudo: path_or("SUDO", machine.sudo),
        visudo: path_or("VISUDO", machine.visudo),
        terminal: terminal_or(machine.terminal),
        clock,
        new_secret,
        user_of_sudo: machine.user_of_sudo,
    })
}
