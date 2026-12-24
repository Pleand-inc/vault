use crate::client::{self, Answer, Client, Header};
use crate::manifest::{LARGEST_FILE, LONGEST_ENVELOPE, NAME_OF_THE_MANIFEST};
use serde::Deserialize;
use std::fmt;
use time::{OffsetDateTime, UtcOffset};

pub const ADDRESS_OF_THE_API: &str = "https://api.github.com";

const LONGEST_RELEASE: usize = 1 << 20;
const NAME_OF_A_RELEASE: &str = "GitHub API 응답";
const JSON_OF_GITHUB: &str = "application/vnd.github+json";
const BYTES_OF_A_FILE: &str = "application/octet-stream";
const VERSION_OF_THE_API: &str = "2022-11-28";
const MOST_REDIRECTS: usize = 10;

#[derive(Debug)]
pub enum Failure {
    Request(client::Failure),
    TokenRefused,
    NoRequestLeft {
        until: Option<String>,
        with_a_token: bool,
    },
    ReadingRefused(String),
    NoReleaseWithoutAToken(String),
    NoReleaseWithAToken(String),
    AnotherStatus(u16),
    NotARelease(serde_json::Error),
    NoManifest {
        repository: String,
        release: String,
    },
    NoFile {
        repository: String,
        release: String,
        name: String,
    },
    FileTooLarge(String, i64),
    FileOfAnotherHost {
        name: String,
        address: String,
    },
    FileNotGiven(String, Box<Failure>),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Request(cause) => cause.fmt(formatter),
            Self::TokenRefused => formatter.write_str(
                "GitHub 토큰이 올바르지 않거나 만료되었습니다. vault update-source --token 으로 다시 넣으세요",
            ),
            Self::NoRequestLeft {
                until,
                with_a_token,
            } => {
                formatter.write_str("GitHub API 사용 한도를 넘었습니다")?;
                if let Some(until) = until {
                    write!(formatter, " ({until} 에 풀림)")?;
                }
                if !with_a_token {
                    formatter.write_str(
                        ". 토큰을 넣으면 한도가 늘어납니다: vault update-source --token",
                    )?;
                }
                Ok(())
            }
            Self::ReadingRefused(repository) => write!(
                formatter,
                "GitHub 이 {repository} 읽기를 거부했습니다 (HTTP 403). 토큰의 권한을 확인하세요"
            ),
            Self::NoReleaseWithoutAToken(repository) => write!(
                formatter,
                "{repository} 의 릴리스를 찾지 못했습니다. 비공개 저장소라면 읽기 토큰이 필요합니다: vault update-source --token"
            ),
            Self::NoReleaseWithAToken(repository) => write!(
                formatter,
                "{repository} 에 릴리스가 아직 없거나, 토큰에 이 저장소 읽기 권한이 없습니다"
            ),
            Self::AnotherStatus(status) => write!(formatter, "GitHub API: HTTP {status}"),
            Self::NotARelease(cause) => {
                write!(formatter, "GitHub 릴리스 응답을 읽지 못했습니다: {cause}")
            }
            Self::NoManifest {
                repository,
                release,
            } => write!(
                formatter,
                "{repository} 의 최신 릴리스({release})에 latest.json 이 없습니다"
            ),
            Self::NoFile {
                repository,
                release,
                name,
            } => write!(
                formatter,
                "{repository} 의 릴리스({release})에 {name} 이 없습니다"
            ),
            Self::FileTooLarge(name, size) => {
                write!(formatter, "{name} 이 너무 큽니다 ({size}바이트)")
            }
            Self::FileOfAnotherHost { name, address } => write!(
                formatter,
                "{name} 의 주소가 GitHub API 가 아닙니다: {address}"
            ),
            Self::FileNotGiven(name, cause) => write!(formatter, "{name} 받기: {cause}"),
        }
    }
}

#[derive(Clone, Default, Deserialize)]
#[serde(default)]
pub struct FileOfARelease {
    name: String,
    url: String,
    size: i64,
}

impl FileOfARelease {
    fn is_too_large(&self) -> bool {
        if self.name == NAME_OF_THE_MANIFEST {
            usize::try_from(self.size).is_ok_and(|size| size > LONGEST_ENVELOPE)
        } else {
            self.size > LARGEST_FILE
        }
    }
}

#[derive(Default, Deserialize)]
#[serde(default)]
pub struct Release {
    tag_name: String,
    assets: Vec<FileOfARelease>,
}

struct Asked {
    address: String,
    accepted: &'static str,
}

fn hour_and_minute_of(seconds: &str) -> Option<String> {
    let moment = OffsetDateTime::from_unix_timestamp(seconds.parse().ok()?).ok()?;
    let here = moment.to_offset(UtcOffset::local_offset_at(moment).ok()?);
    Some(format!("{:02}:{:02}", here.hour(), here.minute()))
}

fn address_after(address: &str, to: &str) -> String {
    let host_ends_at = address
        .match_indices('/')
        .nth(2)
        .map(|(position, _)| position);
    let host = host_ends_at.and_then(|end| address.get(..end));
    match host {
        Some(host) if to.starts_with('/') => format!("{host}{to}"),
        Some(_) | None => to.to_owned(),
    }
}

pub struct Repository {
    pub name: String,
    pub path: String,
    pub token: String,
    pub api: String,
}

impl Repository {
    fn is_of_the_api(&self, address: &str) -> bool {
        address
            .strip_prefix(&self.api)
            .is_some_and(|after| after.starts_with('/'))
    }

