use std::io;
use std::path::PathBuf;
use winsafe::{co, SHGetKnownFolderPath};

const NAME_OF_THE_FOLDER: &str = "vault";

pub fn as_a_failure_of_the_system(cause: co::ERROR) -> io::Error {
    i32::try_from(cause.raw()).map_or_else(io::Error::other, io::Error::from_raw_os_error)
}

pub fn folder_of_the_vault() -> io::Result<PathBuf> {
    SHGetKnownFolderPath(&co::KNOWNFOLDERID::ProgramFiles, co::KF::DEFAULT, None)
        .map(|programs| PathBuf::from(programs).join(NAME_OF_THE_FOLDER))
        .map_err(io::Error::other)
}
