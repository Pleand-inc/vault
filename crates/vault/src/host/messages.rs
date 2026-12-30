use super::commands_of_the_mac::CommandsOfTheMac;
use super::further_files::FurtherFiles;
use super::login_of_another_device::Login;
use super::sending::Peer;
use super::Failure;
use serde::Serialize;
use serde_json::value::RawValue;
use std::borrow::Cow;
use std::io::{Read, Write};
use std::sync::mpsc::Receiver;
use vault_update::updates::Status;

const LONGEST_REQUEST: u32 = 16 << 20;
const LONGEST_ANSWER: usize = 1 << 20;
const BYTES_OF_A_LENGTH: u64 = 4;

#[derive(Default, Serialize)]
pub struct Message {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<Box<RawValue>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub event: Option<&'static str>,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<Cow<'static, str>>,
    #[serde(rename = "message", skip_serializing_if = "Option::is_none")]
    pub explanation: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vault: Option<Box<RawValue>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub revision: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location: Option<String>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub further_files: Option<FurtherFiles>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub version: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub build: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub update: Option<Status>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub port: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub addr: Option<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub addrs: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub peers: Option<Vec<Peer>>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub commands: Option<CommandsOfTheMac>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub login: Option<Login>,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub data: String,
}

impl Message {
    pub fn success() -> Self {
        Self {
            ok: true,
            ..Self::default()
        }
    }

    pub fn event(event: &'static str) -> Self {
        Self {
            event: Some(event),
            ..Self::success()
        }
    }

    pub fn failure(error: impl Into<Cow<'static, str>>, explanation: impl Into<String>) -> Self {
        Self {
            error: Some(error.into()),
            explanation: Some(explanation.into()),
            ..Self::default()
        }
    }

    pub fn bad_request() -> Self {
        Self::failure("bad-request", "요청의 형식이 달라요")
    }

    fn text(&self) -> Result<String, Failure> {
        serde_json::to_string(self).map_err(Failure::NotJson)
    }

    fn text_that_chrome_takes(self) -> Result<String, Failure> {
        let text = self.text()?;
        if text.len() <= LONGEST_ANSWER {
            return Ok(text);
        }
        Self {
            id: self.id,
            ..Self::failure(
                "too-large",
                "금고 파일이 1MB보다 커서 브라우저로 보낼 수 없어요",
            )
        }
        .text()
    }
}

fn bytes_of_the_length(input: &mut impl Read) -> Result<Vec<u8>, Failure> {
    let mut bytes = Vec::new();
    input
        .take(BYTES_OF_A_LENGTH)
        .read_to_end(&mut bytes)
        .map_err(Failure::NotRead)?;
    Ok(bytes)
}

pub fn next_request(input: &mut impl Read) -> Result<Option<Vec<u8>>, Failure> {
    let length = match bytes_of_the_length(input)?.as_slice() {
        [] => return Ok(None),
        [first, second, third, fourth] => u32::from_ne_bytes([*first, *second, *third, *fourth]),
        _ => return Err(Failure::RequestCut),
    };
    if length > LONGEST_REQUEST {
        return Err(Failure::RequestTooLong(length));
    }
    let mut request = Vec::new();
    let read = input
        .take(u64::from(length))
        .read_to_end(&mut request)
        .map_err(Failure::NotRead)?;
    if u32::try_from(read) == Ok(length) {
        Ok(Some(request))
    } else {
        Err(Failure::RequestCut)
    }
}

fn framed(text: &str) -> Result<Vec<u8>, Failure> {
    let length = u32::try_from(text.len()).map_err(Failure::AnswerTooLong)?;
    let mut bytes = length.to_ne_bytes().to_vec();
    bytes.extend_from_slice(text.as_bytes());
    Ok(bytes)
}

pub fn write_each(messages: &Receiver<Message>, mut output: impl Write) -> Result<(), Failure> {
    for message in messages {
        let bytes = framed(&message.text_that_chrome_takes()?)?;
        output
            .write_all(&bytes)
            .and_then(|()| output.flush())
            .map_err(Failure::NotWritten)?;
    }
    Ok(())
}
