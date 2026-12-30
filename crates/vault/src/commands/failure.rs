use super::refusal::Refusal;
use crate::sentences;
use crate::surroundings;
use crate::terminal;
use std::fmt;
use std::io;
use std::path::PathBuf;
use time::error::IndeterminateOffset;
use vault_file::changing;
use vault_file::lock;
use vault_file::opening;
use vault_file::sealed;
use vault_file::settings;
use vault_file::stored;

#[derive(Debug)]
pub enum Failure {
    Terminal(terminal::Failure),
    Surroundings(surroundings::Failure),
    Stored(stored::Failure, PathBuf),
    Lock(lock::Failure, PathBuf),
    Opening(opening::Failure),
    Changing(changing::Failure),
    NoFolderForARecoveryKey(settings::Failure, PathBuf),
    NoLocalTime(IndeterminateOffset),
    NoIdentifier(sealed::Failure),
    #[cfg(unix)]
    ConnectionNotRead(String),
    NoVault(PathBuf),
    VaultIsThere(PathBuf),
    VaultCameMeanwhile,
    AnotherVaultMeanwhile,
    WrongPasswords,
    WrongRecoveryKeys,
    NoNewMasterPassword,
    NoNewValue(&'static str),
    FileOfAKeyNotRead(PathBuf, io::Error),
    NoKeyInTheFile(PathBuf),
    KeyOfTheFileOpensNothing(PathBuf),
    FileOfAKeyLeft(Box<Failure>, PathBuf, io::Error),
    Refused(Refusal),
}

fn unexpected(formatter: &mut fmt::Formatter<'_>, cause: &str) -> fmt::Result {
    write!(formatter, "예상하지 못한 오류: {cause}")
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Terminal(cause) => cause.fmt(formatter),
            Self::Surroundings(cause) => unexpected(formatter, &cause.to_string()),
            Self::Stored(stored::Failure::Form(cause), _) => {
                formatter.write_str(&sentences::of_the_form(cause))
            }
            Self::Stored(cause, file) => {
                unexpected(formatter, &sentences::of_the_stored_file(cause, file))
            }
            Self::Lock(cause, file) => {
                unexpected(formatter, &sentences::of_the_lock(cause, file))
            }
            Self::Opening(cause) => formatter.write_str(&sentences::of_an_opening(cause)),
            Self::Changing(changing::Failure::PasswordTooShort) => formatter
                .write_str(&sentences::of_a_change(&changing::Failure::PasswordTooShort)),
            Self::Changing(cause) => unexpected(formatter, &sentences::of_a_change(cause)),
            Self::NoFolderForARecoveryKey(cause, folder) => {
                unexpected(formatter, &sentences::of_a_setting(cause, folder))
            }
            Self::NoLocalTime(cause) => unexpected(
                formatter,
                &format!("이 컴퓨터의 시간대를 읽지 못했습니다 ({cause})"),
            ),
            Self::NoIdentifier(cause) => {
                unexpected(formatter, &sentences::of_the_encryption(cause))
            }
            #[cfg(unix)]
            Self::ConnectionNotRead(cause) => unexpected(formatter, cause),
            Self::NoVault(file) => write!(
                formatter,
                "금고가 없습니다: {}\n먼저 vault file init 을 실행하세요.",
                file.display()
            ),
            Self::VaultIsThere(file) => {
                write!(formatter, "이미 금고가 있습니다: {}", file.display())
            }
            Self::VaultCameMeanwhile => {
                formatter.write_str("그 사이 다른 곳에서 금고가 만들어졌습니다.")
            }
            Self::AnotherVaultMeanwhile => formatter
                .write_str("그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요."),
            Self::WrongPasswords => formatter.write_str("비밀번호가 세 번 틀렸습니다."),
            Self::WrongRecoveryKeys => formatter.write_str("복구 키가 세 번 틀렸습니다."),
            Self::NoNewMasterPassword => {
                formatter.write_str("마스터 비밀번호 설정을 그만둡니다.")
            }
            Self::NoNewValue(label) => write!(formatter, "{label} 입력을 그만둡니다."),
            Self::FileOfAKeyNotRead(path, cause) => write!(
                formatter,
                "복구 키 파일을 읽을 수 없습니다: {}: {cause}",
                path.display()
            ),
            Self::NoKeyInTheFile(path) => write!(
                formatter,
                "{} 에서 복구 키(XXXX-XXXX-… 8묶음)를 찾지 못했습니다.",
                path.display()
            ),
            Self::KeyOfTheFileOpensNothing(path) => write!(
                formatter,
                "{} 의 복구 키로 금고를 열 수 없습니다 (이미 폐기된 키일 수 있습니다).",
                path.display()
            ),
            Self::FileOfAKeyLeft(failure, path, cause) => write!(
                formatter,
                "{failure}\n쓸 수 없는 새 복구 키 파일을 지우지 못했습니다. 직접 지우세요: {} ({cause})",
                path.display()
            ),
            Self::Refused(refusal) => refusal.fmt(formatter),
        }
    }
}
