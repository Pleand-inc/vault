use crate::administrator::PlacesOfTheVault;
use crate::bundle::{
    Bundle, NAME_OF_THE_EXTENSION, NAME_OF_THE_MANIFEST_OF_THE_EXTENSION, NAME_OF_THE_PROGRAM,
};
use std::collections::BTreeSet;
use std::fmt;
use std::fs::{self, File, Permissions};
use std::io;
use std::os::unix::fs::{chown, fchown, lchown, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use vault_file::access::{new_file, FOR_THE_USER_ALONE};
use vault_file::sealed::{self, random_bytes};

const MODE_OF_THE_PROGRAM: u32 = 0o755;
const MODE_OF_A_FOLDER: u32 = 0o755;
const MODE_OF_A_FILE: u32 = 0o644;
const WORDS_THAT_FINISH_AN_INSTALL: [&str; 2] = ["part", "install"];
const INSTALL_AGAIN: &str = "설치 파일이나 scripts/install.sh 로 vault 를 다시 설치하세요";

#[derive(Debug)]
pub enum Failure {
    NoName(sealed::Failure),
    NotReplaced(PathBuf, io::Error),
    NewFileLeft(Box<Failure>, io::Error),
    NewVaultNotStarted(PathBuf, io::Error),
    NotFinished(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoName(cause) => {
                write!(formatter, "새 파일의 이름을 정하지 못했습니다 ({cause:?})")
            }
            Self::NotReplaced(place, cause) => write!(
                formatter,
                "{} 를 바꾸지 못했습니다 ({cause})",
                place.display()
            ),
            Self::NewFileLeft(failure, cause) => write!(
                formatter,
                "{failure}. 쓰던 새 파일을 지우지 못했습니다 ({cause})"
            ),
            Self::NewVaultNotStarted(program, cause) => write!(
                formatter,
                "새로 설치한 {} 를 시작하지 못해 설치를 마치지 못했습니다 ({cause}). {INSTALL_AGAIN}",
                program.display()
            ),
            Self::NotFinished(said) => write!(
                formatter,
                "새로 설치한 vault 가 설치를 마치지 못했습니다. {INSTALL_AGAIN}\n  {said}"
            ),
        }
    }
}

#[derive(Clone)]
pub struct Owner {
    pub user: u32,
    pub group: u32,
}

pub struct Replacement {
    pub places: PlacesOfTheVault,
    pub owner: Option<Owner>,
}

struct NewFile {
    from: PathBuf,
    place: PathBuf,
    mode: u32,
}

struct Found {
    path: PathBuf,
    is_a_folder: bool,
}

fn each_in(folder: &Path) -> io::Result<Vec<Found>> {
    let mut each = Vec::new();
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        each.push(Found {
            path: PathBuf::from(entry.file_name()),
            is_a_folder: entry.file_type()?.is_dir(),
        });
    }
    each.sort_by(|one, other| one.path.cmp(&other.path));
    Ok(each)
}

fn each_under(folder: &Path) -> io::Result<Vec<Found>> {
    let mut each = Vec::new();
    for found in each_in(folder)? {
        let under = if found.is_a_folder {
            each_under(&folder.join(&found.path))?
        } else {
            Vec::new()
        };
        let parent = found.path.clone();
        each.push(found);
        each.extend(under.into_iter().map(|found| Found {
            path: parent.join(found.path),
            ..found
        }));
    }
    Ok(each)
}

fn is_a_folder(place: &Path) -> Option<bool> {
    fs::symlink_metadata(place)
        .ok()
        .map(|metadata| metadata.is_dir())
}

fn step(verb: &str, path: &Path) -> String {
    format!("{verb} {NAME_OF_THE_EXTENSION}/{}", path.display())
}

fn not_replaced(place: &Path) -> impl FnOnce(io::Error) -> Failure + '_ {
    |cause| Failure::NotReplaced(place.to_owned(), cause)
}

fn delete_each_but(
    kept: &BTreeSet<PathBuf>,
    extension: &Path,
    steps: &mut Vec<String>,
) -> io::Result<()> {
    let mut deleted: Vec<PathBuf> = Vec::new();
    for found in each_under(extension)? {
        let is_gone = deleted.iter().any(|gone| found.path.starts_with(gone));
        if is_gone || kept.contains(&found.path) {
            continue;
        }
        let place = extension.join(&found.path);
        if found.is_a_folder {
            fs::remove_dir_all(place)?;
        } else {
            fs::remove_file(place)?;
        }
        steps.push(step("지우기", &found.path));
        deleted.push(found.path);
    }
    Ok(())
}

fn finish_the_install_with(program: &Path, steps: &mut Vec<String>) -> Result<(), Failure> {
    let ended = Command::new(program)
        .args(WORDS_THAT_FINISH_AN_INSTALL)
        .env_clear()
        .stdin(Stdio::null())
        .output()
        .map_err(|cause| Failure::NewVaultNotStarted(program.to_owned(), cause))?;
    let told = String::from_utf8_lossy(&ended.stdout);
    steps.extend(told.lines().map(str::to_owned));
    if ended.status.success() {
        return Ok(());
    }
    let said = String::from_utf8_lossy(&ended.stderr);
    Err(Failure::NotFinished(said.trim().to_owned()))
}

