use super::machine::{Failure, GiveTo, Machine, Secret};
use super::replaceable::{OwnerOf, Trust};
use super::terminal::TerminalPlace;
use std::env;
use std::fmt::Display;
use std::fs::{File, OpenOptions};
use std::io::{self, Write};
use std::num::ParseIntError;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::time::{Duration, UNIX_EPOCH};

const EXTENSION_OF_THE_FILE_OF_WHAT_WAS_GIVEN: &str = "given";
const OWNER_OF_PLACES: &str = "OWNER_OF_PLACES";

fn name_of(part: &str) -> String {
    format!("VAULT_OTP_{part}")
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

fn number_given<Number: FromStr<Err: Display>>(part: &str) -> Result<Option<Number>, Failure> {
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

fn owner_of_places_or(real: Box<OwnerOf>) -> Result<Box<OwnerOf>, Failure> {
    let Some(text) = text_given(OWNER_OF_PLACES)? else {
        return Ok(real);
    };
    let (owner, places) = text
        .split_once(' ')
        .ok_or_else(|| not_read(OWNER_OF_PLACES, "no space after the number"))?;
    let owner = owner
        .parse()
        .map_err(|cause: ParseIntError| not_read(OWNER_OF_PLACES, cause))?;
    let places: Vec<PathBuf> = env::split_paths(places).collect();
    Ok(Box::new(move |path, metadata| {
        if places.iter().any(|place| place == path) {
            owner
        } else {
            real(path, metadata)
        }
    }))
}

fn write_down_what_is_given(beside: &Path, file: &File, number: u32) -> io::Result<()> {
    let inode = file.metadata()?.ino();
    OpenOptions::new()
        .append(true)
        .create(true)
        .open(beside.with_extension(EXTENSION_OF_THE_FILE_OF_WHAT_WAS_GIVEN))?
        .write_all(format!("{inode} {number}\n").as_bytes())
}

pub fn over(machine: Machine) -> Result<Machine, Failure> {
    let name_of_the_user: Box<dyn Fn() -> _> = match text_given("USER")? {
        Some(name) => Box::new(move || Ok(name.clone())),
        None => machine.name_of_the_user,
    };
    let new_secret: Box<dyn Fn() -> _> = match secret_given()? {
        Some(secret) => Box::new(move || Ok(secret)),
        None => machine.new_secret,
    };
    let clock: Box<dyn Fn() -> _> = match number_given::<u64>("SECONDS")? {
        Some(seconds) => Box::new(move || UNIX_EPOCH + Duration::from_secs(seconds)),
        None => machine.clock,
    };
    let give_to: Box<GiveTo> = match env::var_os(name_of("DSCL")) {
        Some(dscl) => {
            Box::new(move |file, number| write_down_what_is_given(Path::new(&dscl), file, number))
        }
        None => machine.give_to,
    };
    Ok(Machine {
        name_of_the_user,
        trust: Trust {
            owner_beside_root: number_given("TRUSTED_OWNER")?
                .unwrap_or(machine.trust.owner_beside_root),
            owner_of: owner_of_places_or(machine.trust.owner_of)?,
        },
        installed_vault: path_or("INSTALLED_VAULT", machine.installed_vault),
        folder_of_the_link: path_or("FOLDER_OF_THE_LINK", machine.folder_of_the_link),
        code_folder: path_or("CODE_FOLDER", machine.code_folder),
        folder_of_the_rules: path_or("RULE_FOLDER", machine.folder_of_the_rules),
        sudo: path_or("SUDO", machine.sudo),
        visudo: path_or("VISUDO", machine.visudo),
        dscl: path_or("DSCL", machine.dscl),
        terminal: terminal_or(machine.terminal),
        clock,
        new_secret,
        give_to,
        ..machine
    })
}
