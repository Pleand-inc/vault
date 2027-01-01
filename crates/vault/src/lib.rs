mod command_line;
mod commands;
mod connection_with_chrome;
mod console;
mod help;
mod host;
mod key;
mod old_words;
mod on_the_terminal;
mod other_screen;
mod otp;
mod own_file;
mod place_of_the_file;
mod registration;
mod secret_line;
mod sentences;
mod signals;
mod site;
mod source_of_updates;
mod surroundings;
mod terminal;
mod updates_of_this_computer;
mod updating;
mod vault_in_wsl;

use command_line::{act_of, Act, CommandOfTheVault, Group};
use host::{Host, Network};
use on_the_terminal::until_the_end_or_a_signal;
use own_file::OwnFile;
use source_of_updates::SourceOfUpdates;
use std::env;
use std::ffi::OsString;
use std::fmt;
use std::io::{self, Write};
use surroundings::Surroundings;
use updating::{words_after_the_part_of_an_update, Updating};
use vault_update::applying::HandedOver;
use vault_update::build::Build;

const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_WITHOUT_A_TERMINAL: u8 = 2;
const STATUS_OF_A_WORD_AFTER_A_PART: u8 = 2;
const STATUS_OF_A_MISUSE: u8 = 64;
const STATUS_OF_A_CANCELLED_COMMAND: u8 = 130;

#[derive(Debug)]
pub enum Failure {
    Misuse(command_line::Failure),
    PlaceOfTheFile(place_of_the_file::Failure),
    ConnectionWithChrome(connection_with_chrome::Failure),
    Host(host::Failure),
    Terminal(on_the_terminal::Failure),
    Command(commands::Failure),
    Update(updating::Failure),
    SourceOfUpdates(source_of_updates::Failure),
    Otp(otp::Failure),
    Key(key::Failure),
    NotPrinted(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Misuse(cause) => cause.fmt(formatter),
            Self::PlaceOfTheFile(cause) => cause.fmt(formatter),
            Self::ConnectionWithChrome(cause) => cause.fmt(formatter),
            Self::Host(cause) => cause.fmt(formatter),
            Self::Terminal(cause) => cause.fmt(formatter),
            Self::Command(cause) => cause.fmt(formatter),
            Self::Update(cause) => cause.fmt(formatter),
            Self::SourceOfUpdates(cause) => cause.fmt(formatter),
            Self::Otp(cause) => cause.fmt(formatter),
            Self::Key(cause) => cause.fmt(formatter),
            Self::NotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})")
            }
        }
    }
}

impl Failure {
    #[must_use]
    pub fn message(&self) -> Option<String> {
        if self.is_told_already() {
            None
        } else if let Self::Key(key::Failure::OfAnAct { message, .. })
        | Self::Otp(otp::Failure::OfAnAct { message, .. }) = self
        {
            Some(message.clone())
        } else if self.is_of_a_word_after_a_part() {
            Some(self.to_string())
        } else {
            Some(format!("vault: {self}"))
        }
    }

    fn is_told_already(&self) -> bool {
        matches!(
            self,
            Self::Terminal(on_the_terminal::Failure::Interrupted)
                | Self::Command(commands::Failure::Terminal(terminal::Failure::Cancelled))
                | Self::Update(updating::Failure::CheckFailed | updating::Failure::Cancelled)
                | Self::SourceOfUpdates(
                    source_of_updates::Failure::NotAsked(on_the_terminal::Failure::Interrupted)
                        | source_of_updates::Failure::NoToken(terminal::Failure::Cancelled)
                )
                | Self::Otp(otp::Failure::Ended { .. })
                | Self::Key(key::Failure::Ended { .. })
        )
    }

    fn is_of_a_misuse(&self) -> bool {
        matches!(
            self,
            Self::Misuse(_) | Self::SourceOfUpdates(source_of_updates::Failure::NotASource(_))
        )
    }

    fn is_of_a_word_after_a_part(&self) -> bool {
        matches!(self, Self::Update(updating::Failure::WordsAfterUpdate))
    }

    fn is_of_no_terminal(&self) -> bool {
        matches!(
            self,
            Self::Terminal(on_the_terminal::Failure::NoTerminal(_))
                | Self::Update(updating::Failure::NoTerminal(_))
                | Self::SourceOfUpdates(source_of_updates::Failure::NotAsked(
                    on_the_terminal::Failure::NoTerminal(_)
                ))
                | Self::Otp(otp::Failure::NoTerminal(_))
        )
    }

    fn is_of_a_person_who_cancelled(&self) -> bool {
        let is_of_a_check = matches!(self, Self::Update(updating::Failure::CheckFailed));
        let is_declined =
            matches!(self, Self::Update(cause) if cause.is_of_a_person_who_declined());
        is_declined || (self.is_told_already() && !is_of_a_check)
    }

