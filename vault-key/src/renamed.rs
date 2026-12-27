use crate::acts_on_keys::ActOnKeys;
use std::fmt;

const SEPARATOR: &str = "--";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OldOption {
    In,
    Key,
}

impl OldOption {
    const EACH: [Self; 2] = [Self::In, Self::Key];

    fn word(self) -> &'static str {
        match self {
            Self::In => "--in",
            Self::Key => "--key",
        }
    }

    fn line(self) -> &'static str {
        match self {
            Self::In => "--in 은 --environment 로 바뀌었습니다",
            Self::Key => "--key 는 --scheme 으로 바뀌었습니다",
        }
    }

    fn is_given_by(self, word: &str) -> bool {
        word.strip_prefix(self.word())
            .is_some_and(|rest| rest.is_empty() || rest.starts_with('='))
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Renamed {
    Act(ActOnKeys),
    Options(Vec<OldOption>),
}

impl fmt::Display for Renamed {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Act(act) => write!(
                formatter,
                "vault-key {} 는 vault key {} 로 바뀌었습니다",
                act.old_word(),
                act.word()
            ),
            Self::Options(options) => {
                let lines: Vec<&str> = options.iter().map(|option| option.line()).collect();
                formatter.write_str(&lines.join("\n"))
            }
        }
    }
}

pub fn without_an_old_option(words: &[String]) -> Result<&[String], Renamed> {
    let old: Vec<OldOption> = OldOption::EACH
        .into_iter()
        .filter(|option| {
            words
                .iter()
                .take_while(|word| *word != SEPARATOR)
                .any(|word| option.is_given_by(word))
        })
        .collect();
    if old.is_empty() {
        Ok(words)
    } else {
        Err(Renamed::Options(old))
    }
}
