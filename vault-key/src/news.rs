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
        keys: String,
    },
    LoginWaitsForItsTurn,
    LoginWaitsForAnApproval,
    ServerNotReached,
    ConnectionEnded,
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

impl fmt::Display for News {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::KeysClosedByTheUpdate => {
                formatter.write_str("vault-key 가 업데이트되어 열려 있던 키를 닫았습니다.")
            }
            Self::EndNotRecorded { message } => {
                write!(formatter, "실행의 끝을 기록하지 못했습니다. {message}.")
            }
            Self::WaitsForAnotherRun => formatter.write_str(
                "이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.",
            ),
            Self::WaitsForAnApproval { keys } => write!(
                formatter,
                "{keys}의 승인을 기다립니다. 금고가 열린 기기의 Chrome 확장에서 10분 안에 승인하세요."
            ),
            Self::LoginWaitsForItsTurn => {
                formatter.write_str(r#"{"event":"login-waits-for-its-turn"}"#)
            }
            Self::LoginWaitsForAnApproval => {
                formatter.write_str(r#"{"event":"login-waits-for-an-approval"}"#)
            }
            Self::ServerNotReached => formatter.write_str(
                "승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.",
            ),
            Self::ConnectionEnded => formatter.write_str(
                "이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.",
            ),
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
