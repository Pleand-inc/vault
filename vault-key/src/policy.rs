use crate::escapes::bytes_behind_the_escapes;
use crate::http::{length_in, values_of, Head};
use crate::keys::{Key, Scheme};
use crate::sigv4::{self, Signer, Unsigned, HEADER_OF_THE_BODY_HASH, HEADER_OF_THE_TIME};
use std::time::SystemTime;

pub const MOST_BYTES_OF_A_SIGNED_BODY: u64 = 64 * 1024 * 1024;
const REGION_OF_R2: &str = "auto";
const ALGORITHM_AND_CREDENTIAL: &str = "AWS4-HMAC-SHA256 Credential=";
const BEARER: &str = "Bearer ";
const HEADERS_OF_ONE_CONNECTION: [&str; 11] = [
    "connection",
    "content-length",
    "expect",
    "host",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "proxy-connection",
    "te",
    "trailer",
    "upgrade",
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    NotForAProxy,
    BodyWithoutALength,
    KeysClosed,
    NotOfTheRun,
    ChunkedUpload,
    BodyTooLong,
}

impl Refusal {
    #[must_use]
    pub fn status(self) -> u16 {
        match self {
            Self::NotForAProxy | Self::ChunkedUpload => 400,
            Self::BodyWithoutALength => 411,
            Self::KeysClosed | Self::NotOfTheRun => 403,
            Self::BodyTooLong => 413,
        }
    }

    #[must_use]
    pub fn text(self) -> &'static str {
        match self {
            Self::NotForAProxy => {
                "vault-key 는 프록시가 아닙니다. 경로로 시작하는 요청만 받습니다.\n"
            }
            Self::BodyWithoutALength => {
                "본문의 길이를 알 수 없습니다. content-length 를 넣어 보내세요.\n"
            }
            Self::KeysClosed => "키가 닫혔습니다. 명령을 vault-key run 으로 다시 시작하세요.\n",
            Self::NotOfTheRun => "이 실행의 요청이 아닙니다. 토큰, host, 경로를 확인하세요.\n",
            Self::ChunkedUpload => "aws-chunked 업로드는 받지 않습니다. 본문을 한 번에 보내세요.\n",
            Self::BodyTooLong => "본문이 64 MiB 를 넘습니다. 나누어 보내세요.\n",
        }
    }
}

#[derive(Clone)]
pub struct Run {
    pub first: Key,
    pub then: Vec<Key>,
    pub current: usize,
    pub token: String,
    pub address: String,
}

impl Run {
    fn key_at(&self, index: usize) -> Option<&Key> {
        match index.checked_sub(1) {
            None => Some(&self.first),
            Some(later) => self.then.get(later),
        }
    }

    #[must_use]
    pub fn current_key(&self) -> (usize, &Key) {
        match self.key_at(self.current) {
            Some(key) => (self.current, key),
            None => (0, &self.first),
        }
    }

    #[must_use]
    pub fn keys_after(&self, index: usize) -> Vec<(usize, &Key)> {
        let count = self.then.len() + 1;
        (1..count)
            .map(|step| (index + step) % count)
            .filter_map(|later| self.key_at(later).map(|key| (later, key)))
            .collect()
    }
}

pub struct Forward {
    pub method: String,
    pub path: String,
    pub query: String,
    pub headers: Vec<(String, String)>,
    pub length: u64,
    pub body: Vec<u8>,
}

pub struct Outgoing {
    pub host: String,
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

fn header_of_the_token(scheme: Scheme) -> &'static str {
    match scheme {
        Scheme::XApiKey => "x-api-key",
        Scheme::ApikeyAndBearer => "apikey",
        Scheme::Sigv4 | Scheme::Bearer => "authorization",
    }
}

fn holds_the_token(head: &Head, run: &Run) -> bool {
    let values = values_of(&head.headers, header_of_the_token(run.first.scheme));
    let [value] = values.as_slice() else {
        return false;
    };
    match run.first.scheme {
        Scheme::XApiKey | Scheme::ApikeyAndBearer => *value == run.token,
        Scheme::Sigv4 => value
            .strip_prefix(ALGORITHM_AND_CREDENTIAL)
            .and_then(|credential| credential.split_once('/'))
            .is_some_and(|(access_key_id, _)| access_key_id == run.token),
        Scheme::Bearer => value.strip_prefix(BEARER) == Some(run.token.as_str()),
    }
}

fn names_the_run(head: &Head, run: &Run) -> bool {
    matches!(values_of(&head.headers, "host").as_slice(), [host] if *host == run.address)
}

fn climbs(path: &str) -> bool {
    path.split('/').any(|segment| {
        String::from_utf8_lossy(&bytes_behind_the_escapes(segment))
            .split(['/', '\\'])
            .any(|part| part == "." || part == "..")
    })
}

