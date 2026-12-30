use super::messages::Message;
use super::request::Request;
use crate::key;
use crate::own_file::OwnFile;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::io::{self, Write};
use std::process::{Output, Stdio};

const PART_OF_THE_CONNECTION: &str = "asking-device";
const ERROR_OF_THE_COMMANDS: &str = "asking-device";
const STATUS_OF_A_REFUSED_REQUEST: i32 = 2;
const NOT_A_CONNECTION: &str = "이 Mac의 명령을 연결할 수 없는 값이에요";
const NOT_SETTINGS_FOR_THIS_MAC: &str = "이 Mac의 명령이 쓸 수 없는 설정이에요";

#[derive(Default, Deserialize)]
struct Connection {
    server: Option<String>,
    person: Option<String>,
    device: Option<String>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicKeys {
    encryption_public_key: String,
    signature_public_key: String,
}

#[derive(Serialize)]
#[serde(untagged)]
pub enum CommandsOfTheMac {
    Status {
        installed: bool,
        server: Option<String>,
        person: Option<String>,
        device: Option<String>,
    },
    Keys(PublicKeys),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Offered {
    server: String,
    person: String,
    device: String,
    question_key: String,
}

#[derive(Serialize)]
struct CopyOfTheSettings {
    device: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    settings: Option<Box<RawValue>>,
}

#[derive(Serialize)]
struct Ended {
    device: String,
}

pub struct CommandsHere {
    pub own_file: OwnFile,
}

fn answered_with(commands: CommandsOfTheMac) -> Message {
    Message {
        commands: Some(commands),
        ..Message::success()
    }
}

fn failure(cause: &str) -> Message {
    Message::failure(
        ERROR_OF_THE_COMMANDS,
        format!("이 Mac의 vault 가 답하지 않았어요: {cause}"),
    )
}

fn failure_of(output: &Output) -> Message {
    failure(String::from_utf8_lossy(&output.stderr).trim())
}

impl CommandsHere {
    fn output_of(&self, word: &str, input: &[u8]) -> io::Result<Output> {
        let mut started = self
            .own_file
            .as_the_part(&[PART_OF_THE_CONNECTION, word])?
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;
        if let Some(mut stdin) = started.stdin.take() {
            stdin.write_all(input)?;
        }
        started.wait_with_output()
    }

    fn connection(&self) -> Option<Connection> {
        if !key::is_installed(&self.own_file).ok()? {
            return None;
        }
        let answered = self.output_of("status", &[]);
        let output = answered.ok().filter(|output| output.status.success())?;
        serde_json::from_slice(&output.stdout).ok()
    }

    pub fn status(&self) -> Message {
        let connection = self.connection();
        let installed = connection.is_some();
        let Connection {
            server,
            person,
            device,
        } = connection.unwrap_or_default();
        answered_with(CommandsOfTheMac::Status {
            installed,
            server,
            person,
            device,
        })
    }

    pub fn new_keys(&self) -> Message {
        match self.output_of("keys", &[]) {
            Ok(output) if output.status.success() => match serde_json::from_slice(&output.stdout) {
                Ok(keys) => answered_with(CommandsOfTheMac::Keys(keys)),
                Err(cause) => failure(&cause.to_string()),
            },
            Ok(output) => failure_of(&output),
            Err(cause) => failure(&cause.to_string()),
        }
    }

    fn kept_after(&self, (word, refused): (&str, &str), given: &impl Serialize) -> Message {
        let answered = serde_json::to_vec(given)
            .map_err(io::Error::other)
            .and_then(|input| self.output_of(word, &input));
        match answered {
            Ok(output) if output.status.success() => Message::success(),
            Ok(output) if output.status.code() == Some(STATUS_OF_A_REFUSED_REQUEST) => {
                Message::failure("bad-request", refused)
            }
            Ok(output) => failure_of(&output),
            Err(cause) => failure(&cause.to_string()),
        }
    }

    pub fn connect(&self, request: Request) -> Message {
        self.kept_after(
            ("connect", NOT_A_CONNECTION),
            &Offered {
                server: request.server,
                person: request.person,
                device: request.asking_device,
                question_key: request.question_key,
            },
        )
    }

    pub fn keep_the_settings(&self, request: Request) -> Message {
        self.kept_after(
            ("settings", NOT_SETTINGS_FOR_THIS_MAC),
            &CopyOfTheSettings {
                device: request.asking_device,
                settings: request.settings,
            },
        )
    }

    pub fn forget(&self, request: Request) -> Message {
        self.kept_after(
            ("forget", NOT_A_CONNECTION),
            &Ended {
                device: request.asking_device,
            },
        )
    }
}
