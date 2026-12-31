use super::messages::Message;
use super::request::Request;
use crate::key;
use crate::own_file::OwnFile;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::io::{self, Write};
use std::process::{ChildStdin, Output, Stdio};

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
struct AboutAnAccount {
    further_vault: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Offered {
    further_vault: Option<String>,
    server: String,
    person: String,
    device: String,
    question_key: String,
    account: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CopyOfTheSettings {
    further_vault: Option<String>,
    device: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    settings: Option<Box<RawValue>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Ended {
    further_vault: Option<String>,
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

fn refuses_the_request(output: &Output) -> bool {
    output.status.code() == Some(STATUS_OF_A_REFUSED_REQUEST)
}

fn connection_told_by(output: &Output) -> Option<Connection> {
    if !output.status.success() {
        return None;
    }
    serde_json::from_slice(&output.stdout).ok()
}

fn offer(input: &[u8], mut program: ChildStdin) -> io::Result<()> {
    match program.write_all(input) {
        Err(cause) if cause.kind() == io::ErrorKind::BrokenPipe => Ok(()),
        written => written,
    }
}

impl CommandsHere {
    fn output_of(&self, word: &str, given: &impl Serialize) -> io::Result<Output> {
        let input = serde_json::to_vec(given).map_err(io::Error::other)?;
        let mut started = self
            .own_file
            .as_the_part(&[PART_OF_THE_CONNECTION, word])?
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;
        if let Some(stdin) = started.stdin.take() {
            offer(&input, stdin)?;
        }
        started.wait_with_output()
    }

    pub fn status(&self, request: Request) -> Message {
        let about = AboutAnAccount {
            further_vault: request.further_vault,
        };
        let output = key::is_installed(&self.own_file)
            .is_ok_and(|installed| installed)
            .then(|| self.output_of("status", &about))
            .and_then(Result::ok);
        if output.as_ref().is_some_and(refuses_the_request) {
            return Message::bad_request();
        }
        let connection = output.as_ref().and_then(connection_told_by);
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

    pub fn new_keys(&self, request: Request) -> Message {
        let about = AboutAnAccount {
            further_vault: request.further_vault,
        };
        match self.output_of("keys", &about) {
            Ok(output) if output.status.success() => match serde_json::from_slice(&output.stdout) {
                Ok(keys) => answered_with(CommandsOfTheMac::Keys(keys)),
                Err(cause) => failure(&cause.to_string()),
            },
            Ok(output) if refuses_the_request(&output) => Message::bad_request(),
            Ok(output) => failure_of(&output),
            Err(cause) => failure(&cause.to_string()),
        }
    }

    fn kept_after(&self, (word, refused): (&str, &str), given: &impl Serialize) -> Message {
        match self.output_of(word, given) {
            Ok(output) if output.status.success() => Message::success(),
            Ok(output) if refuses_the_request(&output) => Message::failure("bad-request", refused),
            Ok(output) => failure_of(&output),
            Err(cause) => failure(&cause.to_string()),
        }
    }

    pub fn connect(&self, request: Request) -> Message {
        self.kept_after(
            ("connect", NOT_A_CONNECTION),
            &Offered {
                further_vault: request.further_vault,
                server: request.server,
                person: request.person,
                device: request.asking_device,
                question_key: request.question_key,
                account: request.account,
            },
        )
    }

    pub fn keep_the_settings(&self, request: Request) -> Message {
        self.kept_after(
            ("settings", NOT_SETTINGS_FOR_THIS_MAC),
            &CopyOfTheSettings {
                further_vault: request.further_vault,
                device: request.asking_device,
                settings: request.settings,
            },
        )
    }

    pub fn forget(&self, request: Request) -> Message {
        self.kept_after(
            ("forget", NOT_A_CONNECTION),
            &Ended {
                further_vault: request.further_vault,
                device: request.asking_device,
            },
        )
    }
}
