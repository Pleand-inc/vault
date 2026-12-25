use crate::client::{self, Answer, Client};
use crate::folder::{self, is_a_token_of_a_folder, Folder};
use crate::github::{self, Release, Repository};
use crate::manifest::{LONGEST_ENVELOPE, NAME_OF_THE_MANIFEST};
use crate::source::Source;
use std::fmt;

#[derive(Debug)]
pub enum Failure {
    Folder(folder::Failure),
    Repository(github::Failure),
    Received(client::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Folder(cause) => cause.fmt(formatter),
            Self::Repository(cause) => cause.fmt(formatter),
            Self::Received(cause) => cause.fmt(formatter),
        }
    }
}

pub struct Access {
    pub token: String,
    pub api_of_github: String,
}

enum Files {
    OfAFolder(Folder),
    OfARelease(Repository, Release),
}

impl Files {
    fn found_at(source: &Source, access: Access, client: &Client) -> Result<Self, Failure> {
        match source {
            Source::Folder(address) => Ok(Self::OfAFolder(Folder {
                address: address.clone(),
                token: access.token,
            })),
            Source::Repository { owner, name } => {
                let repository = Repository {
                    name: source.to_string(),
                    path: format!("{owner}/{name}"),
                    token: Some(access.token)
                        .filter(|token| !is_a_token_of_a_folder(token))
                        .unwrap_or_default(),
                    api: access.api_of_github,
                };
                let release = repository
                    .latest_release(client)
                    .map_err(Failure::Repository)?;
                Ok(Self::OfARelease(repository, release))
            }
        }
    }

    fn answer_with(&self, client: &Client, name: &str) -> Result<Answer, Failure> {
        match self {
            Self::OfAFolder(folder) => folder.answer_with(client, name).map_err(Failure::Folder),
            Self::OfARelease(repository, release) => repository
                .file_of(release, name)
                .and_then(|file| repository.answer_with(client, file))
                .map_err(Failure::Repository),
        }
    }
}

pub struct Latest {
    pub envelope: Vec<u8>,
    client: Client,
    files: Files,
}

impl Latest {
    pub fn at(source: &Source, access: Access, client: Client) -> Result<Self, Failure> {
        let files = Files::found_at(source, access, &client)?;
        let envelope = files
            .answer_with(&client, NAME_OF_THE_MANIFEST)?
            .bytes_of(NAME_OF_THE_MANIFEST, LONGEST_ENVELOPE)
            .map_err(Failure::Received)?;
        Ok(Self {
            envelope,
            client,
            files,
        })
    }

    pub fn answer_with(&self, name: &str) -> Result<Answer, Failure> {
        self.files.answer_with(&self.client, name)
    }
}