fn is_under(path: &str, path_of_the_key: &str) -> bool {
    if path_of_the_key.ends_with('/') {
        return path.starts_with(path_of_the_key);
    }
    path.strip_prefix(path_of_the_key)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

fn is_sent_on(name: &str, value: &str, run: &Run) -> bool {
    let is_replaced = matches!(
        (run.first.scheme, name),
        (Scheme::Sigv4, HEADER_OF_THE_BODY_HASH | HEADER_OF_THE_TIME)
    );
    !HEADERS_OF_ONE_CONNECTION.contains(&name)
        && name != "authorization"
        && name != header_of_the_token(run.first.scheme)
        && !value.contains(&run.token)
        && !is_replaced
}

fn refusal_of_a_signed_body(head: &Head, length: u64) -> Option<Refusal> {
    let is_chunked = values_of(&head.headers, "content-encoding")
        .iter()
        .any(|encoding| encoding.to_ascii_lowercase().contains("aws-chunked"));
    if is_chunked {
        return Some(Refusal::ChunkedUpload);
    }
    (length > MOST_BYTES_OF_A_SIGNED_BODY).then_some(Refusal::BodyTooLong)
}

fn length_of_the_body(head: &Head) -> Result<u64, Refusal> {
    let is_in_chunks = !values_of(&head.headers, "transfer-encoding").is_empty();
    let names_two_lengths = values_of(&head.headers, "content-length").len() > 1;
    if is_in_chunks || names_two_lengths {
        return Err(Refusal::BodyWithoutALength);
    }
    length_in(&head.headers)
        .map(Option::unwrap_or_default)
        .map_err(|_not_a_number| Refusal::BodyWithoutALength)
}

pub fn judge(head: &Head, run: &Run) -> Result<Forward, Refusal> {
    if head.method.eq_ignore_ascii_case("CONNECT") || !head.target.starts_with('/') {
        return Err(Refusal::NotForAProxy);
    }
    let (path, query) = head
        .target
        .split_once('?')
        .unwrap_or((head.target.as_str(), ""));
    let is_of_the_run = names_the_run(head, run)
        && holds_the_token(head, run)
        && is_under(path, &run.first.path)
        && !climbs(path);
    if !is_of_the_run {
        return Err(Refusal::NotOfTheRun);
    }
    let length = length_of_the_body(head)?;
    if run.first.scheme == Scheme::Sigv4 {
        refusal_of_a_signed_body(head, length).map_or(Ok(()), Err)?;
    }
    Ok(Forward {
        method: head.method.clone(),
        path: path.to_owned(),
        query: query.to_owned(),
        headers: head
            .headers
            .iter()
            .filter(|(name, value)| is_sent_on(name, value, run))
            .cloned()
            .collect(),
        length,
        body: Vec::new(),
    })
}

fn target_of(forward: &Forward) -> String {
    if forward.query.is_empty() {
        forward.path.clone()
    } else {
        format!("{}?{}", forward.path, forward.query)
    }
}

fn headers_of_the_value(key: &Key) -> Vec<(String, String)> {
    match key.scheme {
        Scheme::XApiKey => vec![(String::from("x-api-key"), key.value.to_string())],
        Scheme::ApikeyAndBearer => vec![
            (String::from("apikey"), key.value.to_string()),
            (
                String::from("authorization"),
                format!("{BEARER}{}", key.value.as_str()),
            ),
        ],
        Scheme::Bearer => vec![(
            String::from("authorization"),
            format!("{BEARER}{}", key.value.as_str()),
        )],
        Scheme::Sigv4 => Vec::new(),
    }
}

fn headers_of_the_signature(
    forward: &Forward,
    key: &Key,
    time: SystemTime,
) -> Result<Vec<(String, String)>, sigv4::Failure> {
    let unsigned = Unsigned {
        method: forward.method.clone(),
        host: key.host.clone(),
        path: forward.path.clone(),
        query: forward.query.clone(),
        headers: forward
            .headers
            .iter()
            .filter(|(name, _)| name == "content-type" || name.starts_with("x-amz-"))
            .cloned()
            .collect(),
        body: forward.body.clone(),
    };
    let signer = Signer {
        access_key_id: key.access_key_id.clone(),
        secret: key.value.clone(),
        region: String::from(REGION_OF_R2),
    };
    sigv4::signed_headers(&unsigned, &signer, time)
}

pub fn outgoing(
    forward: &Forward,
    key: &Key,
    time: SystemTime,
) -> Result<Outgoing, sigv4::Failure> {
    let attached = match key.scheme {
        Scheme::XApiKey | Scheme::ApikeyAndBearer | Scheme::Bearer => headers_of_the_value(key),
        Scheme::Sigv4 => headers_of_the_signature(forward, key, time)?,
    };
    let mut headers = forward.headers.clone();
    headers.extend(attached);
    Ok(Outgoing {
        host: key.host.clone(),
        method: forward.method.clone(),
        target: target_of(forward),
        headers,
        body: forward.body.clone(),
    })
}