impl PlacesOfTheVault {
    pub fn folder_of_the_vault_given_to(&self, owner: &Owner) -> Result<PathBuf, Failure> {
        let folder = self
            .folder_of_the_program
            .parent()
            .unwrap_or(&self.folder_of_the_program);
        fs::create_dir_all(folder)
            .and_then(|()| chown(folder, Some(owner.user), Some(owner.group)))
            .and_then(|()| fs::set_permissions(folder, Permissions::from_mode(MODE_OF_A_FOLDER)))
            .map_err(not_replaced(folder))?;
        Ok(folder.to_owned())
    }
}

impl Replacement {
    fn fill(&self, new: &Path, file: &NewFile) -> io::Result<()> {
        let mut written = new_file(new, FOR_THE_USER_ALONE)?;
        io::copy(&mut File::open(&file.from)?, &mut written)?;
        written.set_permissions(Permissions::from_mode(file.mode))?;
        if let Some(owner) = &self.owner {
            fchown(&written, Some(owner.user), Some(owner.group))?;
        }
        written.sync_all()
    }

    fn put(&self, file: &NewFile) -> Result<(), Failure> {
        let number = u64::from_be_bytes(random_bytes().map_err(Failure::NoName)?);
        let new = file
            .place
            .with_file_name(format!(".vault-update-{number:016x}"));
        self.fill(&new, file)
            .and_then(|()| {
                if is_a_folder(&file.place) == Some(true) {
                    fs::remove_dir_all(&file.place)?;
                }
                fs::rename(&new, &file.place)
            })
            .map_err(not_replaced(&file.place))
            .map_err(|failure| match fs::remove_file(&new) {
                Ok(()) => failure,
                Err(cause) if cause.kind() == io::ErrorKind::NotFound => failure,
                Err(cause) => Failure::NewFileLeft(Box::new(failure), cause),
            })
    }

    fn make_a_folder(&self, place: &Path) -> io::Result<()> {
        if is_a_folder(place) == Some(false) {
            fs::remove_file(place)?;
        }
        fs::create_dir_all(place)?;
        fs::set_permissions(place, Permissions::from_mode(MODE_OF_A_FOLDER))?;
        match &self.owner {
            Some(owner) => lchown(place, Some(owner.user), Some(owner.group)),
            None => Ok(()),
        }
    }

    fn make_the_folder_of_the_program(&self) -> Result<(), Failure> {
        let folder = &self.places.folder_of_the_program;
        let Some(owner) = &self.owner else {
            return fs::create_dir_all(folder).map_err(not_replaced(folder));
        };
        self.places.folder_of_the_vault_given_to(owner)?;
        self.make_a_folder(folder).map_err(not_replaced(folder))
    }

    fn put_the_program(&self, bundle: &Bundle) -> Result<PathBuf, Failure> {
        self.make_the_folder_of_the_program()?;
        let folder = &self.places.folder_of_the_program;
        let program = NewFile {
            from: bundle.folder.join(NAME_OF_THE_PROGRAM),
            place: folder.join(NAME_OF_THE_PROGRAM),
            mode: MODE_OF_THE_PROGRAM,
        };
        self.put(&program)?;
        Ok(program.place)
    }

    fn put_of_the_extension(&self, bundle: &Bundle, path: &Path) -> Result<String, Failure> {
        self.put(&NewFile {
            from: bundle.folder.join(NAME_OF_THE_EXTENSION).join(path),
            place: self.places.extension.join(path),
            mode: MODE_OF_A_FILE,
        })?;
        Ok(step("쓰기", path))
    }

    pub fn install(&self, bundle: &Bundle, steps: &mut Vec<String>) -> Result<(), Failure> {
        let program = self.put_the_program(bundle)?;
        steps.push(format!("쓰기 {}", program.display()));
        if self.owner.is_some() {
            finish_the_install_with(&program, steps)?;
        }

        let extension = &self.places.extension;
        self.make_a_folder(extension)
            .map_err(not_replaced(extension))?;
        let last = PathBuf::from(NAME_OF_THE_MANIFEST_OF_THE_EXTENSION);
        let mut kept = BTreeSet::from([last.clone()]);
        let new = bundle.folder.join(NAME_OF_THE_EXTENSION);
        for found in each_under(&new).map_err(not_replaced(&new))? {
            if found.path == last {
                continue;
            }
            if found.is_a_folder {
                let place = extension.join(&found.path);
                self.make_a_folder(&place).map_err(not_replaced(&place))?;
            } else {
                steps.push(self.put_of_the_extension(bundle, &found.path)?);
            }
            kept.insert(found.path);
        }
        delete_each_but(&kept, extension, steps).map_err(not_replaced(extension))?;
        steps.push(self.put_of_the_extension(bundle, &last)?);
        Ok(())
    }
}

#[cfg(test)]
mod tests;
