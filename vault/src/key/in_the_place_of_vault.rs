use super::{file_of_vault_key, Failure};
use crate::command_line::CommandOfTheKeys;
use std::os::unix::process::CommandExt;
use std::process::Command;

const PART: &str = "part";

pub fn run(command: &CommandOfTheKeys) -> Result<(), Failure> {
    let program = file_of_vault_key().map_err(Failure::NoPlaceOfThisProgram)?;
    if !program.is_file() {
        return Err(Failure::NotInstalled);
    }
    let cause = Command::new(&program)
        .args([PART, command.act.word()])
        .args(&command.words)
        .exec();
    Err(Failure::NotStarted(program, cause))
}
