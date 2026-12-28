use std::ffi::OsString;
use std::fmt;
use std::fs::{self, DirBuilder, Metadata};
use std::io;
use std::path::{Path, PathBuf};
use vault_file::sealed::{self, random_bytes};

#[derive(Debug)]
pub enum Failure {
    NoPlaceOfTheCache,
    NoName(sealed::Failure),
    NotMade(PathBuf, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoPlaceOfTheCache => {
                formatter.write_str("캐시 폴더를 알 수 없습니다. LocalAppData 가 없습니다")
            }
            Self::NoName(cause) => {
                write!(formatter, "새 폴더의 이름을 정하지 못했습니다 ({cause:?})")
            }
            Self::NotMade(folder, cause) => write!(
                formatter,
                "{} 폴더를 만들지 못했습니다 ({cause})",
                folder.display()
            ),
        }
    }
}

pub fn folder_of_the_downloads(
    home: &Path,
    value_of: impl Fn(&str) -> Option<OsString>,
) -> Result<PathBuf, Failure> {
    let folder_in = |name: &str| {
        value_of(name)
            .filter(|folder| !folder.is_empty())
            .map(PathBuf::from)
    };
    let caches = if cfg!(windows) {
        folder_in("LocalAppData").ok_or(Failure::NoPlaceOfTheCache)?
    } else if cfg!(target_os = "macos") {
        home.join("Library").join("Caches")
    } else {
        folder_in("XDG_CACHE_HOME").unwrap_or_else(|| home.join(".cache"))
    };
    Ok(caches.join("vault").join("update"))
}

#[cfg(unix)]
fn for_the_user_alone(builder: &mut DirBuilder) -> &mut DirBuilder {
    use std::os::unix::fs::DirBuilderExt;
    const MODE: u32 = 0o700;
    builder.mode(MODE)
}

#[cfg(not(unix))]
fn for_the_user_alone(builder: &mut DirBuilder) -> &mut DirBuilder {
    builder
}

pub fn new_folder(parent: &Path, start_of_the_name: &str) -> Result<PathBuf, Failure> {
    let number = u64::from_be_bytes(random_bytes().map_err(Failure::NoName)?);
    let folder = parent.join(format!("{start_of_the_name}{number:016x}"));
    for_the_user_alone(DirBuilder::new().recursive(true))
        .create(parent)
        .map_err(|cause| Failure::NotMade(parent.to_owned(), cause))?;
    for_the_user_alone(&mut DirBuilder::new())
        .create(&folder)
        .map_err(|cause| Failure::NotMade(folder.clone(), cause))?;
    Ok(folder)
}

pub fn delete_folders_in(parent: &Path, is_to_go: impl Fn(&Metadata) -> bool) {
    let Ok(found) = fs::read_dir(parent) else {
        return;
    };
    for entry in found.flatten() {
        if entry.metadata().is_ok_and(|metadata| is_to_go(&metadata)) {
            match fs::remove_dir_all(entry.path()) {
                Ok(()) | Err(_) => {}
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::folder_of_the_downloads;
    use std::ffi::OsString;
    use std::path::Path;

    #[test]
    fn the_downloads_lie_in_the_cache_of_the_user() {
        let folder = folder_of_the_downloads(Path::new("/home"), |name| {
            Some(OsString::from(format!("/{name}")))
        });

        let expected = if cfg!(windows) {
            "/LocalAppData/vault/update"
        } else if cfg!(target_os = "macos") {
            "/home/Library/Caches/vault/update"
        } else {
            "/XDG_CACHE_HOME/vault/update"
        };
        assert_eq!(folder.unwrap(), Path::new(expected));
    }
}
