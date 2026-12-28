use crate::code::is_a_code;
use std::ffi::OsString;
use std::fmt;
use std::path::PathBuf;

const PART: &str = "part";

pub const USAGE: &str = "\
vault-key-code: 인증 앱의 일회용 코드로 vault-key 의 키를 엽니다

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
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoAct => formatter.write_str("할 일을 적지 않았습니다"),
            Self::UnknownAct(act) => {
                write!(formatter, "{act} 는 vault-key-code 의 명령이 아닙니다")
            }
            Self::EnrollWithoutOneVaultFile => {
                formatter.write_str("vault-key-code 는 enroll 뒤에 금고 파일 하나를 받습니다")
            }
            Self::OpenWithoutOneCode => {
                formatter.write_str("open 뒤에는 6자리 숫자 코드 하나만 적습니다")
            }
            Self::WordsAfterForget => formatter.write_str("forget 뒤에는 아무것도 적지 않습니다"),
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum ActOfRoot {
    Enroll(PathBuf),
    Open(String),
    Forget,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Part {
    Lock,
    Hold,
}

impl Part {
    const EACH: [Self; 2] = [Self::Lock, Self::Hold];

    #[must_use]
    pub const fn words(self) -> [&'static str; 2] {
        match self {
            Self::Lock => [PART, "lock"],
            Self::Hold => [PART, "hold"],
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Act {
    OfRoot(ActOfRoot),
    OfTheUser(Part),
}

pub fn act_from(arguments: &[OsString]) -> Result<Act, Failure> {
    if let Some(part) = Part::EACH
        .into_iter()
        .find(|part| arguments == part.words().as_slice())
    {
        return Ok(Act::OfTheUser(part));
    }
    let Some((act, rest)) = arguments.split_first() else {
        return Err(Failure::NoAct);
    };
    match (act.to_str(), rest) {
        (Some("enroll"), [vault_file]) => Ok(ActOfRoot::Enroll(PathBuf::from(vault_file))),
        (Some("enroll"), _) => Err(Failure::EnrollWithoutOneVaultFile),
        (Some("open"), [code]) => code
            .to_str()
            .filter(|code| is_a_code(code))
            .map(|code| ActOfRoot::Open(code.to_owned()))
            .ok_or(Failure::OpenWithoutOneCode),
        (Some("open"), _) => Err(Failure::OpenWithoutOneCode),
        (Some("forget"), []) => Ok(ActOfRoot::Forget),
        (Some("forget"), _) => Err(Failure::WordsAfterForget),
        (Some(_) | None, _) => Err(Failure::UnknownAct(act.display().to_string())),
    }
    .map(Act::OfRoot)
}

#[cfg(test)]
mod tests {
    use super::{act_from, Act, ActOfRoot, Failure, Part};
    use std::ffi::OsString;
    use std::path::PathBuf;

    fn act_of(words: &[&str]) -> Result<Act, Failure> {
        act_from(&words.iter().map(OsString::from).collect::<Vec<OsString>>())
    }

    #[test]
    fn reads_each_act_with_its_word() {
        let acts: [(&[&str], Act); 5] = [
            (
                &["enroll", "/Users/dana/vault.json"],
                Act::OfRoot(ActOfRoot::Enroll(PathBuf::from("/Users/dana/vault.json"))),
            ),
            (
                &["open", "012345"],
                Act::OfRoot(ActOfRoot::Open(String::from("012345"))),
            ),
            (&["forget"], Act::OfRoot(ActOfRoot::Forget)),
            (&["part", "lock"], Act::OfTheUser(Part::Lock)),
            (&["part", "hold"], Act::OfTheUser(Part::Hold)),
        ];

        for (words, act) in acts {
            assert_eq!(act_of(words), Ok(act), "{words:?}");
        }
    }

    #[test]
    fn refuses_a_part_without_one_word_that_it_takes_and_repeats_no_word_after_it() {
        for words in [
            &["part"][..],
            &["part", "agent"],
            &["part", "open", "123456"],
            &["part", "lock", "now"],
            &["part", "hold", "now"],
        ] {
            assert_eq!(
                act_of(words),
                Err(Failure::UnknownAct(String::from("part"))),
                "{words:?}"
            );
        }
    }

    #[test]
    fn refuses_each_act_with_other_words() {
        let misuses: [(&[&str], Failure); 12] = [
            (&[], Failure::NoAct),
            (&["give"], Failure::UnknownAct(String::from("give"))),
            (&["lock"], Failure::UnknownAct(String::from("lock"))),
            (&["enroll"], Failure::EnrollWithoutOneVaultFile),
            (&["enroll", "a", "b"], Failure::EnrollWithoutOneVaultFile),
            (&["open"], Failure::OpenWithoutOneCode),
            (&["open", "12345"], Failure::OpenWithoutOneCode),
            (&["open", "1234567"], Failure::OpenWithoutOneCode),
            (&["open", "12345a"], Failure::OpenWithoutOneCode),
            (&["open", "123456", "123456"], Failure::OpenWithoutOneCode),
            (&["forget", "now"], Failure::WordsAfterForget),
            (&["Forget"], Failure::UnknownAct(String::from("Forget"))),
        ];

        for (words, failure) in misuses {
            assert_eq!(act_of(words), Err(failure), "{words:?}");
        }
    }
}
