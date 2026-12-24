use crate::client;
use crate::folders::{self, delete_folders_in, folder_of_the_downloads, new_folder};
use crate::manifest::{self, platform_of_this_program, Asset, NAME_OF_THE_MANIFEST};
use crate::reading;
use crate::updates::{self, Found, Updates};
use crate::version::is_newer;
use std::fmt;
use std::fs::{self, Metadata};
use std::io::{self, Write};
use std::path::PathBuf;
use std::time::Duration;
use vault_file::access::{new_file, FOR_THE_USER_ALONE};

const LIFE_OF_A_DOWNLOAD: Duration = Duration::from_hours(1);

#[derive(Debug)]
pub enum Failure {
    NotFound(updates::Failure),
    NothingNewer(String),
    NoFile(manifest::Failure),
    Folder(folders::Failure),
    NotStored(PathBuf, io::Error),
    NotGiven(reading::Failure),
    NotReceived(client::Failure),
    FolderLeft(Box<Failure>, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotFound(cause) => cause.fmt(formatter),
            Self::NothingNewer(version) => {
                write!(formatter, "이미 최신 버전입니다 ({version})")
            }
            Self::NoFile(cause) => cause.fmt(formatter),
            Self::Folder(cause) => cause.fmt(formatter),
            Self::NotStored(file, cause) => {
                write!(formatter, "{} 를 쓰지 못했습니다 ({cause})", file.display())
            }
            Self::NotGiven(cause) => cause.fmt(formatter),
            Self::NotReceived(cause) => cause.fmt(formatter),
            Self::FolderLeft(failure, cause) => write!(
                formatter,
                "{failure}. 받던 폴더를 지우지 못했습니다 ({cause})"
            ),
        }
    }
}

pub struct Downloaded {
    pub version: String,
    pub name: String,
    pub folder: PathBuf,
    pub file: PathBuf,
    pub latest_json: PathBuf,
}

fn is_of_an_earlier_download(metadata: &Metadata) -> bool {
    metadata
        .modified()
        .is_ok_and(|changed| changed.elapsed().is_ok_and(|age| age > LIFE_OF_A_DOWNLOAD))
}

impl Downloaded {
    fn into_folder(folder: PathBuf, version: &str, asset: &Asset) -> Self {
        Self {
            version: version.to_owned(),
            name: asset.name.clone(),
            file: folder.join(&asset.name),
            latest_json: folder.join(NAME_OF_THE_MANIFEST),
            folder,
        }
    }

    fn fill(&self, found: &Found, asset: &Asset) -> Result<(), Failure> {
        let not_stored = |file: &PathBuf, cause| Failure::NotStored(file.clone(), cause);
        new_file(&self.latest_json, FOR_THE_USER_ALONE)
            .and_then(|mut file| file.write_all(&found.latest.envelope))
            .map_err(|cause| not_stored(&self.latest_json, cause))?;
        let mut file = new_file(&self.file, FOR_THE_USER_ALONE)
            .map_err(|cause| not_stored(&self.file, cause))?;
        found
            .latest
            .answer_with(&asset.name)
            .map_err(Failure::NotGiven)?
            .store(asset, &mut file)
            .map_err(Failure::NotReceived)
    }
}

impl Updates {
    pub fn download(&self) -> Result<Downloaded, Failure> {
        let found = self
            .find_within(self.build.times.of_a_download)
            .map_err(Failure::NotFound)?;
        let version = &found.manifest.version;
        self.keep_what_was_found(version);
        if !is_newer(version, &self.build.version) {
            return Err(Failure::NothingNewer(self.build.version.clone()));
        }
        let asset = found
            .manifest
            .file_for(&platform_of_this_program())
            .map_err(Failure::NoFile)?;
        let downloads =
            folder_of_the_downloads(&self.surroundings.folders.home, self.surroundings.value_of)
                .map_err(Failure::Folder)?;
        delete_folders_in(&downloads, is_of_an_earlier_download);
        let folder = new_folder(&downloads, "").map_err(Failure::Folder)?;
        let downloaded = Downloaded::into_folder(folder, version, asset);
        match downloaded.fill(&found, asset) {
            Ok(()) => Ok(downloaded),
            Err(failure) => Err(match fs::remove_dir_all(&downloaded.folder) {
                Ok(()) => failure,
                Err(cause) => Failure::FolderLeft(Box::new(failure), cause),
            }),
        }
    }
}
