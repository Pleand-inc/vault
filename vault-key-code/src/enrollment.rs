use crate::code::SECRET_BYTES;
use crate::places::Places;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::fs::{self, DirBuilder, File, OpenOptions, Permissions};
use std::io::{self, Write};
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt};
use std::path::PathBuf;
use vault_key::vault_file::KEY_BYTES;
use zeroize::Zeroizing;

const MODE_OF_THE_FOLDER: u32 = 0o700;
const MODE_OF_THE_FILE: u32 = 0o600;

#[derive(Debug)]
pub enum Failure {
    FolderNotMade(io::Error),
    FolderNotClosed(io::Error),
    LockNotOpened(io::Error),
    LockNotTaken(io::Error),
    NotRead(io::Error),
    NotAnEnrollment(serde_json::Error),
    NotSerialized(serde_json::Error),
    NotWritten(io::Error),
    NotDeleted(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FolderNotMade(cause) => {
                write!(formatter, "등록 폴더를 만들지 못했습니다: {cause}")
            }
            Self::FolderNotClosed(cause) => {
                write!(
                    formatter,
                    "등록 폴더의 권한을 0700 으로 바꾸지 못했습니다: {cause}"
                )
            }
            Self::LockNotOpened(cause) => {
                write!(formatter, "등록의 잠금 파일을 열지 못했습니다: {cause}")
            }
            Self::LockNotTaken(cause) => write!(formatter, "등록을 잠그지 못했습니다: {cause}"),
            Self::NotRead(cause) => write!(formatter, "등록 파일을 읽지 못했습니다: {cause}"),
            Self::NotAnEnrollment(cause) => {
                write!(formatter, "등록 파일의 형식이 아닙니다: {cause}")
            }
            Self::NotSerialized(cause) => {
                write!(
                    formatter,
                    "등록 파일에 쓸 내용을 만들지 못했습니다: {cause}"
                )
            }
            Self::NotWritten(cause) => write!(formatter, "등록 파일을 쓰지 못했습니다: {cause}"),
            Self::NotDeleted(cause) => write!(formatter, "등록 파일을 지우지 못했습니다: {cause}"),
        }
    }
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Enrollment {
    pub user: u32,
    pub vault_file: PathBuf,
    pub vault_id: String,
    pub vault_key: Zeroizing<[u8; KEY_BYTES]>,
    pub secret: Zeroizing<[u8; SECRET_BYTES]>,
    pub last_step: u64,
    pub wrong_codes: u32,
}

pub struct Lock {
    _held_while_it_is_open: File,
}

fn lock_at(places: &Places) -> io::Result<File> {
    OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .mode(MODE_OF_THE_FILE)
        .open(&places.lock)
}

fn held(file: File) -> Result<Lock, Failure> {
    file.lock().map_err(Failure::LockNotTaken)?;
    Ok(Lock {
        _held_while_it_is_open: file,
    })
}

pub fn lock_for_writing(places: &Places) -> Result<Lock, Failure> {
    match DirBuilder::new()
        .mode(MODE_OF_THE_FOLDER)
        .create(&places.enrollment_folder)
    {
        Ok(()) => Ok(()),
        Err(cause) if cause.kind() == io::ErrorKind::AlreadyExists => Ok(()),
        Err(cause) => Err(Failure::FolderNotMade(cause)),
    }?;
    held(lock_at(places).map_err(Failure::LockNotOpened)?)
}

pub fn lock_if_enrolled(places: &Places) -> Result<Option<Lock>, Failure> {
    match lock_at(places) {
        Ok(file) => held(file).map(Some),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(Failure::LockNotOpened(cause)),
    }
}

pub fn read(places: &Places, _lock: &Lock) -> Result<Option<Enrollment>, Failure> {
    match fs::read(&places.enrollment_file) {
        Ok(bytes) => serde_json::from_slice(&Zeroizing::new(bytes))
            .map(Some)
            .map_err(Failure::NotAnEnrollment),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(Failure::NotRead(cause)),
    }
}

pub fn write(places: &Places, enrollment: &Enrollment, _lock: &Lock) -> Result<(), Failure> {
    fs::set_permissions(
        &places.enrollment_folder,
        Permissions::from_mode(MODE_OF_THE_FOLDER),
    )
    .map_err(Failure::FolderNotClosed)?;
    let text = Zeroizing::new(serde_json::to_vec(enrollment).map_err(Failure::NotSerialized)?);
    let mut file = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(MODE_OF_THE_FILE)
        .open(&places.enrollment_file)
        .map_err(Failure::NotWritten)?;
    file.set_permissions(Permissions::from_mode(MODE_OF_THE_FILE))
        .map_err(Failure::NotWritten)?;
    file.write_all(&text).map_err(Failure::NotWritten)
}

pub fn delete(places: &Places, _lock: &Lock) -> Result<(), Failure> {
    match fs::remove_file(&places.enrollment_file) {
        Ok(()) => Ok(()),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(cause) => Err(Failure::NotDeleted(cause)),
    }
}
