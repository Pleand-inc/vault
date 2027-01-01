use crate::added_keys::OpenedAddedKey;
use crate::keys::label_of;
use crate::keys_of_a_device::{HandedKey, KeyForTheRun};
use crate::login_of_a_device::{HandedLogin, LoginToFill};
use serde::{Deserialize, Serialize};
use std::fmt;
use std::iter;

pub const STARTS_OF_THE_REQUESTS_TO_TAKE: [&[u8]; 4] = [
    br#"{"ask":"take-keys","#,
    br#"{"ask":"take-login","#,
    br#"{"ask":"with-added-keys","#,
    br#"{"ask":"with-keys-of-the-run","#,
];

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct Names {
    pub name: String,
    pub then: Vec<String>,
    pub environment: Option<String>,
}

impl Names {
    pub fn each(&self) -> impl Iterator<Item = &String> {
        iter::once(&self.name).chain(&self.then)
    }

    #[must_use]
    pub fn label_of_the_first(&self) -> String {
        label_of(&self.name, self.environment.as_deref())
    }
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Act {
    Run,
    Stand,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(tag = "ask", rename_all = "kebab-case")]
pub enum Ask {
    Open {
        name: String,
    },
    Run {
        name: String,
    },
    RunOfKeys {
        name: String,
        then: Vec<String>,
    },
    Stand {
        name: String,
        then: Vec<String>,
        port: u16,
        token: String,
    },
    State,
    OpenFor {
        act: Act,
        names: Names,
        program: Option<String>,
    },
    RunOfNames {
        names: Names,
        program: Option<String>,
    },
    StandOfNames {
        names: Names,
        port: u16,
        token: String,
    },
    EndRun {
        status: Option<u8>,
    },
    StateOfKeys,
    TakeKeys {
        keys: Vec<HandedKey>,
    },
    RunWithoutAPerson {
        names: Names,
        program: Option<String>,
    },
    StateOfEachKey,
    TakeLogin(HandedLogin),
    GiveLogin {
        page: String,
    },
    Close,
    WithAddedKeys {
        keys: Vec<OpenedAddedKey>,
        wrapped: Box<Ask>,
    },
    WithKeysOfTheRun {
        keys: Vec<KeyForTheRun>,
        wrapped: Box<Ask>,
    },
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(tag = "why", rename_all = "kebab-case")]
pub enum Why {
    NotEnrolled,
    PresenceRefused,
    PresenceStale,
    WindowOutOfRange {
        message: String,
    },
    NoKey {
        name: String,
    },
    NoKeyForTheEnvironment {
        name: String,
        environment: Option<String>,
        environments: Vec<String>,
        has_one_without: bool,
    },
    TwoKeys {
        name: String,
    },
    NamedTwice {
        name: String,
    },
    KeysDiffer {
        name: String,
    },
    KeysNotOpen,
    NewCodeNeeded {
        name: String,
    },
    AskedKeyAtAStandingAddress {
        name: String,
    },
    NotRecorded {
        message: String,
    },
    Trouble {
        message: String,
    },
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(tag = "asked", rename_all = "kebab-case")]
pub enum AskedKeys {
    OpenUntil { unix_time: u64 },
    Closed,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct Window {
    pub unix_time: u64,
    pub asked_keys: Option<AskedKeys>,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct OpenKey {
    pub name: String,
    pub environment: Option<String>,
    pub unix_time: u64,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct GroupOfOpenKeys {
    pub keys: Vec<OpenKey>,
    pub is_whole: bool,
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct OpenKeysOfTheVault {
    pub usual: GroupOfOpenKeys,
    pub asked: GroupOfOpenKeys,
}

impl OpenKeysOfTheVault {
    #[must_use]
    pub fn are_none(&self) -> bool {
        self.usual.keys.is_empty() && self.asked.keys.is_empty()
    }
}

#[derive(Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(tag = "answer", rename_all = "kebab-case")]
pub enum Answer {
    Opened,
    Run {
        address: String,
        token: String,
    },
    OpenUntil {
        unix_time: u64,
    },
    KeysOpenUntil {
        unix_time: u64,
        asked_keys: Option<AskedKeys>,
    },
    StateOfEachKey {
        window: Option<Window>,
        #[serde(default)]
        keys_with_their_own_ends: Option<Box<OpenKeysOfTheVault>>,
        keys_of_devices: Vec<OpenKey>,
        #[serde(default)]
        holds_a_login: bool,
        #[serde(default)]
        serves_a_run_with_its_own_keys: bool,
    },
    NeedsAPerson {
        names: Vec<String>,
    },
    LoginHeld,
    LoginNotTaken,
    Login(LoginToFill),
    NoLoginHeld,
    NotOpen,
    EndRecorded,
    EndNotRecorded {
        message: String,
    },
    Closed,
    Unknown,
    Refused {
        why: Why,
    },
}

impl Why {
    #[must_use]
    pub fn for_an_older_program(self) -> Self {
        match self {
            Self::NotEnrolled
            | Self::PresenceRefused
            | Self::PresenceStale
            | Self::WindowOutOfRange { .. }
            | Self::NoKey { .. }
            | Self::TwoKeys { .. }
            | Self::NamedTwice { .. }
            | Self::KeysDiffer { .. }
            | Self::KeysNotOpen
            | Self::Trouble { .. } => self,
            Self::NoKeyForTheEnvironment { .. }
            | Self::NewCodeNeeded { .. }
            | Self::AskedKeyAtAStandingAddress { .. }
            | Self::NotRecorded { .. } => Self::Trouble {
                message: self.to_string().trim_end_matches('.').to_owned(),
            },
        }
    }
}

fn environments_that_the_name_has(
    name: &str,
    environments: &[String],
    has_one_without: bool,
) -> String {
    let listed = environments.join(", ");
    if environments.is_empty() {
        format!("열린 {name} 키에는 환경이 없습니다")
    } else if has_one_without {
        format!("열린 {name} 키의 환경은 {listed} 이고, 환경이 없는 키도 있습니다")
    } else {
        format!("열린 {name} 키의 환경은 {listed} 입니다")
    }
}

impl fmt::Display for Why {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotEnrolled => formatter.write_str(
                "이 Mac 은 이 금고에 등록되지 않았습니다. 터미널에서 vault key enroll 을 실행하세요.",
            ),
            Self::PresenceRefused => formatter.write_str(
                "키를 열지 못했습니다. 인증이 취소됐습니다. 다시 실행해 인증하세요.",
            ),
            Self::PresenceStale => formatter.write_str(
                "인증 파일로 금고가 열리지 않습니다. 터미널에서 vault key enroll 을 다시 실행하세요.",
            ),
            Self::WindowOutOfRange { message } | Self::NotRecorded { message } => {
                write!(formatter, "{message}.")
            }
            Self::NoKey { name } => write!(
                formatter,
                "{name} 키가 열린 키 가운데 없습니다. 금고에 방금 넣었다면 vault key lock 을 실행한 뒤 다시 시도하세요."
            ),
            Self::NoKeyForTheEnvironment {
                name,
                environment,
                environments,
                has_one_without,
            } => {
                let missing = match environment {
                    Some(environment) => format!("{environment} 환경의 {name} 키가 없습니다"),
                    None => format!(
                        "환경이 없는 {name} 키가 없습니다. --environment 뒤에 환경을 적으세요"
                    ),
                };
                let of_the_name =
                    environments_that_the_name_has(name, environments, *has_one_without);
                write!(
                    formatter,
                    "{missing}. {of_the_name}. 금고에 방금 넣었다면 vault key lock 을 실행한 뒤 다시 시도하세요."
                )
            }
            Self::TwoKeys { name } => write!(
                formatter,
                "{name} 이름의 키가 둘입니다. vault 에서 하나의 이름을 바꾸세요."
            ),
            Self::NamedTwice { name } => write!(
                formatter,
                "{name} 키를 두 번 적었습니다. 한 실행에 한 키는 한 번만 적습니다."
            ),
            Self::KeysDiffer { name } => write!(
                formatter,
                "{name} 키의 주소나 방식이 첫 키와 다릅니다. 한 실행의 키는 주소 하나와 방식 하나를 씁니다."
            ),
            Self::KeysNotOpen => {
                formatter.write_str("키가 열려 있지 않습니다. 명령을 다시 실행하세요.")
            }
            Self::NewCodeNeeded { name } => write!(
                formatter,
                "코드로 연 뒤 {name} 키를 쓸 수 있는 시간이 끝났습니다. 인증 앱의 새 코드로 키를 다시 여세요."
            ),
            Self::AskedKeyAtAStandingAddress { name } => write!(
                formatter,
                "{name} 키는 중요한 키라서 고정 주소로 쓰지 못합니다. vault key run 으로 쓰세요."
            ),
            Self::Trouble { message } => write!(formatter, "키를 열지 못했습니다. {message}."),
        }
    }
}
