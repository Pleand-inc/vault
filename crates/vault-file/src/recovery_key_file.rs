use crate::access::{make_the_folder, new_file, FOR_EACH_READER, FOR_THE_USER_ALONE};
use crate::place::{self, absolute_path_from, Folders};
use crate::settings::{self, remember_the_folder_of_a_recovery_key};
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use time::OffsetDateTime;
use zeroize::Zeroizing;

const NOTICE: &str = include_str!("../../../extension/src/recovery-readme.md");
const START_OF_A_NOTICE: &[u8] = b"<!-- vault-recovery-folder -->";
const CHARACTERS_OF_AN_ID: usize = 8;
const MOST_FILES_OF_A_MINUTE: u32 = 99;

#[derive(Debug)]
pub enum Failure {
    NoPath(place::Failure),
    FolderNotMade(io::Error),
    NoticeNotRead(io::Error),
    NoticeNotWritten(io::Error),
    NotMade(io::Error),
    NotWritten(io::Error),
    PartOfItLeft(io::Error, io::Error),
    EachNameIsTaken(PathBuf),
}

#[derive(Debug, PartialEq, Eq)]
pub enum Readme {
    IsTheNotice,
    IsOfThePerson,
}

pub struct Saved {
    pub file: PathBuf,
    pub readme: Readme,
    pub remembered: Result<(), settings::Failure>,
}

pub struct IssuedKey {
    pub key: Zeroizing<String>,
    pub id_of_the_vault: String,
    pub moment: OffsetDateTime,
}

fn readme_in(folder: &Path) -> Result<Readme, Failure> {
    let path = folder.join("README.md");
    match fs::read(&path) {
        Ok(text) if text.starts_with(START_OF_A_NOTICE) => Ok(Readme::IsTheNotice),
        Ok(_of_the_person) => Ok(Readme::IsOfThePerson),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => {
            new_file(&path, FOR_EACH_READER)
                .and_then(|mut readme| readme.write_all(NOTICE.as_bytes()))
                .map_err(Failure::NoticeNotWritten)?;
            Ok(Readme::IsTheNotice)
        }
        Err(cause) => Err(Failure::NoticeNotRead(cause)),
    }
}

fn write_a_new_file(path: &Path, text: &str) -> Result<(), Failure> {
    let mut file = new_file(path, FOR_THE_USER_ALONE).map_err(Failure::NotMade)?;
    let written = file
        .write_all(text.as_bytes())
        .and_then(|()| file.sync_all());
    drop(file);
    written.map_err(|cause| match fs::remove_file(path) {
        Ok(()) => Failure::NotWritten(cause),
        Err(left) => Failure::PartOfItLeft(cause, left),
    })
}

fn is_taken(failure: &Failure) -> bool {
    matches!(failure, Failure::NotMade(cause) if cause.kind() == io::ErrorKind::AlreadyExists)
}

impl IssuedKey {
    #[must_use]
    pub fn text(&self) -> Zeroizing<String> {
        let id: String = self
            .id_of_the_vault
            .chars()
            .take(CHARACTERS_OF_AN_ID)
            .collect();
        let moment = self.moment;
        Zeroizing::new(format!(
            "vault 복구 키
발급: {:04}-{:02}-{:02} {:02}:{:02}
금고 ID: {id}

{}

이 키가 있으면 마스터 비밀번호 없이 금고를 열 수 있습니다.
비밀번호를 잊었을 때: vault master recover --key-file <이 파일>  (또는 확장 설정의 '복구 키로 재설정')
복구 키를 새로 발급하거나 복구에 쓰면 이 파일의 키는 더 이상 통하지 않습니다.
",
            moment.year(),
            u8::from(moment.month()),
            moment.day(),
            moment.hour(),
            moment.minute(),
            self.key.as_str(),
        ))
    }

    fn name_of_the_file(&self, number: u32) -> String {
        let moment = self.moment;
        let name = format!(
            "vault-recovery-key-{:04}{:02}{:02}-{:02}{:02}",
            moment.year(),
            u8::from(moment.month()),
            moment.day(),
            moment.hour(),
            moment.minute()
        );
        if number == 1 {
            format!("{name}.txt")
        } else {
            format!("{name}-{number}.txt")
        }
    }

    fn write_into(&self, folder: &Path) -> Result<PathBuf, Failure> {
        let text = self.text();
        for number in 1..=MOST_FILES_OF_A_MINUTE {
            let path = folder.join(self.name_of_the_file(number));
            match write_a_new_file(&path, &text) {
                Ok(()) => return Ok(path),
                Err(failure) if is_taken(&failure) => {}
                Err(failure) => return Err(failure),
            }
        }
        Err(Failure::EachNameIsTaken(folder.to_owned()))
    }

    pub fn save(&self, folders: &Folders, written_folder: &str) -> Result<Saved, Failure> {
        let folder = absolute_path_from(written_folder, &folders.home).map_err(Failure::NoPath)?;
        make_the_folder(&folder).map_err(Failure::FolderNotMade)?;
        let readme = readme_in(&folder)?;
        let file = self.write_into(&folder)?;
        Ok(Saved {
            file,
            readme,
            remembered: remember_the_folder_of_a_recovery_key(folders, &folder),
        })
    }
}
