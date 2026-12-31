use super::files::{delete_what_is_there, none_when_missing};
use std::ffi::OsString;
use std::fs::{self, OpenOptions, Permissions};
use std::io::{self, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

pub const MODE_OF_THE_FILE: u32 = 0o440;
const END_OF_THE_NAME_WHILE_IT_IS_WRITTEN: &str = ".new";
const READ_AS_A_PATTERN_IN_THE_NAME_OF_A_PROGRAM: &str = "*?[]\\";
const ESCAPED_IN_THE_NAME_OF_A_PROGRAM: &str = " ,:=#";

#[derive(Debug)]
pub enum NotTaken {
    VisudoNotStarted(io::Error),
    NotGivenToVisudo(io::Error),
    Refused(String),
}

pub fn text_without_a_control_character(path: &Path) -> Option<&str> {
    path.to_str()
        .filter(|text| !text.chars().any(char::is_control))
}

pub fn with_a_backslash_before(escaped: &str, text: &str) -> String {
    text.chars()
        .flat_map(|character| {
            escaped
                .contains(character)
                .then_some('\\')
                .into_iter()
                .chain([character])
        })
        .collect()
}

pub fn as_the_name_of_a_program(program: &Path) -> Option<String> {
    text_without_a_control_character(program)
        .filter(|text| {
            !text.contains(|one| READ_AS_A_PATTERN_IN_THE_NAME_OF_A_PROGRAM.contains(one))
        })
        .map(|text| with_a_backslash_before(ESCAPED_IN_THE_NAME_OF_A_PROGRAM, text))
}

pub fn check_with(visudo: &Path, text: &str) -> Result<(), NotTaken> {
    let mut checking = Command::new(visudo)
        .args(["-c", "-f", "-"])
        .env_clear()
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(NotTaken::VisudoNotStarted)?;
    let given = match checking.stdin.take() {
        Some(mut input) => input.write_all(text.as_bytes()),
        None => Err(io::Error::from(io::ErrorKind::BrokenPipe)),
    };
    let output = checking
        .wait_with_output()
        .map_err(NotTaken::VisudoNotStarted)?;
    if output.status.success() {
        given.map_err(NotTaken::NotGivenToVisudo)
    } else {
        Err(NotTaken::Refused(format!(
            "{} {}",
            output.status,
            String::from_utf8_lossy(&output.stderr).trim()
        )))
    }
}

fn place_while_it_is_written(file: &Path) -> PathBuf {
    let mut name = file.file_name().map_or_else(OsString::new, OsString::from);
    name.push(END_OF_THE_NAME_WHILE_IT_IS_WRITTEN);
    file.with_file_name(name)
}

fn write_new(file: &Path, text: &str) -> io::Result<()> {
    let mut new = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(MODE_OF_THE_FILE)
        .open(file)?;
    new.write_all(text.as_bytes())?;
    new.set_permissions(Permissions::from_mode(MODE_OF_THE_FILE))
}

pub fn write(file: &Path, text: &str) -> io::Result<()> {
    let new = place_while_it_is_written(file);
    delete_what_is_there(&new)?;
    write_new(&new, text)
        .and_then(|()| fs::rename(&new, file))
        .or_else(|cause| delete_what_is_there(&new).and(Err(cause)))
}

pub fn holds(file: &Path, text: &str) -> io::Result<bool> {
    none_when_missing(fs::read(file))
        .map(|found| found.is_some_and(|found| found == text.as_bytes()))
}
