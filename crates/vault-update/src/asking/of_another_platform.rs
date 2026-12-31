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

    pub fn install_by_a_rule(
        &self,
        _downloaded: &Downloaded,
        _wait: Duration,
    ) -> Result<Option<Installation>, Failure> {
        match *self {}
    }

    pub fn install_after_a_question(
        &self,
        _downloaded: &Downloaded,
        _wait: Duration,
    ) -> Result<Installation, Failure> {
        match *self {}
    }
}
