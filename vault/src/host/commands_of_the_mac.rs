use super::messages::Message;
use super::request::Request;
use serde::{Deserialize, Serialize};
use std::io::{self, Write};
use std::process::{Command, Output, Stdio};
use std::{env, fs};

const NAME_OF_THE_PROGRAM: &str = "vault-key";
const ACT: &str = "asking-device";
const ERROR_OF_THE_COMMANDS: &str = "asking-device";
const STATUS_OF_A_REFUSED_REQUEST: i32 = 2;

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
struct Ended {
    device: String,
}

pub fn vault_key_beside_this_program() -> io::Result<Command> {
    let program = fs::canonicalize(env::current_exe()?)?.with_file_name(NAME_OF_THE_PROGRAM);
    Ok(Command::new(program))
}

fn output_of(word: &str, input: &[u8]) -> io::Result<Output> {
    let mut started = vault_key_beside_this_program()?
        .args([ACT, word])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    if let Some(mut stdin) = started.stdin.take() {
        stdin.write_all(input)?;
    }
    started.wait_with_output()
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
        format!("이 Mac의 vault-key 가 답하지 않았어요: {cause}"),
    )
}

fn failure_of(output: &Output) -> Message {
    failure(String::from_utf8_lossy(&output.stderr).trim())
}

fn connection_in(answered: io::Result<Output>) -> Option<Connection> {
    let output = answered.ok().filter(|output| output.status.success())?;
    serde_json::from_slice(&output.stdout).ok()
}

pub fn status() -> Message {
    let connection = connection_in(output_of("status", &[]));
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

pub fn new_keys() -> Message {
    match output_of("keys", &[]) {
        Ok(output) if output.status.success() => match serde_json::from_slice(&output.stdout) {
            Ok(keys) => answered_with(CommandsOfTheMac::Keys(keys)),
            Err(cause) => failure(&cause.to_string()),
        },
        Ok(output) => failure_of(&output),
        Err(cause) => failure(&cause.to_string()),
    }
}

fn kept_after(word: &str, given: &impl Serialize) -> Message {
    let answered = serde_json::to_vec(given)
        .map_err(io::Error::other)
        .and_then(|input| output_of(word, &input));
    match answered {
        Ok(output) if output.status.success() => Message::success(),
        Ok(output) if output.status.code() == Some(STATUS_OF_A_REFUSED_REQUEST) => {
            Message::failure("bad-request", "이 Mac의 명령을 연결할 수 없는 값이에요")
        }
        Ok(output) => failure_of(&output),
        Err(cause) => failure(&cause.to_string()),
    }
}

pub fn connect(request: Request) -> Message {
    kept_after(
        "connect",
        &Offered {
            server: request.server,
            person: request.person,
            device: request.asking_device,
            question_key: request.question_key,
        },
    )
}

pub fn forget(request: Request) -> Message {
    kept_after(
        "forget",
        &Ended {
            device: request.asking_device,
        },
    )
}
