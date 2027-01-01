mod commands_of_the_mac;
mod file_of_the_vault;
mod further_files;
mod kept_file;
mod login_of_another_device;
mod messages;
mod request;
mod sending;
#[cfg(test)]
mod tests;
mod update;
mod vault_of_the_commands;

use crate::own_file::OwnFile;
use crate::registration::ORIGIN_OF_THE_EXTENSION;
use crate::surroundings::Surroundings;
use commands_of_the_mac::CommandsHere;
use login_of_another_device::Askings;
use messages::{next_request, write_each, Message};
use request::Request;
use sending::Sending;
use std::ffi::{OsStr, OsString};
use std::fmt;
use std::io::{self, Read, Write};
use std::num::TryFromIntError;
use std::sync::mpsc::{self, SyncSender};
use std::thread;
use update::UpdateOfTheHost;
use vault_file::fields::Fields;
use vault_of_the_commands::VaultOfTheCommands;
use vault_update::build::Build;

pub use sending::Network;

const START_OF_AN_ORIGIN: &str = "chrome-extension://";
const VERSION_OF_THE_MESSAGES: &str = "1";
const ASKS_FOR_A_LOGIN: &str = "login-ask";
const MESSAGES_THAT_MAY_WAIT: usize = 16;

#[derive(Debug)]
pub enum Failure {
    AnotherCaller(OsString),
    RequestTooLong(u32),
    RequestCut,
    NotRead(io::Error),
    AnswerTooLong(TryFromIntError),
    NotJson(serde_json::Error),
    NotWritten(io::Error),
    BrokeOff,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AnotherCaller(origin) => {
                write!(formatter, "허용되지 않은 호출자: {}", origin.display())
            }
            Self::RequestTooLong(length) => {
                write!(formatter, "요청이 너무 큽니다: {length}바이트")
            }
            Self::RequestCut => formatter.write_str("요청이 도중에 끊겼습니다"),
            Self::NotRead(cause) => write!(formatter, "요청을 읽지 못했습니다 ({cause})"),
            Self::AnswerTooLong(cause) => write!(formatter, "답이 너무 큽니다 ({cause})"),
            Self::NotJson(cause) => write!(formatter, "답을 만들지 못했습니다 ({cause})"),
            Self::NotWritten(cause) => write!(formatter, "답을 쓰지 못했습니다 ({cause})"),
            Self::BrokeOff => formatter.write_str("답을 쓰던 일이 도중에 멈췄습니다"),
        }
    }
}

pub struct Host {
    pub own_file: OwnFile,
    pub surroundings: Surroundings,
    pub network: Network,
    pub build: Build,
}

struct Answering {
    commands: CommandsHere,
    surroundings: Surroundings,
    update: UpdateOfTheHost,
    sending: Sending,
    askings: Askings,
    said: SyncSender<Message>,
}

impl Answering {
    fn on_the_file(&self, request: Request) -> Message {
        let file = match self.surroundings.location() {
            Ok(location) => location.file,
            Err(cause) => return Message::failure("config", cause.to_string()),
        };
        match request.kind.as_str() {
            "read" => file_of_the_vault::read(&file),
            "write" => file_of_the_vault::write(&file, request),
            "further-list" => further_files::list(&file),
            "further-read" => further_files::read(&file, &request),
            "further-write" => further_files::write(&file, request),
            unknown => Message::failure(
                "unknown-type",
                format!("vault 앱이 모르는 요청이에요: {unknown:?}"),
            ),
        }
    }

    fn answer_to(&mut self, request: Request) -> Message {
        match request.kind.as_str() {
            "ping" => Message {
                version: Some(VERSION_OF_THE_MESSAGES),
                build: Some(self.update.build.version.clone()),
                ..Message::success()
            },
            "update-status" => self.update.status(&self.surroundings, request.asks_again),
            "update-apply" => self.update.start(&self.surroundings),
            "share-listen" => self.sending.listen(request),
            "share-discover" => self.sending.discover(&request),
            "share-connect" => self.sending.connect(&request),
            "share-send" => self.sending.send(&request),
            "share-disconnect" => self.sending.disconnect(),
            "share-close" => self.sending.close(),
            "asking-device-status" => self.commands.status(request),
            "asking-device-keys" => self.commands.new_keys(request),
            "asking-device-connect" => self.commands.connect(request),
            "asking-device-settings" => self.commands.keep_the_settings(request),
            "asking-device-forget" => self.commands.forget(request),
            _ => self.on_the_file(request),
        }
    }

    fn answer_at_once_to(&mut self, bytes: &[u8]) -> Option<Message> {
        let Ok(fields) = Fields::read(bytes) else {
            return Some(Message::bad_request());
        };
        let id = fields.raw("id").map(ToOwned::to_owned);
        let answer = match Request::read(&fields) {
            Ok(request) if request.kind == ASKS_FOR_A_LOGIN => {
                self.askings.start(id, request.page);
                return None;
            }
            Ok(request) => self.answer_to(request),
            Err(_) => Message::bad_request(),
        };
        Some(Message { id, ..answer })
    }

    fn answer_each(&mut self, input: &mut impl Read) -> Result<(), Failure> {
        while let Some(bytes) = next_request(input)? {
            if let Some(answer) = self.answer_at_once_to(&bytes) {
                if self.said.send(answer).is_err() {
                    break;
                }
            }
        }
        Ok(())
    }

    fn end(mut self) {
        self.sending.close();
        self.askings.end();
    }
}

pub fn serve(
    mut input: impl Read,
    output: impl Write + Send + 'static,
    host: Host,
) -> Result<(), Failure> {
    let (said, messages) = mpsc::sync_channel(MESSAGES_THAT_MAY_WAIT);
    let writer = thread::spawn(move || write_each(&messages, output));
    let vault = VaultOfTheCommands {
        own_file: host.own_file,
        value_of: host.surroundings.value_of,
    };
    let mut answering = Answering {
        commands: CommandsHere {
            vault: vault.clone(),
        },
        surroundings: host.surroundings,
        update: UpdateOfTheHost { build: host.build },
        sending: Sending::over(host.network, said.clone()),
        askings: Askings::of(vault, said.clone()),
        said,
    };
    let answered = answering.answer_each(&mut input);
    answering.end();
    match writer.join() {
        Ok(written) => written.and(answered),
        Err(_) => Err(Failure::BrokeOff),
    }
}

pub fn is_an_origin(argument: &OsStr) -> bool {
    argument.to_string_lossy().starts_with(START_OF_AN_ORIGIN)
}

pub fn serve_the_caller(origin: OsString, host: Host) -> Result<(), Failure> {
    if origin != ORIGIN_OF_THE_EXTENSION {
        return Err(Failure::AnotherCaller(origin));
    }
    serve(io::stdin().lock(), io::stdout(), host)
}