    #[must_use]
    pub fn status(&self) -> u8 {
        if let Self::Otp(
            otp::Failure::Ended { status }
            | otp::Failure::NotEnrolled { status }
            | otp::Failure::OfAnAct { status, .. },
        )
        | Self::Key(key::Failure::Ended { status } | key::Failure::OfAnAct { status, .. }) = self
        {
            *status
        } else if self.is_of_a_misuse() {
            STATUS_OF_A_MISUSE
        } else if self.is_of_a_word_after_a_part() {
            STATUS_OF_A_WORD_AFTER_A_PART
        } else if self.is_of_no_terminal() {
            STATUS_WITHOUT_A_TERMINAL
        } else if self.is_of_a_person_who_cancelled() {
            STATUS_OF_A_CANCELLED_COMMAND
        } else {
            STATUS_OF_A_FAILURE
        }
    }
}

fn surroundings() -> Surroundings {
    Surroundings {
        value_of: |name| env::var_os(name),
    }
}

fn run_on_the_vault(command: CommandOfTheVault) -> Result<(), Failure> {
    until_the_end_or_a_signal(move |terminal| commands::run(&command, surroundings(), terminal))
        .map_err(Failure::Terminal)?
        .map_err(Failure::Command)
}

fn print(text: &str) -> Result<(), Failure> {
    io::stdout()
        .write_all(text.as_bytes())
        .map_err(Failure::NotPrinted)
}

fn help_of(group: Group) -> String {
    help::lines_of(group)
        .into_iter()
        .flat_map(|line| [line, "\n"])
        .collect()
}

fn updating(build: Build) -> Updating<io::Stdout> {
    Updating {
        surroundings: surroundings(),
        build,
        output: io::stdout(),
    }
}

fn do_the_act(act: Act, build: Build) -> Result<(), Failure> {
    match act {
        Act::PrintTheHelp => print(help::TEXT),
        Act::PrintTheHelpOf(group) => print(&help_of(group)),
        Act::PrintTheVersion => print(&format!("{}\n", build.version)),
        Act::TellWhereTheFileIs => place_of_the_file::told(&surroundings())
            .map_err(Failure::PlaceOfTheFile)
            .and_then(|told| print(&told)),
        Act::UseTheFile(written) => place_of_the_file::set(&surroundings(), &written)
            .map_err(Failure::PlaceOfTheFile)
            .and_then(|told| print(&told)),
        Act::ConnectChrome { folder } => {
            connection_with_chrome::connect(&surroundings(), folder.as_deref())
                .map_err(Failure::ConnectionWithChrome)
                .and_then(|told| print(&told))
        }
        Act::DisconnectChrome { folder } => {
            connection_with_chrome::disconnect(&surroundings(), folder.as_deref())
                .map_err(Failure::ConnectionWithChrome)
                .and_then(|told| print(&told))
        }
        Act::Update(how) => updating(build).update(&how).map_err(Failure::Update),
        Act::ApplyAnUpdate(files) => updating(build)
            .apply(&HandedOver::AsFiles(files))
            .map_err(Failure::Update),
        Act::ChangeTheSource(change) => SourceOfUpdates {
            surroundings: surroundings(),
            build,
            output: io::stdout(),
        }
        .change_and_tell(&change)
        .map_err(Failure::SourceOfUpdates),
        Act::OnTheVault(command) => run_on_the_vault(command),
        Act::OnTheCodes(command) => otp::run(&command, &surroundings()).map_err(Failure::Otp),
        Act::OnTheKeys(command) => key::run(&command).map_err(Failure::Key),
    }
}

fn do_what_a_person_wrote(build: Build) -> Result<(), Failure> {
    let arguments: Vec<OsString> = env::args_os().skip(1).collect();
    if let Some(done) = key::run_a_part(&arguments) {
        return done.map_err(Failure::Key);
    }
    if let Some(done) = otp::run_a_part(&arguments) {
        return done.map_err(Failure::Otp);
    }
    if let Some(words) = words_after_the_part_of_an_update(&arguments) {
        return Updating {
            surroundings: Surroundings {
                value_of: |_name| None,
            },
            ..updating(build)
        }
        .take_the_files(words)
        .map_err(Failure::Update);
    }
    let act = act_of(arguments.into_iter()).map_err(Failure::Misuse)?;
    do_the_act(act, build)
}

fn serve_as_a_host(origin: OsString, build: Build) -> Result<(), Failure> {
    let host = Host {
        own_file: OwnFile::of_this_process(),
        surroundings: surroundings(),
        network: Network::of_this_device(),
        build,
    };
    host::serve_the_caller(origin, host).map_err(Failure::Host)
}

pub fn run(build: Build) -> Result<(), Failure> {
    let origin = env::args_os()
        .nth(1)
        .filter(|argument| host::is_an_origin(argument));
    match origin {
        Some(origin) => serve_as_a_host(origin, build),
        None => do_what_a_person_wrote(build),
    }
}
