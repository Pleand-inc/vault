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
