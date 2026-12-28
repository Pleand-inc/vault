use std::fmt;
use std::path::{self, PathBuf};
use std::process::Command;
use std::{env, fs, io};

pub const PART: &str = "part";

#[derive(Debug)]
pub struct NoPlace(io::Error);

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
    pub path: PathBuf,
}

impl OwnFile {
    pub fn of_this_process() -> Result<Self, NoPlace> {
        path_that_was_started()
            .and_then(path::absolute)
            .map(|path| Self { path })
            .map_err(NoPlace)
    }

    pub fn beside(&self, name: &str) -> Result<PathBuf, NoPlace> {
        fs::canonicalize(&self.path)
            .map(|file| file.with_file_name(name))
            .map_err(NoPlace)
    }

    pub fn as_the_part(&self, words: &[&str]) -> io::Result<Command> {
        if !cfg!(unix) {
            return Err(io::ErrorKind::Unsupported.into());
        }
        let mut part = Command::new(fs::canonicalize(&self.path)?);
        part.arg(PART).args(words);
        Ok(part)
    }
}
