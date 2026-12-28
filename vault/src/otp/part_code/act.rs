use super::code::is_a_code;
use std::ffi::OsString;
use std::fmt;
use std::path::PathBuf;

pub const USAGE: &str = "\
vault otp: 인증 앱의 일회용 코드로 vault 의 키를 엽니다

  vault otp enroll
      이 Mac 과 인증 앱을 등록합니다. 터미널에서 마스터 비밀번호와 첫 코드를 묻습니다.
      마스터 비밀번호가 없는 금고에서는 복구 키와 첫 코드를 묻습니다.
  vault otp open <6자리 코드>
      코드가 맞으면 등록한 사용자의 키를 엽니다.
  vault otp forget
      등록을 지웁니다. 열린 키는 닫지 않습니다.
";

#[derive(Debug)]
pub enum VaultOtp {
    Enroll,
    Open,
    Forget,
}

impl fmt::Display for VaultOtp {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(match self {
            Self::Enroll => "vault otp enroll",
            Self::Open => "vault otp open <6자리 코드>",
            Self::Forget => "vault otp forget",
        })
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NoAct,
    UnknownAct(String),
    EnrollWithoutOneVaultFile,
    OpenWithoutOneCode,
    WordsAfterForget,
    WordsAfterAdopt,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoAct => formatter.write_str("할 일을 적지 않았습니다"),
            Self::UnknownAct(act) => write!(formatter, "{act} 는 vault otp 의 명령이 아닙니다"),
            Self::EnrollWithoutOneVaultFile => {
                formatter.write_str("enroll 뒤에는 금고 파일의 경로 하나만 적습니다")
            }
            Self::OpenWithoutOneCode => {
                formatter.write_str("open 뒤에는 6자리 숫자 코드 하나만 적습니다")
            }
            Self::WordsAfterForget => formatter.write_str("forget 뒤에는 아무것도 적지 않습니다"),
            Self::WordsAfterAdopt => formatter.write_str("adopt 뒤에는 아무것도 적지 않습니다"),
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Act {
    Enroll(PathBuf),
    Open(String),
    Forget,
    Adopt,
}

pub fn act_from(arguments: &[OsString]) -> Result<Act, Failure> {
    let Some((act, rest)) = arguments.split_first() else {
        return Err(Failure::NoAct);
    };
    match (act.to_str(), rest) {
        (Some("enroll"), [vault_file]) => Ok(Act::Enroll(PathBuf::from(vault_file))),
        (Some("enroll"), _) => Err(Failure::EnrollWithoutOneVaultFile),
        (Some("open"), [code]) => code
            .to_str()
            .filter(|code| is_a_code(code))
            .map(|code| Act::Open(code.to_owned()))
            .ok_or(Failure::OpenWithoutOneCode),
        (Some("open"), _) => Err(Failure::OpenWithoutOneCode),
        (Some("forget"), []) => Ok(Act::Forget),
        (Some("forget"), _) => Err(Failure::WordsAfterForget),
        (Some("adopt"), []) => Ok(Act::Adopt),
        (Some("adopt"), _) => Err(Failure::WordsAfterAdopt),
        (Some(_) | None, _) => Err(Failure::UnknownAct(act.display().to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::{act_from, Act, Failure};
    use std::ffi::OsString;
    use std::path::PathBuf;

    fn act_of(words: &[&str]) -> Result<Act, Failure> {
        act_from(&words.iter().map(OsString::from).collect::<Vec<OsString>>())
    }

    #[test]
    fn reads_each_act_with_its_word() {
        let acts: [(&[&str], Act); 4] = [
            (
                &["enroll", "/Users/dana/vault.json"],
                Act::Enroll(PathBuf::from("/Users/dana/vault.json")),
            ),
            (&["open", "012345"], Act::Open(String::from("012345"))),
            (&["forget"], Act::Forget),
            (&["adopt"], Act::Adopt),
        ];

        for (words, act) in acts {
            assert_eq!(act_of(words), Ok(act), "{words:?}");
        }
    }

    #[test]
    fn refuses_each_act_with_other_words() {
        let misuses: [(&[&str], Failure); 13] = [
            (&[], Failure::NoAct),
            (&["show"], Failure::UnknownAct(String::from("show"))),
            (&["hold"], Failure::UnknownAct(String::from("hold"))),
            (&["enroll"], Failure::EnrollWithoutOneVaultFile),
            (&["enroll", "a", "b"], Failure::EnrollWithoutOneVaultFile),
            (&["open"], Failure::OpenWithoutOneCode),
            (&["open", "12345"], Failure::OpenWithoutOneCode),
            (&["open", "1234567"], Failure::OpenWithoutOneCode),
            (&["open", "12345a"], Failure::OpenWithoutOneCode),
            (&["open", "123456", "123456"], Failure::OpenWithoutOneCode),
            (&["forget", "now"], Failure::WordsAfterForget),
            (&["adopt", "now"], Failure::WordsAfterAdopt),
            (&["Forget"], Failure::UnknownAct(String::from("Forget"))),
        ];

        for (words, failure) in misuses {
            assert_eq!(act_of(words), Err(failure), "{words:?}");
        }
    }
}
