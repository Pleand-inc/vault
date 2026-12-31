use crate::handing_over::NAME_OF_THE_FILE_OF_BOTH;
use crate::keys::{PrivateKey, PublicKey};
use crate::version::is_a_version;
use aws_lc_rs::digest::{Context, Digest, SHA256};
use base64::prelude::{Engine, BASE64_STANDARD};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::env::consts;
use std::fmt;
use std::io;
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use vault_file::hexadecimal::hexadecimal_of;

pub const NAME_OF_THE_MANIFEST: &str = "latest.json";
pub const LONGEST_ENVELOPE: usize = 64 << 10;

pub const LARGEST_FILE: i64 = 200 << 20;

const START_OF_THE_SIGNED_TEXT: &str = "vault-update/v1\n";
const LONGEST_NAME_OF_A_FILE: usize = 128;
const DIGITS_OF_A_SHA256: usize = 64;
const BYTES_OF_A_SIGNATURE: usize = 64;
const NAMES_OF_AN_UPDATE: [&str; 7] = [
    NAME_OF_THE_MANIFEST,
    NAME_OF_THE_FILE_OF_BOTH,
    "sudo.log",
    "apply.log",
    "setup.log",
    "osascript.log",
    "bundle",
];

#[derive(Debug)]
pub enum Failure {
    TooLong(usize),
    EnvelopeNotJson(serde_json::Error),
    ManifestNotBase64,
    NotASignature,
    NotProven,
    ManifestNotJson(serde_json::Error),
    NotAVersion(String),
    NotATime(String),
    NoFile,
    NotAPlatform(String),
    NotANameOfAFile(String),
    NameOfAnUpdate(String),
    NotASha256(String),
    NotASize(String, i64),
    NoFileForThePlatform(String, String),
    AnotherSize(String, i64, i64),
    AnotherSha256(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooLong(length) => {
                write!(formatter, "latest.json 이 너무 큽니다 ({length}바이트)")
            }
            Self::EnvelopeNotJson(cause) => {
                write!(formatter, "latest.json 이 올바른 JSON 이 아닙니다: {cause}")
            }
            Self::ManifestNotBase64 => {
                formatter.write_str("latest.json 의 manifest 가 base64 가 아닙니다")
            }
            Self::NotASignature => {
                formatter.write_str("latest.json 의 signature 가 올바르지 않습니다")
            }
            Self::NotProven => {
                formatter.write_str("latest.json 의 서명이 이 빌드의 공개키와 맞지 않습니다")
            }
            Self::ManifestNotJson(cause) => write!(
                formatter,
                "서명된 매니페스트가 올바른 JSON 이 아닙니다: {cause}"
            ),
            Self::NotAVersion(text) => {
                write!(formatter, "매니페스트 버전이 1.1.N 꼴이 아닙니다: {text:?}")
            }
            Self::NotATime(text) => write!(
                formatter,
                "매니페스트 publishedAt 이 RFC3339 가 아닙니다: {text:?}"
            ),
            Self::NoFile => formatter.write_str("매니페스트에 파일이 없습니다"),
            Self::NotAPlatform(text) => write!(
                formatter,
                "매니페스트의 플랫폼 이름이 올바르지 않습니다: {text:?}"
            ),
            Self::NotANameOfAFile(text) => {
                write!(formatter, "파일 이름이 올바르지 않습니다: {text:?}")
            }
            Self::NameOfAnUpdate(name) => {
                write!(formatter, "파일 이름 {name:?} 은 쓸 수 없습니다")
            }
            Self::NotASha256(name) => write!(
                formatter,
                "{name} 의 sha256 이 64자리 소문자 16진수가 아닙니다"
            ),
            Self::NotASize(name, size) => {
                write!(formatter, "{name} 의 크기가 올바르지 않습니다: {size}")
            }
            Self::NoFileForThePlatform(version, platform) => write!(
                formatter,
                "{version} 에는 이 플랫폼({platform})용 파일이 없습니다"
            ),
            Self::AnotherSize(name, size, signed) => write!(
                formatter,
                "{name} 의 크기가 서명된 매니페스트와 다릅니다 ({size} ≠ {signed}바이트)"
            ),
            Self::AnotherSha256(name) => write!(
                formatter,
                "{name} 의 SHA-256 이 서명된 매니페스트와 다릅니다"
            ),
        }
    }
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
struct Envelope {
    manifest: String,
    signature: String,
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(default)]
pub struct Asset {
    pub name: String,
    pub sha256: String,
    pub size: i64,
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Manifest {
    pub version: String,
    pub published_at: String,
    pub assets: BTreeMap<String, Asset>,
}

pub struct Sum {
    context: Context,
    size: i64,
}

impl Default for Sum {
    fn default() -> Self {
        Self {
            context: Context::new(&SHA256),
            size: 0,
        }
    }
}

impl io::Write for Sum {
    fn write(&mut self, part: &[u8]) -> io::Result<usize> {
        self.add(part);
        Ok(part.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

impl Sum {
    pub fn add(&mut self, part: &[u8]) {
        self.context.update(part);
        self.size = i64::try_from(part.len())
            .ok()
            .and_then(|length| self.size.checked_add(length))
            .unwrap_or(i64::MAX);
    }

    #[must_use]
    pub fn size(&self) -> i64 {
        self.size
    }

    fn digest(self) -> Digest {
        self.context.finish()
    }
}

fn is_a_word_of_a_platform(text: &str) -> bool {
    !text.is_empty()
        && text
            .chars()
            .all(|each| each.is_ascii_lowercase() || each.is_ascii_digit())
}

#[must_use]
pub fn is_a_platform(text: &str) -> bool {
    text.split_once('-').is_some_and(|(system, processor)| {
        is_a_word_of_a_platform(system) && is_a_word_of_a_platform(processor)
    })
}

#[must_use]
pub fn platform_of_this_program() -> String {
    let system = match consts::OS {
        "macos" => "darwin",
        other => other,
    };
    let processor = match consts::ARCH {
        "aarch64" => "arm64",
        "x86_64" => "amd64",
        other => other,
    };
    format!("{system}-{processor}")
}

fn is_a_name_of_a_file(text: &str) -> bool {
    text.len() <= LONGEST_NAME_OF_A_FILE
        && text.starts_with(|first: char| first.is_ascii_alphanumeric())
        && text
            .chars()
            .all(|each| each.is_ascii_alphanumeric() || matches!(each, '.' | '_' | '-'))
        && !text.contains("..")
}

fn is_a_sha256(text: &str) -> bool {
    text.len() == DIGITS_OF_A_SHA256
        && text
            .chars()
            .all(|digit| matches!(digit, '0'..='9' | 'a'..='f'))
}

impl Asset {
    #[must_use]
    pub fn with(name: String, sum: Sum) -> Self {
        Self {
            name,
            size: sum.size,
            sha256: hexadecimal_of(sum.digest().as_ref()),
        }
    }

    fn check(&self) -> Result<(), Failure> {
        let name = || self.name.clone();
        if !is_a_name_of_a_file(&self.name) {
            return Err(Failure::NotANameOfAFile(name()));
        }
        if NAMES_OF_AN_UPDATE
            .iter()
            .any(|taken| taken.eq_ignore_ascii_case(&self.name))
        {
            return Err(Failure::NameOfAnUpdate(name()));
        }
        if !is_a_sha256(&self.sha256) {
            return Err(Failure::NotASha256(name()));
        }
        if !(1..=LARGEST_FILE).contains(&self.size) {
            return Err(Failure::NotASize(name(), self.size));
        }
        Ok(())
    }

    pub fn prove(&self, sum: Sum) -> Result<(), Failure> {
        if sum.size != self.size {
            return Err(Failure::AnotherSize(self.name.clone(), sum.size, self.size));
        }
        if hexadecimal_of(sum.digest().as_ref()) != self.sha256 {
            return Err(Failure::AnotherSha256(self.name.clone()));
        }
        Ok(())
    }
}

fn signed_text(manifest: &[u8]) -> Vec<u8> {
    [START_OF_THE_SIGNED_TEXT.as_bytes(), manifest].concat()
}

impl Manifest {
    fn check(&self) -> Result<(), Failure> {
        if !is_a_version(&self.version) {
            return Err(Failure::NotAVersion(self.version.clone()));
        }
        if OffsetDateTime::parse(&self.published_at, &Rfc3339).is_err() {
            return Err(Failure::NotATime(self.published_at.clone()));
        }
        if self.assets.is_empty() {
            return Err(Failure::NoFile);
        }
        for (platform, asset) in &self.assets {
            if !is_a_platform(platform) {
                return Err(Failure::NotAPlatform(platform.clone()));
            }
            asset.check()?;
        }
        Ok(())
    }

    pub fn proven(envelope: &[u8], key: &PublicKey) -> Result<Self, Failure> {
        if envelope.len() > LONGEST_ENVELOPE {
            return Err(Failure::TooLong(envelope.len()));
        }
        let envelope: Envelope =
            serde_json::from_slice(envelope).map_err(Failure::EnvelopeNotJson)?;
        let manifest = BASE64_STANDARD
            .decode(envelope.manifest)
            .ok()
            .filter(|manifest| !manifest.is_empty())
            .ok_or(Failure::ManifestNotBase64)?;
        let signature = BASE64_STANDARD
            .decode(envelope.signature)
            .ok()
            .filter(|signature| signature.len() == BYTES_OF_A_SIGNATURE)
            .ok_or(Failure::NotASignature)?;
        if !key.proves(&signed_text(&manifest), &signature) {
            return Err(Failure::NotProven);
        }
        let manifest: Self = serde_json::from_slice(&manifest).map_err(Failure::ManifestNotJson)?;
        manifest.check()?;
        Ok(manifest)
    }

    pub fn signed(&self, key: &PrivateKey) -> Result<String, Failure> {
        self.check()?;
        let manifest = serde_json::to_vec(self).map_err(Failure::ManifestNotJson)?;
        let envelope = Envelope {
            signature: BASE64_STANDARD.encode(key.signature_of(&signed_text(&manifest))),
            manifest: BASE64_STANDARD.encode(manifest),
        };
        serde_json::to_string_pretty(&envelope)
            .map(|text| format!("{text}\n"))
            .map_err(Failure::EnvelopeNotJson)
    }

    pub fn file_for(&self, platform: &str) -> Result<&Asset, Failure> {
        self.assets
            .get(platform)
            .ok_or_else(|| Failure::NoFileForThePlatform(self.version.clone(), platform.to_owned()))
    }
}

#[cfg(test)]
mod tests;
