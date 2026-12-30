use crate::command_line::OptionOfAKey;
use crate::site;
use std::fmt;
use vault_file::asked_keys::KeyType;
use vault_file::keys::{Scheme, MOST_CHARACTERS_OF_AN_ENVIRONMENT};

pub const WORD_OF_NO_TYPE: &str = "none";
const FORM_OF_THE_ADDRESS_OF_A_KEY: &str =
    "--url 에 https:// 로 시작하고 호스트를 적은 주소를 주세요 (예: https://api.example.com/v1/).";

#[derive(Debug)]
pub enum Refusal {
    NoNameOfALogin,
    NoNameOfAKey,
    NoNameToRemove,
    OptionOfAKeyAtANewLogin(OptionOfAKey),
    OptionOfAKeyAtARemoval {
        option: OptionOfAKey,
        command: String,
    },
    Site(site::Failure),
    IsAKeyToChange {
        name: String,
        commands: String,
    },
    IsAKeyToRemove {
        name: String,
        commands: String,
    },
    IsALogin {
        name: String,
        command: String,
    },
    NotAScheme(String),
    NoAddressOfAKey,
    NotAnAddressOfAKey(String),
    NotAnEnvironment(String),
    MoreThanOneLevel,
    NotAType(String),
    TypeBesideMaker,
    TypeOfAMaker {
        label: String,
    },
    NoAccessKeyId,
    TwoKeys {
        label: String,
    },
    HasAPasskey {
        name: String,
    },
    GotAPasskey {
        label: String,
    },
    WentMeanwhile {
        label: String,
    },
    NoEntry(String),
    NoKey(String),
    NoKeyOfTheEnvironment(String, KeysToPick),
    NoKeyWithoutAnEnvironment(KeysToPick),
}

#[derive(Debug)]
pub struct KeysToPick {
    pub name: String,
    pub options: String,
}

fn subject_of(option: OptionOfAKey) -> &'static str {
    match option {
        OptionOfAKey::Scheme => "방식은",
        OptionOfAKey::Environment => "환경은",
        OptionOfAKey::Type => "종류는",
        OptionOfAKey::Level => "단계는",
    }
}

fn words_of_the_types_with_their_names() -> String {
    KeyType::EACH
        .map(|key_type| format!("{}({})", key_type.word(), key_type.name()))
        .join(", ")
}

impl fmt::Display for Refusal {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoNameOfALogin => formatter.write_str("이름을 주세요: vault login add <이름>"),
            Self::NoNameOfAKey => formatter.write_str(
                "이름을 주세요: vault key add <이름> --vault --scheme <방식> --url <주소>",
            ),
            Self::NoNameToRemove => formatter.write_str("항목 이름을 주세요."),
            Self::OptionOfAKeyAtANewLogin(option) => write!(
                formatter,
                "{} 키에만 있습니다. 키는 vault key add --vault 로 넣으세요.",
                subject_of(*option)
            ),
            Self::OptionOfAKeyAtARemoval { option, command } => write!(
                formatter,
                "{} 키에만 있습니다. 키를 지우려면 이렇게 실행하세요: {command}",
                subject_of(*option)
            ),
            Self::Site(cause) => cause.fmt(formatter),
            Self::IsAKeyToChange { name, commands } => write!(
                formatter,
                "{name:?} 은 키입니다. 값을 바꾸려면 이렇게 실행하세요: {commands}"
            ),
            Self::IsAKeyToRemove { name, commands } => write!(
                formatter,
                "{name:?} 은 키입니다. 지우려면 이렇게 실행하세요: {commands}"
            ),
            Self::IsALogin { name, command } => write!(
                formatter,
                "{name:?} 은 로그인입니다. 지우려면 이렇게 실행하세요: {command}"
            ),
            Self::NotAScheme(written) => write!(
                formatter,
                "{written:?} 는 키의 방식이 아닙니다. --scheme 에 {} 중 하나를 주세요.",
                Scheme::EACH.map(Scheme::name).join(", ")
            ),
            Self::NoAddressOfAKey => write!(
                formatter,
                "키에는 주소가 필요합니다. {FORM_OF_THE_ADDRESS_OF_A_KEY}"
            ),
            Self::NotAnAddressOfAKey(written) => write!(
                formatter,
                "{written:?} 는 키의 주소가 될 수 없습니다. {FORM_OF_THE_ADDRESS_OF_A_KEY}"
            ),
            Self::NotAnEnvironment(written) => write!(
                formatter,
                "{written:?} 는 환경이 될 수 없습니다. --environment 에는 영어 소문자, 숫자, 하이픈(-)으로 1자에서 {MOST_CHARACTERS_OF_AN_ENVIRONMENT}자까지 적으세요."
            ),
            Self::MoreThanOneLevel => formatter
                .write_str("--asked, --open, --maker 는 함께 쓸 수 없습니다. 하나만 주세요."),
            Self::NotAType(written) => write!(
                formatter,
                "{written:?} 는 키의 종류가 아닙니다. --type 에 {}, {WORD_OF_NO_TYPE}(없음) 중 하나를 주세요.",
                words_of_the_types_with_their_names()
            ),
            Self::TypeBesideMaker => formatter.write_str(
                "--type 과 --maker 는 함께 쓸 수 없습니다. 발급용 키에는 종류가 없습니다.",
            ),
            Self::TypeOfAMaker { label } => write!(
                formatter,
                "{label} 은 발급용 키라서 종류가 없습니다. 종류를 주려면 먼저 --type 없이 --asked 나 --open 으로 바꾸세요."
            ),
            Self::NoAccessKeyId => {
                formatter.write_str("sigv4 키에는 액세스 키 ID 가 필요합니다.")
            }
            Self::TwoKeys { label } => write!(
                formatter,
                "{label} 이름의 키가 둘입니다. 확장에서 하나를 지운 뒤 다시 실행하세요."
            ),
            Self::HasAPasskey { name } => write!(
                formatter,
                "{name:?} 항목에는 패스키가 있어 키로 바꿀 수 없습니다. 키에는 다른 이름을 쓰세요."
            ),
            Self::GotAPasskey { label } => write!(
                formatter,
                "그 사이 {label} 항목에 패스키가 생겼습니다. 다시 실행하세요."
            ),
            Self::WentMeanwhile { label } => write!(
                formatter,
                "그 사이 {label} 항목이 없어졌습니다. 다시 실행하세요."
            ),
            Self::NoEntry(name) => write!(formatter, "{name:?} 항목이 없습니다."),
            Self::NoKey(name) => write!(formatter, "{name:?} 이름의 키가 없습니다."),
            Self::NoKeyOfTheEnvironment(environment, KeysToPick { name, options }) => write!(
                formatter,
                "{name:?} 에는 {environment} 환경의 키가 없습니다. 지울 키를 고르세요: {options}"
            ),
            Self::NoKeyWithoutAnEnvironment(KeysToPick { name, options }) => write!(
                formatter,
                "{name:?} 에는 환경이 없는 키가 없습니다. 지울 키를 고르세요: {options}"
            ),
        }
    }
}
