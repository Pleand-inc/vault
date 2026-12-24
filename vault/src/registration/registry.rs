use super::KEY_OF_THE_REGISTRY;
use std::io;
use std::path::Path;
use winsafe::{co, RegistryValue, HKEY};

fn as_a_failure_of_the_system(cause: co::ERROR) -> io::Error {
    i32::try_from(cause.raw()).map_or_else(io::Error::other, io::Error::from_raw_os_error)
}

pub fn name(file: &Path) -> io::Result<()> {
    let (key, _whether_it_was_there) = HKEY::CURRENT_USER
        .RegCreateKeyEx(
            KEY_OF_THE_REGISTRY,
            None,
            co::REG_OPTION::NON_VOLATILE,
            co::KEY::SET_VALUE,
            None,
        )
        .map_err(as_a_failure_of_the_system)?;
    key.RegSetValueEx(None, RegistryValue::Sz(file.display().to_string()))
        .map_err(as_a_failure_of_the_system)
}

pub fn name_nothing() -> io::Result<()> {
    match HKEY::CURRENT_USER.RegDeleteKey(KEY_OF_THE_REGISTRY) {
        Err(cause) if cause != co::ERROR::FILE_NOT_FOUND => Err(as_a_failure_of_the_system(cause)),
        Ok(()) | Err(_) => Ok(()),
    }
}
