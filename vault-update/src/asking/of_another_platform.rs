use super::{Failure, Installation};
use crate::administrator::Administrator;
use crate::downloading::Downloaded;
use std::path::Path;
use std::time::Duration;

pub enum InstalledProgram {}

impl InstalledProgram {
    pub fn of(_program: &Path, _administrator: &Administrator) -> Result<Self, Failure> {
        Err(Failure::AnotherPlatform)
    }

    pub fn install(
        &self,
        _downloaded: &Downloaded,
        _wait: Duration,
    ) -> Result<Installation, Failure> {
        match *self {}
    }
}
