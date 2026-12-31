use crate::connection;
use crate::open::{Open, Way};
use crate::parts::Parts;
use crate::places;
use crate::sealed;
use crate::times::{times_of_the_settings_file, Times};
use crate::vault_file::{self, VaultKey};
use ::vault_file::sealed::Failure::NotOpened;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fmt;
use std::fs::{self, OpenOptions};
use std::io::{self, BufRead, IsTerminal, Read, Stdin, Write};
use zeroize::Zeroizing;

const MOST_BYTES_OF_THE_LINE: u64 = 1024;
const ENDS_OF_A_LINE: [char; 2] = ['\n', '\r'];
const NOWHERE: &str = "/dev/null";
pub const LINE_OF_OPEN_KEYS: &str = "키를 열었습니다.";

#[derive(Debug)]
pub enum Failure {
    InputIsATerminal,
    InputNotRead(io::Error),
    NoKey,
    NotBase64(base64::DecodeError),
    NotAVaultKey(vault_file::Failure),
    Window(places::Failure),
    VaultNotRead(io::Error),
    Vault(vault_file::Failure),
    KeyOfAnotherVault(vault_file::Failure),
    Connection(connection::Failure),
    LineNotWritten(io::Error),
    OutputNotClosed(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InputIsATerminal => formatter.write_str(
                "표준 입력이 터미널이라 읽지 않았습니다. 금고 키를 base64 한 줄로 파이프에 넘기세요",
            ),
            Self::InputNotRead(cause) => write!(formatter, "표준 입력을 읽지 못했습니다: {cause}"),
            Self::NoKey => formatter.write_str(
                "표준 입력에 금고 키가 없습니다. 금고 키를 base64 한 줄로 넘기세요",
            ),
            Self::NotBase64(_) => formatter.write_str(
                "표준 입력의 줄이 base64 가 아닙니다. 금고 키를 base64 한 줄로 넘기세요",
            ),
            Self::NotAVaultKey(cause) => {
                write!(formatter, "{cause}. 금고 키를 base64 한 줄로 넘기세요")
            }
            Self::Window(cause) => write!(formatter, "{cause}"),
            Self::VaultNotRead(cause) => write!(formatter, "금고 파일을 읽지 못했습니다: {cause}"),
            Self::Vault(cause) => write!(formatter, "{cause}"),
            Self::KeyOfAnotherVault(_) => formatter.write_str(
                "이 키로는 금고가 열리지 않습니다. 지금 쓰는 금고의 키를 넘기세요",
            ),
            Self::Connection(cause) => write!(formatter, "{cause}"),
            Self::LineNotWritten(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다: {cause}")
            }
            Self::OutputNotClosed(cause) => {
                write!(formatter, "표준 출력을 닫지 못했습니다: {cause}")
            }
        }
    }
}

pub fn key_from(line: &str) -> Result<VaultKey, Failure> {
    let written = line.trim_end_matches(ENDS_OF_A_LINE);
    if written.is_empty() {
        return Err(Failure::NoKey);
    }
    let bytes = Zeroizing::new(STANDARD.decode(written).map_err(Failure::NotBase64)?);
    VaultKey::from_bytes(&bytes).map_err(|failure| Failure::NotAVaultKey(failure.into()))
}

pub fn key_on(input: &Stdin) -> Result<VaultKey, Failure> {
    if input.is_terminal() {
        return Err(Failure::InputIsATerminal);
    }
    let mut line = Zeroizing::new(String::new());
    input
        .lock()
        .take(MOST_BYTES_OF_THE_LINE)
        .read_line(&mut line)
        .map_err(Failure::InputNotRead)?;
    key_from(&line)
}

fn failure_of_the_entries(failure: vault_file::Failure) -> Failure {
    match &failure {
        vault_file::Failure::DataNotOpened(sealed::Failure(NotOpened(_))) => {
            Failure::KeyOfAnotherVault(failure)
        }
        vault_file::Failure::NotAVault(_)
        | vault_file::Failure::AnotherFormat(_)
        | vault_file::Failure::AnotherVersion(_)
        | vault_file::Failure::AnotherKdf(_)
        | vault_file::Failure::IterationsOutOfRange(_)
        | vault_file::Failure::NoPasswordAndNoPasskey
        | vault_file::Failure::NoRecoverySlot
        | vault_file::Failure::AnotherRecoveryKdf(_)
        | vault_file::Failure::SaltNotBase64(_)
        | vault_file::Failure::WrongPassword(_)
        | vault_file::Failure::NotARecoveryKey
        | vault_file::Failure::WrappingKeyNotDerived(_)
        | vault_file::Failure::WrongRecoveryKey(_)
        | vault_file::Failure::KeyOfAnotherLength(_)
        | vault_file::Failure::DataNotOpened(_)
        | vault_file::Failure::NotEntries(_) => Failure::Vault(failure),
    }
}

pub fn opened_by(key: &VaultKey, parts: &Parts) -> Result<Open, Failure> {
    let of_the_settings_file =
        times_of_the_settings_file(&parts.places).map_err(Failure::Window)?;
    let text = fs::read_to_string(&parts.places.vault_file).map_err(Failure::VaultNotRead)?;
    let vault = vault_file::read(&text).map_err(Failure::Vault)?;
    let entries = vault.entries(key).map_err(failure_of_the_entries)?;
    let of_the_first_account = &parts.places.of_the_first_account;
    let owners = connection::settings_that_count(of_the_first_account, (vault.id(), key))
        .map_err(Failure::Connection)?;
    let times = Times::of(of_the_settings_file, owners);
    Ok(Open::new(entries, &times, ((parts.clock)(), Way::ByACode)))
}

pub fn say_that_the_keys_are_open_and_close_the_output() -> Result<(), Failure> {
    let mut output = io::stdout().lock();
    writeln!(output, "{LINE_OF_OPEN_KEYS}").map_err(Failure::LineNotWritten)?;
    output.flush().map_err(Failure::LineNotWritten)?;
    let nowhere = OpenOptions::new()
        .write(true)
        .open(NOWHERE)
        .map_err(Failure::OutputNotClosed)?;
    rustix::stdio::dup2_stdout(&nowhere)
        .map_err(io::Error::from)
        .map_err(Failure::OutputNotClosed)
}
