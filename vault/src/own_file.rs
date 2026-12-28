use std::fmt;
use std::path::{self, Path, PathBuf};
use std::process::Command;
use std::{env, fs, io};

pub const PART: &str = "part";

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NoPlace(String);

impl NoPlace {
    fn of(cause: &io::Error) -> Self {
        Self(cause.to_string())
    }
}

impl fmt::Display for NoPlace {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "vault 파일의 위치를 찾지 못했습니다 ({})",
            self.0
        )
    }
}

#[cfg(target_os = "linux")]
fn path_that_was_started() -> io::Result<PathBuf> {
    use std::ffi::OsStr;
    use std::os::unix::ffi::OsStrExt;

    let path = OsStr::from_bytes(rustix::param::linux_execfn().to_bytes());
    if path.is_empty() {
        env::current_exe()
    } else {
        Ok(path.into())
    }
}

#[cfg(not(target_os = "linux"))]
fn path_that_was_started() -> io::Result<PathBuf> {
    env::current_exe()
}

#[derive(Clone)]
pub struct OwnFile {
    path: Result<PathBuf, NoPlace>,
}

impl OwnFile {
    pub fn at(path: io::Result<PathBuf>) -> Self {
        Self {
            path: path
                .and_then(path::absolute)
                .map_err(|cause| NoPlace::of(&cause)),
        }
    }

    pub fn of_this_process() -> Self {
        Self::at(path_that_was_started())
    }

    pub fn path(&self) -> Result<&Path, NoPlace> {
        self.path.as_deref().map_err(Clone::clone)
    }

    pub fn beside(&self, name: &str) -> Result<PathBuf, NoPlace> {
        fs::canonicalize(self.path()?)
            .map(|file| file.with_file_name(name))
            .map_err(|cause| NoPlace::of(&cause))
    }

    pub fn as_the_part(&self, words: &[&str]) -> io::Result<Command> {
        if !cfg!(unix) {
            return Err(io::ErrorKind::Unsupported.into());
        }
        let path = self
            .path()
            .map_err(|no_place| io::Error::other(no_place.to_string()))?;
        let mut part = Command::new(fs::canonicalize(path)?);
        part.arg(PART).args(words);
        Ok(part)
    }
}
