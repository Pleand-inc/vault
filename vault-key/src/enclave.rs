use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::fmt;
use std::fs;
use std::io::{self, Write};
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Output, Stdio};
use zeroize::Zeroizing;

const STATUS_OF_A_REFUSAL: i32 = 3;
const STATUS_OF_A_LOCKED_SCREEN: i32 = 5;
const BYTES_OF_THE_KEY_OF_THE_SECRET: usize = 32;
const PURPOSE_OF_THE_KEY_OF_THE_SECRET: &[u8] = b"vault-key";
const MESSAGE_OF_THE_SECRET: &[u8] = b"presence";

#[derive(Debug)]
pub enum Failure {
    Refused,
    HelperNotStarted(io::Error),
    HelperNotAsked(io::Error),
    HelperNotWaitedFor(io::Error),
    HelperFailed(String),
    ScreenLocked(String),
    CiphertextNotOpened,
    AskNotWritten(serde_json::Error),
    AnswerNotRead(serde_json::Error),
    AnswerNotBase64(base64::DecodeError),
    KeyOfTheSecretNotDerived(hkdf::InvalidLength),
    KeyOfTheSecretNotTaken(hmac::digest::InvalidLength),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Refused => formatter.write_str("인증을 받지 못했습니다"),
            Self::HelperNotStarted(cause) => {
                write!(formatter, "인증 도우미를 시작하지 못했습니다: {cause}")
            }
            Self::HelperNotAsked(cause) => {
                write!(formatter, "인증 도우미에 요청을 쓰지 못했습니다: {cause}")
            }
            Self::HelperNotWaitedFor(cause) => {
                write!(
                    formatter,
                    "인증 도우미가 끝나기를 기다리지 못했습니다: {cause}"
                )
            }
            Self::HelperFailed(message) => {
                write!(formatter, "인증 도우미가 실패했습니다: {message}")
            }
            Self::ScreenLocked(message) => {
                write!(
                    formatter,
                    "이 Mac 의 화면이 잠겨 있어 키를 쓰지 못했습니다: {message}"
                )
            }
            Self::CiphertextNotOpened => {
                formatter.write_str("암호문이 이 Mac 의 키로 열리지 않습니다")
            }
            Self::AskNotWritten(cause) => {
                write!(
                    formatter,
                    "인증 도우미에 보낼 요청을 만들지 못했습니다: {cause}"
                )
            }
            Self::AnswerNotRead(cause) => {
                write!(formatter, "인증 도우미의 답을 읽지 못했습니다: {cause}")
            }
            Self::AnswerNotBase64(cause) => {
                write!(formatter, "인증 도우미의 답이 base64 가 아닙니다: {cause}")
            }
            Self::KeyOfTheSecretNotDerived(cause) => {
                write!(
                    formatter,
                    "두 키가 합의한 값에서 키를 만들지 못했습니다: {cause}"
                )
            }
            Self::KeyOfTheSecretNotTaken(cause) => {
                write!(
                    formatter,
                    "합의한 값에서 만든 키를 쓰지 못했습니다: {cause}"
                )
            }
        }
    }
}

pub fn secret_from_what_two_keys_agree_on(agreed: &[u8]) -> Result<Zeroizing<Vec<u8>>, Failure> {
    let mut key = Zeroizing::new([0_u8; BYTES_OF_THE_KEY_OF_THE_SECRET]);
    Hkdf::<Sha256>::new(Some(&[]), agreed)
        .expand(PURPOSE_OF_THE_KEY_OF_THE_SECRET, key.as_mut_slice())
        .map_err(Failure::KeyOfTheSecretNotDerived)?;
    let mut mac =
        Hmac::<Sha256>::new_from_slice(key.as_slice()).map_err(Failure::KeyOfTheSecretNotTaken)?;
    mac.update(MESSAGE_OF_THE_SECRET);
    Ok(Zeroizing::new(mac.finalize().into_bytes().to_vec()))
}

pub struct EnclaveKey {
    pub handle: Vec<u8>,
    pub public_key: Vec<u8>,
}

pub struct Agreement {
    pub handle: Vec<u8>,
    pub public_key_of_the_peer: Vec<u8>,
    pub reason: String,
}

pub trait Enclave {
    fn new_key(&self) -> Result<EnclaveKey, Failure>;
    fn shared_secret(&self, agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, Failure>;
}

#[derive(Clone)]
pub struct HelperProgram {
    pub program: PathBuf,
    pub words: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AskToAgree {
    key: String,
    public_key_of_the_peer: String,
    reason: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AnswerWithAKey {
    key: String,
    public_key: String,
}

#[derive(Deserialize)]
struct AnswerWithASecret {
    secret: Zeroizing<String>,
}

pub(crate) fn output_of_a_success(output: Output) -> Result<Vec<u8>, Failure> {
    if output.status.success() {
        return Ok(output.stdout);
    }
    if output.status.code() == Some(STATUS_OF_A_REFUSAL) {
        return Err(Failure::Refused);
    }
    let said = String::from_utf8_lossy(&output.stderr).trim().to_owned();
    if output.status.code() == Some(STATUS_OF_A_LOCKED_SCREEN) {
        return Err(Failure::ScreenLocked(said));
    }
    if said.is_empty() {
        return Err(Failure::HelperFailed(format!(
            "이유를 말하지 않고 끝났습니다 ({}). vault 를 다시 설치하세요",
            output.status
        )));
    }
    Err(Failure::HelperFailed(said))
}

impl HelperProgram {
    pub(crate) fn output_of(&self, act: &str, input: &[u8]) -> Result<Vec<u8>, Failure> {
        output_of_a_success(self.asked(act, input)?)
    }

    fn started_for(&self, act: &str) -> io::Result<Child> {
        Command::new(fs::canonicalize(&self.program)?)
            .arg0(&self.program)
            .args(&self.words)
            .arg(act)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
    }

    pub(crate) fn asked(&self, act: &str, input: &[u8]) -> Result<Output, Failure> {
        let mut helper = self.started_for(act).map_err(Failure::HelperNotStarted)?;
        if let Some(mut stdin) = helper.stdin.take() {
            stdin.write_all(input).map_err(Failure::HelperNotAsked)?;
        }
        helper
            .wait_with_output()
            .map_err(Failure::HelperNotWaitedFor)
    }
}

impl Enclave for HelperProgram {
    fn new_key(&self) -> Result<EnclaveKey, Failure> {
        let output = self.output_of("make", &[])?;
        let answer: AnswerWithAKey =
            serde_json::from_slice(&output).map_err(Failure::AnswerNotRead)?;
        Ok(EnclaveKey {
            handle: STANDARD
                .decode(answer.key)
                .map_err(Failure::AnswerNotBase64)?,
            public_key: STANDARD
                .decode(answer.public_key)
                .map_err(Failure::AnswerNotBase64)?,
        })
    }

    fn shared_secret(&self, agreement: &Agreement) -> Result<Zeroizing<Vec<u8>>, Failure> {
        let ask = AskToAgree {
            key: STANDARD.encode(&agreement.handle),
            public_key_of_the_peer: STANDARD.encode(&agreement.public_key_of_the_peer),
            reason: agreement.reason.clone(),
        };
        let input = serde_json::to_vec(&ask).map_err(Failure::AskNotWritten)?;
        let output = Zeroizing::new(self.output_of("agree", &input)?);
        let answer: AnswerWithASecret =
            serde_json::from_slice(&output).map_err(Failure::AnswerNotRead)?;
        STANDARD
            .decode(answer.secret.as_bytes())
            .map(Zeroizing::new)
            .map_err(Failure::AnswerNotBase64)
    }
}
