use crate::access::file_of_a_lock;
use crate::write::{self, beside};
use std::io;
use std::path::Path;

#[derive(Debug)]
pub enum Failure {
    NoPlace(write::Failure),
    NotOpened(io::Error),
    NotLocked(io::Error),
}

pub fn holding<Done>(file: &Path, work: impl FnOnce() -> Done) -> Result<Done, Failure> {
    let lock = file_of_a_lock(&beside(file, ".lock").map_err(Failure::NoPlace)?)
        .map_err(Failure::NotOpened)?;
    lock.lock().map_err(Failure::NotLocked)?;
    let done = work();
    drop(lock);
    Ok(done)
}
