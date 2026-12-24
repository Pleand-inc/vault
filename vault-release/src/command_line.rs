use std::collections::BTreeMap;
use std::ffi::OsString;
use std::fmt;
use vault_update::manifest::is_a_platform;

const START_OF_AN_OPTION: &str = "--";
const OUT: &str = "out";
const VERSION: &str = "version";
const ASSET: &str = "asset";
const KEY_FILE: &str = "key-file";
const PUBLIC_KEY: &str = "pubkey";

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NoCommand,
    NotUnicode(OsString),
    UnknownOption(String),
    NoValueOf(String),
    NotAKeygen,
    NotAManifest,
    NotAVerify,
    NotAnAsset(String),
    PlatformTwice(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoCommand => formatter.write_str(include_str!("usage.txt")),
            Self::NotUnicode(argument) => write!(
                formatter,
                "글자로 읽을 수 없는 인자입니다: {}",
                argument.display()
            ),
            Self::UnknownOption(option) => write!(formatter, "알 수 없는 옵션: {option}"),
            Self::NoValueOf(option) => write!(formatter, "{option} 뒤에 값이 필요합니다"),
            Self::NotAKeygen => formatter.write_str("keygen --out <비밀키 파일>"),
            Self::NotAManifest => {
                formatter.write_str("manifest --version 1.1.N --asset <플랫폼>=<파일> …")
            }
            Self::NotAVerify => formatter.write_str("verify [--pubkey <base64>] <latest.json>"),
            Self::NotAnAsset(text) => write!(
                formatter,
                "--asset 은 <플랫폼>=<파일> 꼴이어야 합니다: {text:?}"
            ),
            Self::PlatformTwice(platform) => {
                write!(formatter, "--asset {platform} 가 두 번 있습니다")
            }
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct ReleaseToSign {
    pub version: String,
    pub files: BTreeMap<String, String>,
    pub key_file: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Act {
    MakeAKey {
        file: String,
    },
    Sign(ReleaseToSign),
    Prove {
        public_key: Option<String>,
        file: String,
    },
}

struct Written {
    options: Vec<(String, String)>,
    words: Vec<String>,
}

fn name_and_value_of(argument: &str) -> (&str, Option<String>) {
    match argument.split_once('=') {
        Some((name, value)) => (name, Some(value.to_owned())),
        None => (argument, None),
    }
}

impl Written {
    fn read(arguments: Vec<String>, known: &[&str]) -> Result<Self, Failure> {
        let mut options = Vec::new();
        let mut arguments = arguments.into_iter().peekable();
        while let Some(argument) = arguments.next_if(|argument| argument.starts_with('-')) {
            let (written, value) = name_and_value_of(&argument);
            let name = written
                .strip_prefix(START_OF_AN_OPTION)
                .filter(|name| known.contains(name))
                .ok_or_else(|| Failure::UnknownOption(written.to_owned()))?;
            let value = value
                .or_else(|| arguments.next())
                .ok_or_else(|| Failure::NoValueOf(written.to_owned()))?;
            options.push((name.to_owned(), value));
        }
        Ok(Self {
            options,
            words: arguments.collect(),
        })
    }

    fn each_of(&self, name: &str) -> Vec<String> {
        self.options
            .iter()
            .filter(|(option, _)| option == name)
            .map(|(_, value)| value.clone())
            .collect()
    }

    fn last_of(&self, name: &str) -> Option<String> {
        self.each_of(name).pop()
    }
}

fn files_in(assets: Vec<String>) -> Result<BTreeMap<String, String>, Failure> {
    let mut files = BTreeMap::new();
    for asset in assets {
        let (platform, file) = asset
            .split_once('=')
            .filter(|(platform, file)| is_a_platform(platform) && !file.is_empty())
            .ok_or_else(|| Failure::NotAnAsset(asset.clone()))?;
        if files.insert(platform.to_owned(), file.to_owned()).is_some() {
            return Err(Failure::PlatformTwice(platform.to_owned()));
        }
    }
    Ok(files)
}

fn keygen(arguments: Vec<String>) -> Result<Act, Failure> {
    let written = Written::read(arguments, &[OUT])?;
    written
        .last_of(OUT)
        .filter(|file| !file.is_empty() && written.words.is_empty())
        .map(|file| Act::MakeAKey { file })
        .ok_or(Failure::NotAKeygen)
}

fn manifest(arguments: Vec<String>) -> Result<Act, Failure> {
    let written = Written::read(arguments, &[VERSION, ASSET, KEY_FILE])?;
    let files = files_in(written.each_of(ASSET))?;
    if files.is_empty() || !written.words.is_empty() {
        return Err(Failure::NotAManifest);
    }
    Ok(Act::Sign(ReleaseToSign {
        version: written.last_of(VERSION).unwrap_or_default(),
        files,
        key_file: written.last_of(KEY_FILE).filter(|file| !file.is_empty()),
    }))
}

fn verify(arguments: Vec<String>) -> Result<Act, Failure> {
    let written = Written::read(arguments, &[PUBLIC_KEY])?;
    match written.words.as_slice() {
        [file] => Ok(Act::Prove {
            public_key: written.last_of(PUBLIC_KEY),
            file: file.clone(),
        }),
        _ => Err(Failure::NotAVerify),
    }
}

pub fn act_of(arguments: impl Iterator<Item = OsString>) -> Result<Act, Failure> {
    let mut arguments = arguments
        .map(|argument| argument.into_string().map_err(Failure::NotUnicode))
        .collect::<Result<Vec<_>, _>>()?
        .into_iter();
    let command = arguments.next().unwrap_or_default();
    let arguments = arguments.collect();
    match command.as_str() {
        "keygen" => keygen(arguments),
        "manifest" => manifest(arguments),
        "verify" => verify(arguments),
        _ => Err(Failure::NoCommand),
    }
}

#[cfg(test)]
mod tests {
    use super::{act_of, Act, Failure, ReleaseToSign};
    use std::collections::BTreeMap;
    use std::ffi::OsString;

    fn written(line: &[&str]) -> Result<Act, Failure> {
        act_of(line.iter().map(OsString::from))
    }

    fn unknown(option: &str) -> Failure {
        Failure::UnknownOption(option.to_owned())
    }

    fn no_asset(text: &str) -> Failure {
        Failure::NotAnAsset(text.to_owned())
    }

    #[test]
    fn an_option_takes_its_value_in_both_forms_and_the_last_one_counts() {
        let line = [
            "manifest",
            "--version=1.1.8",
            "--version",
            "1.1.9",
            "--asset=darwin-arm64=a=b",
            "--key-file",
            "key",
        ];

        assert_eq!(
            written(&line),
            Ok(Act::Sign(ReleaseToSign {
                version: String::from("1.1.9"),
                files: BTreeMap::from([(String::from("darwin-arm64"), String::from("a=b"))]),
                key_file: Some(String::from("key")),
            }))
        );
    }

    #[test]
    fn an_empty_file_of_a_key_counts_as_none_and_an_empty_public_key_does_not() {
        let Ok(Act::Sign(release)) =
            written(&["manifest", "--asset", "darwin-arm64=a", "--key-file="])
        else {
            panic!("no manifest");
        };
        assert_eq!(release.key_file, None);
        for (line, public_key) in [
            (&["verify", "--pubkey", "", "latest.json"][..], Some("")),
            (&["verify", "latest.json"], None),
        ] {
            assert_eq!(
                written(line),
                Ok(Act::Prove {
                    public_key: public_key.map(String::from),
                    file: String::from("latest.json"),
                })
            );
        }
    }

    #[test]
    fn a_line_of_another_form_is_refused() {
        for (line, failure) in [
            ("", Failure::NoCommand),
            ("publish", Failure::NoCommand),
            ("keygen", Failure::NotAKeygen),
            ("keygen --out=", Failure::NotAKeygen),
            ("keygen --out key more", Failure::NotAKeygen),
            ("keygen --out", Failure::NoValueOf(String::from("--out"))),
            ("keygen --pubkey=a", unknown("--pubkey")),
            ("keygen -out key", unknown("-out")),
            ("manifest --version 1.1.9", Failure::NotAManifest),
            (
                "manifest --asset darwin-arm64=a more",
                Failure::NotAManifest,
            ),
            ("manifest --asset macOS=a", no_asset("macOS=a")),
            ("manifest --asset darwin-arm64=", no_asset("darwin-arm64=")),
            ("manifest --asset darwin-arm64", no_asset("darwin-arm64")),
            (
                "manifest --asset darwin-arm64=a --asset darwin-arm64=b",
                Failure::PlatformTwice(String::from("darwin-arm64")),
            ),
            ("verify", Failure::NotAVerify),
            ("verify latest.json --pubkey a", Failure::NotAVerify),
        ] {
            let words: Vec<&str> = line.split_whitespace().collect();

            assert_eq!(written(&words), Err(failure), "{line}");
        }
    }
}
