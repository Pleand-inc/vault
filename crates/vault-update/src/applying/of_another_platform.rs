use super::{Failure, Proven};
use crate::administrator::Administrator;
use std::ffi::OsString;
use std::path::Path;

pub enum Workplace {}

impl Workplace {
    pub fn of(
        _administrator: &Administrator,
        _value_of: fn(&str) -> Option<OsString>,
    ) -> Result<Self, Failure> {
        Err(Failure::AnotherPlatform)
    }

    pub fn folder(&self) -> &Path {
        match *self {}
    }

    pub fn is_of_an_administrator(&self) -> bool {
        match *self {}
    }

    pub fn install(&self, _proven: &Proven, _steps: &mut Vec<String>) -> Result<(), Failure> {
        match *self {}
    }
}
