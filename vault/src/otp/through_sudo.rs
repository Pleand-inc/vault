use super::{Failure, ProgramsOfTheCodes};
use crate::command_line::CommandOfTheCodes;
use crate::console::Console;
use crate::signals;
use crate::surroundings::Surroundings;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::os::unix::process::ExitStatusExt;
use std::process::{Command, ExitStatus, Stdio};

const REFUSAL_WITHOUT_A_RULE: &[u8] = b"sudo: a password is required\n";
const END_OF_A_LINE: u8 = b'\n';
const STATUS_BEFORE_THE_NUMBER_OF_A_SIGNAL: i32 = 128;

struct End {
    status: ExitStatus,
    is_without_a_rule: bool,
}

fn asks_for_a_password(command: &CommandOfTheCodes) -> bool {
    match command {
        CommandOfTheCodes::Enroll | CommandOfTheCodes::Forget => true,
        CommandOfTheCodes::Open { .. } => false,
    }
}

fn sudo_for(
    command: &CommandOfTheCodes,
    programs: &ProgramsOfTheCodes,
    surroundings: &Surroundings,
) -> Result<Command, Failure> {
    let mut sudo = Command::new(&programs.sudo);
    match command {
        CommandOfTheCodes::Enroll => {
            let location = surroundings.location().map_err(Failure::NoFileOfTheVault)?;
            sudo.arg(&programs.vault_key_code)
                .arg("enroll")
                .arg(location.file);
        }
        CommandOfTheCodes::Open { code } => {
            sudo.arg("-n")
                .arg(&programs.vault_key_code)
                .args(["open", code])
                .env("LC_ALL", "C")
                .stderr(Stdio::piped());
        }
        CommandOfTheCodes::Forget => {
            sudo.arg(&programs.vault_key_code).arg("forget");
        }
    }
    Ok(sudo)
}

fn write_on_and_find_the_refusal(errors: impl Read) -> io::Result<bool> {
    let mut errors = BufReader::new(errors);
    let mut line = Vec::new();
    let mut is_written = true;
    let mut is_found = false;
    while errors.read_until(END_OF_A_LINE, &mut line)? > 0 {
        is_written = is_written && io::stderr().write_all(&line).is_ok();
        is_found = is_found || line == REFUSAL_WITHOUT_A_RULE;
        line.clear();
    }
    Ok(is_found)
}

fn end_of(sudo: &mut Command) -> io::Result<End> {
    let mut started = sudo.spawn()?;
    let is_without_a_rule = started
        .stderr
        .take()
        .map(write_on_and_find_the_refusal)
        .transpose()?
        .unwrap_or_default();
    Ok(End {
        status: started.wait()?,
        is_without_a_rule,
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

pub fn run(
    command: &CommandOfTheCodes,
    programs: &ProgramsOfTheCodes,
    surroundings: &Surroundings,
) -> Result<(), Failure> {
    if asks_for_a_password(command) {
        Console::open().map(drop).map_err(Failure::NoTerminal)?;
    }
    if !programs.vault_key_code.is_file() {
        return Err(Failure::NotInstalled);
    }
    let mut sudo = sudo_for(command, programs, surroundings)?;
    let heard = signals::hear_the_keys_of_the_terminal().map_err(Failure::SignalsNotHeard)?;
    let end = end_of(&mut sudo).map_err(Failure::NotRun)?;
    drop(heard);
    let status = number_of(end.status);
    if end.is_without_a_rule {
        Err(Failure::NotEnrolled { status })
    } else if end.status.success() {
        Ok(())
    } else {
        Err(Failure::Ended { status })
    }
}
