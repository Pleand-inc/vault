use super::part_code::account::NAME_OF_THE_ACCOUNT;
use super::part_code::machine::Machine;
use super::part_code::program::{check_the_paths_of_the_rules, check_who_can_replace, own_file_of};
use super::part_code::{machine_of_the_codes, WORD_OF_THE_CODES};
use super::Failure;
use crate::command_line::CommandOfTheCodes;
use crate::console;
use crate::own_file::PART;
use crate::signals;
use crate::surroundings::Surroundings;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::os::unix::process::ExitStatusExt;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitStatus, Stdio};

const REFUSAL_WITHOUT_A_RULE: &[u8] = b"sudo: a password is required\n";
const START_OF_THE_REFUSAL_WITHOUT_THE_ACCOUNT: &[u8] = b"sudo: unknown user";
const END_OF_A_LINE: u8 = b'\n';
const STATUS_BEFORE_THE_NUMBER_OF_A_SIGNAL: i32 = 128;

struct End {
    status: ExitStatus,
    is_without_an_enrollment: bool,
}

fn asks_for_a_password(command: &CommandOfTheCodes) -> bool {
    match command {
        CommandOfTheCodes::Enroll | CommandOfTheCodes::Forget => true,
        CommandOfTheCodes::Open { .. } => false,
    }
}

fn vault_file_to_enroll(
    vault: &Path,
    machine: &Machine,
    surroundings: &Surroundings,
) -> Result<PathBuf, Failure> {
    check_who_can_replace(vault, machine)?;
    let location = surroundings.location().map_err(Failure::NoFileOfTheVault)?;
    check_the_paths_of_the_rules(vault, &location.file)?;
    Ok(location.file)
}

fn sudo_for(
    command: &CommandOfTheCodes,
    machine: &Machine,
    surroundings: &Surroundings,
) -> Result<Command, Failure> {
    let vault = own_file_of(machine)?;
    let mut sudo = Command::new(&machine.sudo);
    match command {
        CommandOfTheCodes::Enroll => {
            let vault_file = vault_file_to_enroll(&vault, machine, surroundings)?;
            sudo.arg(vault)
                .args([PART, WORD_OF_THE_CODES, "enroll"])
                .arg(vault_file);
        }
        CommandOfTheCodes::Open { code } => {
            sudo.args(["-n", "-u", NAME_OF_THE_ACCOUNT])
                .arg(vault)
                .args([PART, WORD_OF_THE_CODES, "open", code])
                .env("LC_ALL", "C")
                .stderr(Stdio::piped());
        }
        CommandOfTheCodes::Forget => {
            sudo.arg(vault).args([PART, WORD_OF_THE_CODES, "forget"]);
        }
    }
    Ok(sudo)
}

fn is_a_refusal_without_an_enrollment(line: &[u8]) -> bool {
    line == REFUSAL_WITHOUT_A_RULE || line.starts_with(START_OF_THE_REFUSAL_WITHOUT_THE_ACCOUNT)
}

fn write_on_and_find_the_refusal(errors: impl Read) -> io::Result<bool> {
    let mut errors = BufReader::new(errors);
    let mut line = Vec::new();
    let mut is_written = true;
    let mut is_of_sudo_alone = true;
    let mut is_found = false;
    while errors.read_until(END_OF_A_LINE, &mut line)? > 0 {
        is_written = is_written && io::stderr().write_all(&line).is_ok();
        is_of_sudo_alone = is_of_sudo_alone && line.is_ascii();
        is_found = is_found || (is_of_sudo_alone && is_a_refusal_without_an_enrollment(&line));
        line.clear();
    }
    Ok(is_found)
}

fn end_of(sudo: &mut Command) -> io::Result<End> {
    let mut started = sudo.spawn()?;
    let is_without_an_enrollment = started
        .stderr
        .take()
        .map(write_on_and_find_the_refusal)
        .transpose()?
        .unwrap_or_default();
    Ok(End {
        status: started.wait()?,
        is_without_an_enrollment,
    })
}

fn number_of(status: ExitStatus) -> u8 {
    let number_after_a_signal = || Some(STATUS_BEFORE_THE_NUMBER_OF_A_SIGNAL + status.signal()?);
    status
        .code()
        .or_else(number_after_a_signal)
        .and_then(|number| u8::try_from(number).ok())
        .unwrap_or(crate::STATUS_OF_A_FAILURE)
}

pub fn run(command: &CommandOfTheCodes, surroundings: &Surroundings) -> Result<(), Failure> {
    let machine = machine_of_the_codes()?;
    if asks_for_a_password(command) && !machine.terminal.is_there() {
        return Err(Failure::NoTerminal(console::Failure::NoTerminal));
    }
    let mut sudo = sudo_for(command, &machine, surroundings)?;
    let heard = signals::hear_the_keys_of_the_terminal().map_err(Failure::SignalsNotHeard)?;
    let end = end_of(&mut sudo).map_err(Failure::NotRun)?;
    drop(heard);
    let status = number_of(end.status);
    if end.is_without_an_enrollment {
        Err(Failure::NotEnrolled { status })
    } else if end.status.success() {
        Ok(())
    } else {
        Err(Failure::Ended { status })
    }
}
