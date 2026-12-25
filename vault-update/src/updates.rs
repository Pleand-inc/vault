use crate::build::Build;
use crate::client::Client;
use crate::keys::{self, PublicKey};
use crate::last_check::LastCheck;
use crate::manifest::{self, Manifest};
use crate::proxy::ProxyOfTheEnvironment;
use crate::reading::{self, Access, Latest};
use crate::source::{self, Source};
use crate::version::{is_a_version, is_newer};
use serde::Serialize;
use std::ffi::OsString;
use std::fmt;
use std::time::{Duration, Instant};
use vault_file::configuration::Configuration;
use vault_file::place::Folders;

const VARIABLE_OF_THE_TOKEN: &str = "VAULT_UPDATE_TOKEN";

#[derive(Debug)]
pub enum Failure {
    Source(source::Failure),
    Key(keys::Failure),
    BuildOfADeveloper,
    NoSource,
    NotRead(reading::Failure),
    NotTaken(manifest::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Source(cause) => cause.fmt(formatter),
            Self::Key(cause) => cause.fmt(formatter),
            Self::BuildOfADeveloper => formatter.write_str(
                "개발 빌드(dev)라 자동 업데이트를 하지 않습니다. 설치 파일이나 scripts/install.sh 로 설치한 vault 를 쓰세요",
            ),
            Self::NoSource => formatter.write_str(
                "이 빌드에는 업데이트 출처가 없습니다. 출처를 정하려면: vault update-source <출처>",
            ),
            Self::NotRead(cause) => cause.fmt(formatter),
            Self::NotTaken(cause) => cause.fmt(formatter),
        }
    }
}

pub struct Surroundings {
    pub value_of: fn(&str) -> Option<OsString>,
    pub folders: Folders,
    pub configuration: Configuration,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Token {
    OfTheEnvironment(String),
    OfTheConfiguration(String),
    None,
}

impl Token {
    fn into_text(self) -> String {
        match self {
            Self::OfTheEnvironment(token) | Self::OfTheConfiguration(token) => token,
            Self::None => String::new(),
        }
    }
}

fn filled(text: Option<&String>) -> Option<&String> {
    text.filter(|text| !text.is_empty())
}

impl Surroundings {
    #[must_use]
    pub fn source_of_the_configuration(&self) -> Option<&String> {
        filled(self.configuration.update_source.as_ref())
    }

    fn token_of_the_environment(&self) -> Option<String> {
        (self.value_of)(VARIABLE_OF_THE_TOKEN)
            .filter(|token| !token.is_empty())
            .map(|token| token.to_string_lossy().into_owned())
    }

    #[must_use]
    pub fn token(&self) -> Token {
        if let Some(token) = self.token_of_the_environment() {
            return Token::OfTheEnvironment(token);
        }
        filled(self.configuration.update_token.as_ref()).map_or(Token::None, |token| {
            Token::OfTheConfiguration(token.clone())
        })
    }
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub current: String,
    pub latest: String,
    pub available: bool,
    pub checked_at: String,
    pub source: String,
    pub error: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stage: Option<&'static str>,
}

pub struct Updates {
    pub build: Build,
    pub surroundings: Surroundings,
    source: Option<Source>,
}

pub struct Found {
    pub manifest: Manifest,
    pub latest: Latest,
}

impl Updates {
    pub fn of(build: Build, surroundings: Surroundings) -> Result<Self, Failure> {
        let source = surroundings
            .source_of_the_configuration()
            .or(build.default_source.as_ref())
            .map(|text| Source::read(text))
            .transpose()
            .map_err(Failure::Source)?;
        Ok(Self {
            build,
            surroundings,
            source,
        })
    }

    fn name_of_the_source(&self) -> String {
        self.source
            .as_ref()
            .map_or_else(String::new, ToString::to_string)
    }

    fn source_and_key(&self) -> Result<(&Source, PublicKey), Failure> {
        let key = PublicKey::read(&self.build.public_key).map_err(Failure::Key)?;
        if !is_a_version(&self.build.version) {
            return Err(Failure::BuildOfADeveloper);
        }
        let source = self.source.as_ref().ok_or(Failure::NoSource)?;
        Ok((source, key))
    }

    pub fn find_within(&self, time: Duration) -> Result<Found, Failure> {
        let (source, key) = self.source_and_key()?;
        let client = Client::until(
            Instant::now() + time,
            &self.build,
            ProxyOfTheEnvironment::read(self.surroundings.value_of),
        );
        let access = Access {
            token: self.surroundings.token().into_text(),
            api_of_github: self.build.api_of_github.clone(),
        };
        let latest = Latest::at(source, access, client).map_err(Failure::NotRead)?;
        let manifest = Manifest::proven(&latest.envelope, &key).map_err(Failure::NotTaken)?;
        Ok(Found { manifest, latest })
    }

    fn last_check(&self) -> LastCheck {
        LastCheck::read_in(
            &self.surroundings.folders.of_the_configuration,
            &self.name_of_the_source(),
        )
    }

    fn check_of_now(&self, latest: String, error: String) -> LastCheck {
        LastCheck {
            current: self.build.version.clone(),
            latest,
            error,
            source: self.name_of_the_source(),
            ..LastCheck::default()
        }
        .now()
    }

    fn keep(&self, check: &LastCheck) {
        check.keep_in(&self.surroundings.folders.of_the_configuration);
    }

    pub fn keep_what_was_found(&self, latest: &str) {
        self.keep(&self.check_of_now(latest.to_owned(), String::new()));
    }

    fn check_again(&self) -> LastCheck {
        let check = match self.find_within(self.build.times.of_a_check) {
            Ok(found) => self.check_of_now(found.manifest.version, String::new()),
            Err(cause) => self.check_of_now(self.last_check().latest, cause.to_string()),
        };
        self.keep(&check);
        check
    }

    #[must_use]
    pub fn status(&self, asks_again: bool) -> Status {
        let check = match self.source_and_key() {
            Err(cause) => LastCheck {
                error: cause.to_string(),
                ..LastCheck::default()
            },
            Ok(_) => Some(self.last_check())
                .filter(|check| !asks_again && check.still_counts_for(&self.build.version))
                .unwrap_or_else(|| self.check_again()),
        };
        Status {
            available: check.error.is_empty() && is_newer(&check.latest, &self.build.version),
            current: self.build.version.clone(),
            source: self.name_of_the_source(),
            latest: check.latest,
            checked_at: check.checked_at,
            error: check.error,
            stage: None,
        }
    }
}
