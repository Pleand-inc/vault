use std::fmt;
use std::fs::{self, Metadata};
use std::io;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

const ID_OF_ROOT: u32 = 0;
const BITS_OF_WRITING_BY_GROUP_AND_OTHERS: u32 = 0o022;
const BITS_OF_A_MODE: u32 = 0o7777;
const PLACES_THAT_AN_INSTALL_GIVES_TO_ROOT: usize = 3;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Remedy {
    AnotherInstall,
    TheOwnerOfTheFolder,
}

impl fmt::Display for Remedy {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(match self {
            Self::AnotherInstall => "vault 를 다시 설치한 뒤 다시 실행하세요. 설치 파일과 scripts/install.sh 는 root 만 바꿀 수 있는 곳에 설치합니다",
            Self::TheOwnerOfTheFolder => {
                "이 폴더는 root 만 쓸 수 있어야 합니다. 그렇게 고친 뒤 다시 실행하세요"
            }
        })
    }
}

#[derive(Debug)]
pub enum Failure {
    NotRead(PathBuf, io::Error),
    OfAnotherOwner(PathBuf, u32, Remedy),
    WritableByOthers(PathBuf, u32, Remedy),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotRead(path, cause) => {
                write!(formatter, "{} 를 확인하지 못했습니다: {cause}", path.display())
            }
            Self::OfAnotherOwner(path, owner, remedy) => write!(
                formatter,
                "{} 가 root 가 아닌 사용자(id {owner})의 것이어서 바꿔치기될 수 있어, 아무것도 하지 않았습니다. {remedy}",
                path.display()
            ),
            Self::WritableByOthers(path, mode, remedy) => write!(
                formatter,
                "{} 를 그룹이나 다른 사용자가 쓸 수 있어(권한 {mode:04o}) 바꿔치기될 수 있으므로, 아무것도 하지 않았습니다. {remedy}",
                path.display()
            ),
        }
    }
}

pub type OwnerOf = dyn Fn(&Path, &Metadata) -> u32;

pub struct Trust {
    pub owner_beside_root: u32,
    pub owner_of: Box<OwnerOf>,
}

fn found_at(path: &Path) -> Result<Metadata, Failure> {
    fs::symlink_metadata(path).map_err(|cause| Failure::NotRead(path.to_owned(), cause))
}

fn is_given_to_root_by_an_install(place: &Path, installed_vault: &Path) -> bool {
    installed_vault
        .ancestors()
        .take(PLACES_THAT_AN_INSTALL_GIVES_TO_ROOT)
        .any(|given| given == place)
}

fn remedy_when(is_put_right_by_an_install: bool) -> Remedy {
    if is_put_right_by_an_install {
        Remedy::AnotherInstall
    } else {
        Remedy::TheOwnerOfTheFolder
    }
}

impl Trust {
    fn trusts(&self, owner: u32) -> bool {
        owner == ID_OF_ROOT || owner == self.owner_beside_root
    }

    pub fn is_of_root(&self, path: &Path) -> Result<bool, Failure> {
        found_at(path).map(|metadata| self.trusts((self.owner_of)(path, &metadata)))
    }

    fn check_one(&self, path: &Path, remedy: Remedy) -> Result<(), Failure> {
        let metadata = found_at(path)?;
        let owner = (self.owner_of)(path, &metadata);
        if !self.trusts(owner) {
            return Err(Failure::OfAnotherOwner(path.to_owned(), owner, remedy));
        }
        if metadata.mode() & BITS_OF_WRITING_BY_GROUP_AND_OTHERS != 0 {
            return Err(Failure::WritableByOthers(
                path.to_owned(),
                metadata.mode() & BITS_OF_A_MODE,
                remedy,
            ));
        }
        Ok(())
    }

    fn check_up_to_the_root(
        &self,
        path: &Path,
        is_put_right_by_an_install: impl Fn(&Path) -> bool,
    ) -> Result<(), Failure> {
        path.ancestors().try_for_each(|place| {
            self.check_one(place, remedy_when(is_put_right_by_an_install(place)))
        })
    }

    pub fn check_the_program(&self, program: &Path, installed_vault: &Path) -> Result<(), Failure> {
        self.check_up_to_the_root(program, |place| {
            program != installed_vault || is_given_to_root_by_an_install(place, installed_vault)
        })
    }

    pub fn check_the_code_folder(
        &self,
        code_folder: &Path,
        installed_vault: &Path,
    ) -> Result<(), Failure> {
        for folder in code_folder.ancestors() {
            match fs::canonicalize(folder) {
                Ok(folder) => {
                    return self.check_up_to_the_root(&folder, |place| {
                        is_given_to_root_by_an_install(place, installed_vault)
                    });
                }
                Err(cause) if cause.kind() == io::ErrorKind::NotFound => {}
                Err(cause) => return Err(Failure::NotRead(folder.to_owned(), cause)),
            }
        }
        Ok(())
    }
}
