use crate::connection::KeyOfTheQuestions;
use crate::record;
use crate::sealed;
use ::vault_file::sealed::IV_BYTES;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::time::SystemTime;

const VERSION_OF_THE_LAYOUT: u8 = 1;
const NAME_OF_A_QUESTION: &str = "pleand-vault/approval/question/v1";
const MOST_BYTES: usize = 4096;
const BYTES_OF_THE_TAG: usize = 16;
const BYTES_OF_THE_NONCE: usize = 16;
const BYTES_AROUND_THE_CIPHERTEXT: usize = 1 + IV_BYTES + BYTES_OF_THE_TAG;

#[derive(Debug)]
pub enum Failure {
    TimeNotWritten(record::Failure),
    NotWrittenAsJson(serde_json::Error),
    NotSealed(sealed::Failure),
    NotBase64(base64::DecodeError),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TimeNotWritten(cause) => write!(formatter, "{cause}"),
            Self::NotWrittenAsJson(cause) => {
                write!(formatter, "승인을 청하는 글을 만들지 못했습니다: {cause}")
            }
            Self::NotSealed(cause) => {
                write!(formatter, "승인을 청하는 글을 잠그지 못했습니다: {cause}")
            }
            Self::NotBase64(cause) => {
                write!(formatter, "잠근 글이 base64 가 아닙니다: {cause}")
            }
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
pub struct NamedKey {
    pub name: String,
    pub environment: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeysThatAreAsked {
    pub program: String,
    pub key_minutes: u64,
    pub asked_minutes: u64,
    pub takes_opens_for: bool,
    pub keys: Vec<NamedKey>,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename = "login")]
pub struct LoginThatIsAsked {
    pub page: String,
    pub minutes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Plaintext<What> {
    nonce: String,
    asked_at: String,
    #[serde(flatten)]
    what: What,
}

fn plaintext_of(
    what: &impl Serialize,
    nonce: [u8; BYTES_OF_THE_NONCE],
    now: SystemTime,
) -> Result<Vec<u8>, Failure> {
    serde_json::to_vec(&Plaintext {
        nonce: URL_SAFE_NO_PAD.encode(nonce),
        asked_at: record::utc_of(now).map_err(Failure::TimeNotWritten)?,
        what,
    })
    .map_err(Failure::NotWrittenAsJson)
}

impl KeysThatAreAsked {
    pub fn fit(&self, now: SystemTime) -> Result<bool, Failure> {
        let plaintext = plaintext_of(self, [0; BYTES_OF_THE_NONCE], now)?;
        Ok(plaintext.len() + BYTES_AROUND_THE_CIPHERTEXT <= MOST_BYTES)
    }
}

pub fn sealed_with(
    key: &KeyOfTheQuestions,
    what: &impl Serialize,
    now: SystemTime,
) -> Result<Vec<u8>, Failure> {
    let nonce = sealed::random_bytes().map_err(Failure::NotSealed)?;
    let asked_by = [NAME_OF_A_QUESTION, &key.person, &key.device].join("\n");
    let sealed = sealed::seal(&key.bytes, &plaintext_of(what, nonce, now)?, &asked_by)
        .map_err(Failure::NotSealed)?;
    let mut question = vec![VERSION_OF_THE_LAYOUT];
    for part in [&sealed.iv, &sealed.ct] {
        question.extend(STANDARD.decode(part).map_err(Failure::NotBase64)?);
    }
    Ok(question)
}
