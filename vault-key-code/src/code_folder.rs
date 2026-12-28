use std::fmt;
use std::fs;
use std::io;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

const ID_OF_ROOT: u32 = 0;
const BITS_OF_WRITING_BY_GROUP_AND_OTHERS: u32 = 0o022;
const BITS_OF_A_MODE: u32 = 0o7777;

#[derive(Debug)]
pub enum Failure {
    NotRead(PathBuf, io::Error),
    OfAnotherOwner(PathBuf, u32),
    WritableByOthers(PathBuf, u32),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let what_to_do = "root 만 바꿀 수 있게 고친 뒤 다시 실행하세요. scripts/install.sh 가 코드 폴더를 그렇게 설치합니다";
        match self {
            Self::NotRead(path, cause) => {
                write!(formatter, "{} 를 확인하지 못했습니다: {cause}", path.display())
            }
            Self::OfAnotherOwner(path, owner) => write!(
                formatter,
                "{} 가 root 가 아닌 사용자(id {owner})의 것이어서 바꿔치기될 수 있어, 아무것도 하지 않았습니다. {what_to_do}",
                path.display()
            ),
            Self::WritableByOthers(path, mode) => write!(
                formatter,
                "{} 를 그룹이나 다른 사용자가 쓸 수 있어(권한 {mode:04o}) 바꿔치기될 수 있으므로, 아무것도 하지 않았습니다. {what_to_do}",
                path.display()
            ),
        }
    }
}

fn checked(path: &Path, trusted_owner: u32) -> Result<(), Failure> {
    let metadata =
        fs::symlink_metadata(path).map_err(|cause| Failure::NotRead(path.to_owned(), cause))?;
    if metadata.uid() != ID_OF_ROOT && metadata.uid() != trusted_owner {
        return Err(Failure::OfAnotherOwner(path.to_owned(), metadata.uid()));
    }
    if metadata.mode() & BITS_OF_WRITING_BY_GROUP_AND_OTHERS != 0 {
        return Err(Failure::WritableByOthers(
            path.to_owned(),
            metadata.mode() & BITS_OF_A_MODE,
        ));
    }
    Ok(())
}

pub fn check(program: &Path, trusted_owner: u32) -> Result<(), Failure> {
    program
        .ancestors()
        .try_for_each(|file_or_folder| checked(file_or_folder, trusted_owner))
}
