use crate::client::{self, Answer, Client, Header};
use std::fmt;

const HEADER_OF_THE_IDENTIFIER: &str = "CF-Access-Client-Id";
const HEADER_OF_THE_SECRET: &str = "CF-Access-Client-Secret";
const HEADER_OF_A_CHECK_FOR_BOTS: &str = "cf-mitigated";
const CHECK_FOR_BOTS: &str = "challenge";
const HOST_OF_THE_SIGN_IN: &str = "cloudflareaccess.com";

#[derive(Debug)]
pub enum Failure {
    Request(client::Failure),
    CheckForBots(String),
    Refused(String),
    SentElsewhere {
        address: String,
        status: u16,
        to: String,
    },
    AnotherStatus {
        address: String,
        status: u16,
    },
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Request(cause) => cause.fmt(formatter),
            Self::CheckForBots(folder) => write!(
                formatter,
                "업데이트 저장소({folder})의 Cloudflare 봇 확인에 막혔습니다. 잠시 뒤 다시 확인하세요. 계속되면 관리자에게 알려 주세요 (그 주소의 봇 차단 설정)"
            ),
            Self::Refused(folder) => write!(
                formatter,
                "업데이트 저장소({folder})가 접근을 막았습니다. 인증 토큰이 없거나 틀렸거나 만료되었습니다. 설치 파일로 새 버전을 한 번 설치하거나, 관리자에게 받은 토큰을 넣으세요: vault update-source --token"
            ),
            Self::SentElsewhere {
                address,
                status,
                to,
            } => write!(
                formatter,
                "{address}: HTTP {status} (다른 주소로 넘김: {to}) — 업데이트 출처는 넘기지 않고 파일을 바로 주는 주소여야 합니다"
            ),
            Self::AnotherStatus { address, status } => {
                write!(formatter, "{address}: HTTP {status}")
            }
        }
    }
}

fn identifier_and_secret_in(token: &str) -> Option<(&str, &str)> {
    token
        .trim()
        .split_once(':')
        .filter(|(identifier, secret)| !identifier.is_empty() && !secret.is_empty())
}

#[must_use]
pub fn is_a_token_of_a_folder(token: &str) -> bool {
    identifier_and_secret_in(token).is_some()
}

fn headers_with(token: &str) -> Vec<Header> {
    identifier_and_secret_in(token).map_or_else(Vec::new, |(identifier, secret)| {
        vec![
            (HEADER_OF_THE_IDENTIFIER, identifier.to_owned()),
            (HEADER_OF_THE_SECRET, secret.to_owned()),
        ]
    })
}

pub struct Folder {
    pub address: String,
    pub token: String,
}

impl Folder {
    pub fn answer_with(&self, client: &Client, name: &str) -> Result<Answer, Failure> {
        let address = format!("{}{name}", self.address);
        let answer = client
            .get(&address, &headers_with(&self.token))
            .map_err(Failure::Request)?;
        let status = answer.status;
        let to = answer.header("location");
        if status == 200 {
            Ok(answer)
        } else if answer.header(HEADER_OF_A_CHECK_FOR_BOTS) == CHECK_FOR_BOTS {
            Err(Failure::CheckForBots(self.address.clone()))
        } else if matches!(status, 401 | 403)
            || (answer.sends_elsewhere() && to.contains(HOST_OF_THE_SIGN_IN))
        {
            Err(Failure::Refused(self.address.clone()))
        } else if answer.sends_elsewhere() {
            Err(Failure::SentElsewhere {
                address,
                status,
                to: to.to_owned(),
            })
        } else {
            Err(Failure::AnotherStatus { address, status })
        }
    }
}