    fn headers_of(&self, asked: &Asked) -> Vec<Header> {
        let mut headers = vec![
            ("Accept", asked.accepted.to_owned()),
            ("X-GitHub-Api-Version", VERSION_OF_THE_API.to_owned()),
        ];
        if !self.token.is_empty() && self.is_of_the_api(&asked.address) {
            headers.push(("Authorization", format!("Bearer {}", self.token)));
        }
        headers
    }

    fn checked(&self, answer: Answer) -> Result<Answer, Failure> {
        let with_a_token = !self.token.is_empty();
        let repository = || self.name.clone();
        match answer.status {
            200 => Ok(answer),
            401 => Err(Failure::TokenRefused),
            403 | 429 if answer.header("x-ratelimit-remaining") == "0" => {
                Err(Failure::NoRequestLeft {
                    until: hour_and_minute_of(answer.header("x-ratelimit-reset")),
                    with_a_token,
                })
            }
            403 => Err(Failure::ReadingRefused(repository())),
            404 if with_a_token => Err(Failure::NoReleaseWithAToken(repository())),
            404 => Err(Failure::NoReleaseWithoutAToken(repository())),
            status => Err(Failure::AnotherStatus(status)),
        }
    }

    fn ask(&self, client: &Client, mut asked: Asked) -> Result<Answer, Failure> {
        let mut redirects_left = MOST_REDIRECTS;
        loop {
            let answer = client
                .get(&asked.address, &self.headers_of(&asked))
                .map_err(Failure::Request)?;
            let to = answer.header("location");
            if !answer.sends_elsewhere() || to.is_empty() || redirects_left == 0 {
                return self.checked(answer);
            }
            asked.address = address_after(&asked.address, to);
            redirects_left -= 1;
        }
    }

    pub fn latest_release(&self, client: &Client) -> Result<Release, Failure> {
        let asked = Asked {
            address: format!("{}/repos/{}/releases/latest", self.api, self.path),
            accepted: JSON_OF_GITHUB,
        };
        let release = self
            .ask(client, asked)?
            .bytes_of(NAME_OF_A_RELEASE, LONGEST_RELEASE)
            .map_err(Failure::Request)?;
        serde_json::from_slice(&release).map_err(Failure::NotARelease)
    }

    pub fn file_of(&self, release: &Release, name: &str) -> Result<FileOfARelease, Failure> {
        let file = release.assets.iter().find(|file| file.name == name);
        match file {
            Some(file) if file.is_too_large() => {
                Err(Failure::FileTooLarge(file.name.clone(), file.size))
            }
            Some(file) if self.is_of_the_api(&file.url) => Ok(file.clone()),
            Some(file) => Err(Failure::FileOfAnotherHost {
                name: file.name.clone(),
                address: file.url.clone(),
            }),
            None if name == NAME_OF_THE_MANIFEST => Err(Failure::NoManifest {
                repository: self.name.clone(),
                release: release.tag_name.clone(),
            }),
            None => Err(Failure::NoFile {
                repository: self.name.clone(),
                release: release.tag_name.clone(),
                name: name.to_owned(),
            }),
        }
    }

    pub fn answer_with(&self, client: &Client, file: FileOfARelease) -> Result<Answer, Failure> {
        let asked = Asked {
            address: file.url,
            accepted: BYTES_OF_A_FILE,
        };
        self.ask(client, asked).map_err(|cause| {
            if matches!(cause, Failure::Request(_)) {
                cause
            } else {
                Failure::FileNotGiven(file.name, Box::new(cause))
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::{address_after, FileOfARelease, Release, Repository};

    const API: &str = "https://api.example.com";

    fn repository() -> Repository {
        Repository {
            name: String::from("github:example/vault"),
            path: String::from("example/vault"),
            token: String::new(),
            api: API.to_owned(),
        }
    }

    fn refusal_of(name: &str, size: i64, url: &str) -> Option<String> {
        let release = Release {
            tag_name: String::from("v1.1.9"),
            assets: vec![FileOfARelease {
                name: name.to_owned(),
                url: url.to_owned(),
                size,
            }],
        };
        let found = repository().file_of(&release, name);
        found.err().map(|cause| cause.to_string())
    }

    #[test]
    fn a_file_is_taken_from_the_address_of_the_api_alone() {
        assert_eq!(refusal_of("a.exe", 1, "https://api.example.com/a"), None);
        for address in [
            "https://api.example.com.other.example/a",
            "https://other.example.com/a",
        ] {
            assert_eq!(
                refusal_of("a.exe", 1, address),
                Some(format!("a.exe 의 주소가 GitHub API 가 아닙니다: {address}"))
            );
        }
    }

    #[test]
    fn a_file_that_the_release_calls_too_large_is_not_asked_for() {
        for (name, largest) in [("latest.json", 65_536), ("a.exe", 209_715_200)] {
            assert_eq!(refusal_of(name, largest, "https://api.example.com/a"), None);
            assert_eq!(
                refusal_of(name, largest + 1, "https://api.example.com/a"),
                Some(format!("{name} 이 너무 큽니다 ({}바이트)", largest + 1))
            );
        }
    }

    #[test]
    fn a_path_alone_stays_at_the_host_that_answered() {
        for (to, next) in [
            ("/repositories/1", "https://api.example.com/repositories/1"),
            (
                "https://objects.example.com/a",
                "https://objects.example.com/a",
            ),
        ] {
            assert_eq!(address_after("https://api.example.com/repos/a", to), next);
        }
    }
}
