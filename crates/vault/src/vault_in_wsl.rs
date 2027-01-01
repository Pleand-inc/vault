use crate::own_file::PART;
use serde::Deserialize;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::Path;
use std::process::Command;

const FOLDER_OF_THE_PROGRAMS_OF_THE_USER: &str = "LOCALAPPDATA";
const FILE_OF_THE_INSTALL: &str = "vault/vault-in-wsl.json";
#[cfg(windows)]
const WITHOUT_A_WINDOW: u32 = 0x0800_0000;

#[derive(Deserialize)]
struct Installed {
    start: Vec<String>,
}

fn installed_in(folder: &Path) -> io::Result<Installed> {
    let text = fs::read(folder.join(FILE_OF_THE_INSTALL))?;
    serde_json::from_slice(&text).map_err(io::Error::from)
}

#[cfg(windows)]
fn without_a_window(mut command: Command) -> Command {
    use std::os::windows::process::CommandExt;

    command.creation_flags(WITHOUT_A_WINDOW);
    command
}

#[cfg(not(windows))]
fn without_a_window(command: Command) -> Command {
    command
}

pub fn as_the_part(value_of: fn(&str) -> Option<OsString>, words: &[&str]) -> io::Result<Command> {
    let folder = value_of(FOLDER_OF_THE_PROGRAMS_OF_THE_USER).ok_or(io::ErrorKind::NotFound)?;
    let installed = installed_in(Path::new(&folder))?;
    let (program, words_of_the_start) = installed
        .start
        .split_first()
        .ok_or(io::ErrorKind::InvalidData)?;
    let mut part = without_a_window(Command::new(program));
    part.args(words_of_the_start).arg(PART).args(words);
    Ok(part)
}
