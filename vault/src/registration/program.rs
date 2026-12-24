use std::env;
use std::ffi::OsString;
use std::io;
use std::path::{Component, Path, PathBuf, Prefix};

fn as_a_person_writes_it(path: &Path) -> PathBuf {
    let mut parts = path.components();
    let Some(Component::Prefix(prefix)) = parts.next() else {
        return path.to_owned();
    };
    let mut written = match prefix.kind() {
        Prefix::VerbatimDisk(letter) => OsString::from(format!("{}:", char::from(letter))),
        Prefix::VerbatimUNC(server, share) => {
            let mut written = OsString::from(r"\\");
            written.push(server);
            written.push(r"\");
            written.push(share);
            written
        }
        Prefix::Verbatim(_) | Prefix::DeviceNS(_) | Prefix::UNC(..) | Prefix::Disk(_) => {
            return path.to_owned();
        }
    };
    written.push(parts.as_path());
    PathBuf::from(written)
}

pub fn path_of_this_program() -> io::Result<PathBuf> {
    env::current_exe()?
        .canonicalize()
        .map(|path| as_a_person_writes_it(&path))
}

#[cfg(all(test, windows))]
mod tests {
    use super::as_a_person_writes_it;
    use std::path::Path;

    #[test]
    fn the_path_that_the_system_gives_loses_the_prefix_that_no_person_writes() {
        for (given, written) in [
            (
                r"\\?\C:\Program Files\vault.exe",
                r"C:\Program Files\vault.exe",
            ),
            (
                r"\\?\UNC\server\share\vault.exe",
                r"\\server\share\vault.exe",
            ),
            (r"C:\vault.exe", r"C:\vault.exe"),
        ] {
            assert_eq!(as_a_person_writes_it(Path::new(given)), Path::new(written));
        }
    }
}
