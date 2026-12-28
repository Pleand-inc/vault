use std::fmt;
use std::fs::{self, Metadata};
use std::io;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

const ID_OF_ROOT: u32 = 0;
const BITS_OF_WRITING_BY_GROUP_AND_OTHERS: u32 = 0o022;
const BITS_OF_A_MODE: u32 = 0o7777;
const PLACES_THAT_THE_SCRIPT_GIVES_TO_ROOT: usize = 2;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Remedy {
    TheScriptOfTheInstall,
    TheOwnerOfTheFolder,
}

impl fmt::Display for Remedy {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(match self {
            Self::TheScriptOfTheInstall => "root 만 바꿀 수 있게 고친 뒤 다시 실행하세요. scripts/install.sh 가 그렇게 설치합니다",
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

impl Trust {
    fn check_one(&self, path: &Path, remedy: Remedy) -> Result<(), Failure> {
        let metadata =
            fs::symlink_metadata(path).map_err(|cause| Failure::NotRead(path.to_owned(), cause))?;
        let owner = (self.owner_of)(path, &metadata);
        if owner != ID_OF_ROOT && owner != self.owner_beside_root {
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

    fn check_up_to_the_root(&self, path: &Path, of_the_script: usize) -> Result<(), Failure> {
        path.ancestors()
            .enumerate()
            .try_for_each(|(above, file_or_folder)| {
                let remedy = if above < of_the_script {
                    Remedy::TheScriptOfTheInstall
                } else {
                    Remedy::TheOwnerOfTheFolder
                };
                self.check_one(file_or_folder, remedy)
            })
    }

    pub fn check_the_program(&self, program: &Path) -> Result<(), Failure> {
        self.check_up_to_the_root(program, PLACES_THAT_THE_SCRIPT_GIVES_TO_ROOT)
    }

    pub fn check_the_code_folder(&self, code_folder: &Path) -> Result<(), Failure> {
        for (missing, folder) in code_folder.ancestors().enumerate() {
            match fs::canonicalize(folder) {
                Ok(folder) => {
                    return self.check_up_to_the_root(
                        &folder,
                        PLACES_THAT_THE_SCRIPT_GIVES_TO_ROOT.saturating_sub(missing),
                    );
                }
                Err(cause) if cause.kind() == io::ErrorKind::NotFound => {}
                Err(cause) => return Err(Failure::NotRead(folder.to_owned(), cause)),
            }
        }
        Ok(())
    }
}
