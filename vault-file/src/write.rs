use crate::access::{make_the_folder, new_file, FOR_THE_USER_ALONE};
use crate::sealed::{self, random_bytes};
use std::ffi::OsString;
use std::fs;
use std::io::{self, Write};
use std::iter;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

const FIRST_WAIT: Duration = Duration::from_millis(1);
const END_OF_THE_WAITS: Duration = Duration::from_secs(2);
const ACCESS_DENIED: i32 = 5;
const SHARING_VIOLATION: i32 = 32;

#[derive(Debug)]
pub enum Failure {
    NoPlaceOfAFile(PathBuf),
    FolderNotMade(io::Error),
    NoNameOfANewFile(sealed::Failure),
    NewFileNotMade(io::Error),
    NewFileNotWritten(io::Error),
    NotReplaced(io::Error),
    NewFileLeft(Box<Failure>, io::Error),
}

pub(crate) fn beside(file: &Path, end_of_the_name: &str) -> Result<PathBuf, Failure> {
    let place = file.parent().zip(file.file_name());
    let (folder, name) = place.ok_or_else(|| Failure::NoPlaceOfAFile(file.to_owned()))?;
    make_the_folder(folder).map_err(Failure::FolderNotMade)?;
    let mut hidden = OsString::from(".");
    hidden.push(name);
    hidden.push(end_of_the_name);
    Ok(folder.join(hidden))
}

fn waits_for_a_reader() -> impl Iterator<Item = Duration> {
    iter::successors(Some(FIRST_WAIT), |wait| wait.checked_mul(2))
        .take_while(|wait| *wait < END_OF_THE_WAITS)
}

fn a_reader_holds_the_file(cause: &io::Error) -> bool {
    cfg!(windows)
        && matches!(
            cause.raw_os_error(),
            Some(ACCESS_DENIED | SHARING_VIOLATION)
        )
}

fn replace(file: &Path, new: &Path) -> io::Result<()> {
    for wait in waits_for_a_reader() {
        match fs::rename(new, file) {
            Err(cause) if a_reader_holds_the_file(&cause) => thread::sleep(wait),
            replaced => return replaced,
        }
    }
    fs::rename(new, file)
}

fn fill_and_replace(file: &Path, new: &Path, bytes: &[u8]) -> Result<(), Failure> {
    let mut written = new_file(new, FOR_THE_USER_ALONE).map_err(Failure::NewFileNotMade)?;
    written
        .write_all(bytes)
        .and_then(|()| written.sync_all())
        .map_err(Failure::NewFileNotWritten)?;
    drop(written);
    replace(file, new).map_err(Failure::NotReplaced)
}

fn without_the_new_file(new: &Path, failure: Failure) -> Failure {
    match fs::remove_file(new) {
        Ok(()) => failure,
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => failure,
        Err(cause) => Failure::NewFileLeft(Box::new(failure), cause),
    }
}

pub fn write_whole(file: &Path, bytes: &[u8]) -> Result<(), Failure> {
    let number = random_bytes().map_err(Failure::NoNameOfANewFile)?;
    let new = beside(file, &format!(".{:016x}.tmp", u64::from_be_bytes(number)))?;
    fill_and_replace(file, &new, bytes).map_err(|failure| without_the_new_file(&new, failure))
}

#[cfg(test)]
mod tests {
    use super::waits_for_a_reader;
    use std::time::Duration;

    #[test]
    fn a_reader_is_waited_for_about_two_seconds_in_all() {
        let in_all: Duration = waits_for_a_reader().sum();

        assert_eq!(in_all, Duration::from_millis(2047));
    }
}
