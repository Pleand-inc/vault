#[cfg(not(any(target_os = "macos", windows)))]
mod of_another_platform;
#[cfg(target_os = "macos")]
mod of_macos;
#[cfg(windows)]
mod of_windows;

#[cfg(not(any(target_os = "macos", windows)))]
pub use of_another_platform::InstalledProgram;
#[cfg(target_os = "macos")]
pub use of_macos::InstalledProgram;
#[cfg(windows)]
pub use of_windows::InstalledProgram;

use std::fmt;
use std::io;
use std::path::PathBuf;

#[derive(Debug)]
pub enum Failure {
    ChangeableByTheUser(PathBuf),
    NotInTheFolderOfTheVault { program: PathBuf, folder: PathBuf },
    PlaceNotRead(PathBuf, io::Error),
    NotHandedOver(io::Error),
    NotAsked(PathBuf, io::Error),
    Declined,
    NotInstalled(String),
    AnotherPlatform,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ChangeableByTheUser(place) => write!(
                formatter,
                "관리자 권한으로 실행할 {} 이(가) root 소유가 아니거나 다른 사용자가 쓸 수 있습니다. 설치 파일이나 scripts/install.sh 로 vault 를 다시 설치한 뒤 실행하세요",
                place.display()
            ),
            Self::NotInTheFolderOfTheVault { program, folder } => write!(
                formatter,
                "관리자 권한으로 실행할 {} 이(가) {} 에 설치된 vault.exe 가 아닙니다. 설치 파일로 설치한 vault 에서 실행하세요",
                program.display(),
                folder.display()
            ),
            Self::PlaceNotRead(place, cause) => write!(
                formatter,
                "{} 를 읽지 못했습니다 ({cause})",
                place.display()
            ),
            Self::NotHandedOver(cause) => write!(
                formatter,
                "내려받은 파일을 관리자 권한의 설치에 넘기지 못했습니다 ({cause})"
            ),
            Self::NotAsked(program, cause) => write!(
                formatter,
                "{} 로 관리자에게 묻지 못했습니다 ({cause})",
                program.display()
            ),
            Self::Declined => formatter.write_str("사용자가 취소했습니다"),
            Self::NotInstalled(said) => {
                write!(formatter, "관리자 권한 설치가 실패했습니다: {said}")
            }
            Self::AnotherPlatform => {
                formatter.write_str("이 운영체제에서는 자동 업데이트를 지원하지 않습니다")
            }
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Installation {
    Ended(String),
    Started,
}
