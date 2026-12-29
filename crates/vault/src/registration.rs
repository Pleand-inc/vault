mod program;
#[cfg(windows)]
mod registry;

pub use program::path_of_this_program;
use serde::Serialize;
use std::fmt;
use std::fs::{self, DirBuilder, File, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use vault_file::indent::indented;
use vault_file::place::{without_steps_up, Folders};

pub const ORIGIN_OF_THE_EXTENSION: &str = "chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/";
pub const KEY_OF_THE_REGISTRY: &str =
    r"Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault";
const NAME_OF_THE_HOST: &str = "com.pleand.vault";
const NAME_OF_THE_FILE: &str = "com.pleand.vault.json";
const DESCRIPTION: &str = "vault: 브라우저 확장이 금고 파일(암호문)을 읽고 쓰게 한다";

#[derive(Debug)]
pub enum Failure {
    ProgramNotFound(io::Error),
    ProgramNotUnicode(PathBuf),
    NotJson(serde_json::Error),
    FolderNotMade(PathBuf, io::Error),
    NotWritten(PathBuf, io::Error),
    NotRemoved(PathBuf, io::Error),
    #[cfg(windows)]
    RegistryNotChanged(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ProgramNotFound(cause) => {
                write!(formatter, "실행 파일의 위치를 알 수 없습니다 ({cause})")
            }
            Self::ProgramNotUnicode(path) => write!(
                formatter,
                "글자로 적을 수 없는 경로입니다: {}",
                path.display()
            ),
            Self::NotJson(cause) => {
                write!(
                    formatter,
                    "호스트 설정에 쓸 내용을 만들지 못했습니다 ({cause})"
                )
            }
            Self::FolderNotMade(folder, cause) => write!(
                formatter,
                "폴더를 만들지 못했습니다: {} ({cause})",
                folder.display()
            ),
            Self::NotWritten(file, cause) => {
                write!(formatter, "{} 를 쓰지 못했습니다 ({cause})", file.display())
            }
            Self::NotRemoved(file, cause) => {
                write!(
                    formatter,
                    "{} 를 지우지 못했습니다 ({cause})",
                    file.display()
                )
            }
            #[cfg(windows)]
            Self::RegistryNotChanged(cause) => write!(
                formatter,
                r"HKCU\{KEY_OF_THE_REGISTRY} 를 바꾸지 못했습니다 ({cause})"
            ),
        }
    }
}

#[derive(Serialize)]
struct Registration {
    name: &'static str,
    description: &'static str,
    path: String,
    #[serde(rename = "type")]
    kind: &'static str,
    allowed_origins: [&'static str; 1],
}

pub struct Registered {
    pub file: PathBuf,
    pub program: PathBuf,
}

pub fn folder_of_the_user(folders: &Folders) -> PathBuf {
    if cfg!(windows) {
        folders.of_the_configuration.clone()
    } else if cfg!(target_os = "macos") {
        folders
            .home
            .join("Library/Application Support/Google/Chrome/NativeMessagingHosts")
    } else {
        folders
            .home
            .join(".config/google-chrome/NativeMessagingHosts")
    }
}

fn file_in(folder: &Path) -> PathBuf {
    without_steps_up(&folder.join(NAME_OF_THE_FILE))
}

fn text_for(program: &Path) -> Result<String, Failure> {
    let path = program
        .to_str()
        .ok_or_else(|| Failure::ProgramNotUnicode(program.to_owned()))?;
    let registration = Registration {
        name: NAME_OF_THE_HOST,
        description: DESCRIPTION,
        path: path.to_owned(),
        kind: "stdio",
        allowed_origins: [ORIGIN_OF_THE_EXTENSION],
    };
    serde_json::to_string(&registration)
        .map(|text| format!("{}\n", indented(&text)))
        .map_err(Failure::NotJson)
}

fn make_the_folder(folder: &Path) -> io::Result<()> {
    let mut maker = DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut maker, 0o755);
    maker.recursive(true).create(folder)
}

fn open_to_write(file: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o644);
    options.write(true).create(true).truncate(true).open(file)
}

pub fn register_in(folder: &Path) -> Result<Registered, Failure> {
    let program = path_of_this_program().map_err(Failure::ProgramNotFound)?;
    let text = text_for(&program)?;
    make_the_folder(folder).map_err(|cause| Failure::FolderNotMade(folder.to_owned(), cause))?;
    let file = file_in(folder);
    open_to_write(&file)
        .and_then(|mut opened| opened.write_all(text.as_bytes()))
        .map_err(|cause| Failure::NotWritten(file.clone(), cause))?;
    #[cfg(windows)]
    registry::name(&file).map_err(Failure::RegistryNotChanged)?;
    Ok(Registered { file, program })
}

fn remove_if_there(file: &Path) -> io::Result<()> {
    match fs::remove_file(file) {
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        removed => removed,
    }
}

pub fn take_away_from(folder: &Path) -> Result<PathBuf, Failure> {
    let file = file_in(folder);
    let removed = remove_if_there(&file);
    #[cfg(windows)]
    registry::name_nothing().map_err(Failure::RegistryNotChanged)?;
    removed.map_err(|cause| Failure::NotRemoved(file.clone(), cause))?;
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::{file_in, NAME_OF_THE_HOST, ORIGIN_OF_THE_EXTENSION};
    use serde::Deserialize;
    use std::fs;
    use std::path::Path;

    const FOLDER_OF_THE_REPOSITORY: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../..");

    #[derive(Deserialize)]
    struct Installed {
        name: String,
        path: String,
        #[serde(rename = "type")]
        kind: String,
        allowed_origins: Vec<String>,
    }

    fn text_of(file: &str) -> String {
        fs::read_to_string(Path::new(FOLDER_OF_THE_REPOSITORY).join(file)).unwrap()
    }

    #[test]
    fn the_registration_of_each_installer_names_this_host_and_the_extension() {
        for (file, path) in [
            ("scripts/windows/com.pleand.vault.json", "vault.exe"),
            (
                "scripts/macos/com.pleand.vault.json",
                "/Library/Application Support/vault/bin/vault",
            ),
        ] {
            let installed: Installed = serde_json::from_str(&text_of(file)).unwrap();

            assert_eq!(installed.name, NAME_OF_THE_HOST, "{file}");
            assert_eq!(installed.path, path, "{file}");
            assert_eq!(installed.kind, "stdio", "{file}");
            assert_eq!(
                installed.allowed_origins,
                [ORIGIN_OF_THE_EXTENSION],
                "{file}"
            );
        }
    }

    #[test]
    fn the_file_keeps_the_folder_as_it_was_given_without_its_steps() {
        for (folder, file) in [
            ("hosts", "hosts/com.pleand.vault.json"),
            ("./a/../hosts/", "hosts/com.pleand.vault.json"),
            ("../hosts", "../hosts/com.pleand.vault.json"),
            ("a/../..", "../com.pleand.vault.json"),
            ("/../hosts", "/hosts/com.pleand.vault.json"),
        ] {
            assert_eq!(file_in(Path::new(folder)), Path::new(file), "{folder}");
        }
    }
}
