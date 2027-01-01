use crate::client;
use crate::relay;
use std::fmt;
use std::io;
use std::time::Duration;

pub enum News {
    KeysClosedByTheUpdate,
    EndNotRecorded {
        message: String,
    },
    WaitsForAnotherRun,
    WaitsForAnApproval {
        account: Option<String>,
        keys: String,
    },
    LoginWaitsForItsTurn,
    LoginWaitsForAnApproval,
    ServerNotReached {
        account: Option<String>,
    },
    KeptKeysUsed {
        account: Option<String>,
        keys: String,
    },
    ConnectionEnded {
        account: Option<String>,
        asks_at_the_mac: bool,
    },
    KeyHandedOver {
        key: String,
    },
    KeptKeysNamed {
        account: Option<String>,
    },
    AllowedKeysNotSeen,
    RunNotRecorded {
        message: String,
    },
    Stands {
        address: String,
    },
    KeysClosed {
        cause: Option<io::Error>,
    },
    AskingAgain {
        failure: client::Failure,
        after: Duration,
    },
    NotPassed {
        failure: relay::Failure,
    },
}

#[must_use]
pub fn start_of_a_line_about(account: Option<&str>) -> String {
    account.map_or_default(|address| format!("{address} 계정: "))
}

const fn sentence_of_an_ended_connection(asks_at_the_mac: bool) -> &'static str {
    if asks_at_the_mac {
        "이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다."
    } else {
        "이 Mac의 명령 연결이 끊겼습니다."
    }
}

impl fmt::Display for News {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::KeysClosedByTheUpdate => {
                formatter.write_str("vault 가 업데이트되어 열려 있던 키를 닫았습니다.")
            }
            Self::EndNotRecorded { message } => {
                write!(formatter, "실행의 끝을 기록하지 못했습니다. {message}.")
            }
            Self::WaitsForAnotherRun => formatter.write_str(
                "이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.",
            ),
            Self::WaitsForAnApproval { account, keys } => write!(
                formatter,
                "{}{keys}의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.",
                start_of_a_line_about(account.as_deref())
            ),
            Self::LoginWaitsForItsTurn => {
                formatter.write_str(r#"{"event":"login-waits-for-its-turn"}"#)
            }
            Self::LoginWaitsForAnApproval => {
                formatter.write_str(r#"{"event":"login-waits-for-an-approval"}"#)
            }
            Self::ServerNotReached { account } => write!(
                formatter,
                "{}승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.",
                start_of_a_line_about(account.as_deref())
            ),
            Self::KeptKeysUsed { account, keys } => write!(
                formatter,
                "{}서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: {keys}",
                start_of_a_line_about(account.as_deref())
            ),
            Self::ConnectionEnded {
                account,
                asks_at_the_mac,
            } => write!(
                formatter,
                "{}{} 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.",
                start_of_a_line_about(account.as_deref()),
                sentence_of_an_ended_connection(*asks_at_the_mac)
            ),
            Self::KeyHandedOver { key } => write!(
                formatter,
                "{key} 키는 이제 금고에 있습니다. 이 Mac 에 넣어 둔 것은 뺐습니다."
            ),
            Self::KeptKeysNamed { account } => write!(
                formatter,
                "{}서버에 연결하지 못해, 금고에서 허용한 키는 이 Mac에 보관한 것만 보입니다.",
                start_of_a_line_about(account.as_deref())
            ),
            Self::AllowedKeysNotSeen => formatter
                .write_str("화면이 잠겨 있어 금고에서 허용한 키를 확인하지 못했습니다."),
            Self::RunNotRecorded { message } => {
                write!(formatter, "실행을 기록하지 못했습니다. {message}.")
            }
            Self::Stands { address } => {
                write!(
                    formatter,
                    "고정 주소 {address} 에서 받습니다. Ctrl-C 로 끝냅니다."
                )
            }
            Self::KeysClosed { cause: None } => {
                formatter.write_str("키가 닫혔습니다. 다시 엽니다.")
            }
            Self::KeysClosed { cause: Some(cause) } => {
                write!(formatter, "키가 닫혔습니다({cause}). 다시 엽니다.")
            }
            Self::AskingAgain { failure, after } => {
                write!(
                    formatter,
                    "{failure}\n{}초 뒤에 다시 엽니다.",
                    after.as_secs()
                )
            }
            Self::NotPassed { failure } => write!(formatter, "{failure}."),
        }
    }
}
