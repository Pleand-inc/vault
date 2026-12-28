use super::code::SECRET_BYTES;
use super::places::Places;
use rustix::fs::{Mode, OFlags};
use serde::{Deserialize, Serialize};
use std::fmt;
use std::fs::{self, DirBuilder, File, Metadata, OpenOptions, Permissions};
use std::io::{self, Read, Write};
use std::os::unix::fs::{DirBuilderExt, MetadataExt, OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use vault_key::vault_file::KEY_BYTES;
use zeroize::Zeroizing;

const MODE_OF_THE_CODE_FOLDER: u32 = 0o755;
const MODE_OF_THE_FOLDER: u32 = 0o700;
const MODE_OF_A_FILE: u32 = 0o600;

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
    NotGiven(io::Error),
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
            Self::NotGiven(cause) => write!(
                formatter,
                "등록 파일을 코드를 확인할 계정의 것으로 바꾸지 못했습니다: {cause}"
            ),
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

fn none_when_missing<Value>(result: io::Result<Value>) -> io::Result<Option<Value>> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(cause),
    }
}

fn is_a_file_with_one_name(metadata: &Metadata) -> bool {
    metadata.is_file() && metadata.nlink() == 1
}

fn opened_without_following_a_link(path: &Path, flags: OFlags) -> io::Result<File> {
    rustix::fs::open(
        path,
        flags | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        Mode::from_raw_mode(0o600),
    )
    .map(File::from)
    .map_err(io::Error::from)
}

fn lock_opened(places: &Places) -> io::Result<File> {
    let there = none_when_missing(fs::symlink_metadata(&places.lock))?;
    if there.is_some_and(|metadata| !is_a_file_with_one_name(&metadata)) {
        fs::remove_file(&places.lock)?;
    }
    opened_without_following_a_link(&places.lock, OFlags::RDWR | OFlags::CREATE)
}

fn is_still_the_lock(file: &File, places: &Places) -> io::Result<bool> {
    let held = file.metadata()?;
    let there = none_when_missing(fs::symlink_metadata(&places.lock))?;
    Ok(there.is_some_and(|there| (there.dev(), there.ino()) == (held.dev(), held.ino())))
}

pub fn lock_if_enrolled(places: &Places) -> Result<Option<Lock>, Failure> {
    loop {
        let Some(file) = none_when_missing(lock_opened(places)).map_err(Failure::LockNotOpened)?
        else {
            return Ok(None);
        };
        file.lock().map_err(Failure::LockNotTaken)?;
        if is_still_the_lock(&file, places).map_err(Failure::LockNotTaken)? {
            return Ok(Some(Lock {
                _held_while_it_is_open: file,
            }));
        }
    }
}

fn make_the_code_folder(code_folder: &Path) -> io::Result<()> {
    if none_when_missing(fs::metadata(code_folder))?.is_some() {
        return Ok(());
    }
    code_folder.parent().map_or(Ok(()), make_the_code_folder)?;
    fs::create_dir(code_folder)?;
    fs::set_permissions(code_folder, Permissions::from_mode(MODE_OF_THE_CODE_FOLDER))
}

fn make_the_folders(places: &Places) -> io::Result<()> {
    make_the_code_folder(&places.code_folder)?;
    match DirBuilder::new()
        .mode(MODE_OF_THE_FOLDER)
        .create(&places.enrollment_folder)
    {
        Err(cause) if cause.kind() != io::ErrorKind::AlreadyExists => Err(cause),
        Ok(()) | Err(_) => Ok(()),
    }
}

pub fn lock_for_writing(places: &Places) -> Result<Lock, Failure> {
    loop {
        make_the_folders(places).map_err(Failure::FolderNotMade)?;
        if let Some(lock) = lock_if_enrolled(places)? {
            return Ok(lock);
        }
    }
}

pub fn is_there(places: &Places) -> Result<bool, Failure> {
    none_when_missing(fs::symlink_metadata(&places.enrollment_file))
        .map(|found| found.is_some())
        .map_err(Failure::NotRead)
}

fn bytes_of(file: &Path) -> io::Result<Zeroizing<Vec<u8>>> {
    let mut bytes = Zeroizing::new(Vec::new());
    opened_without_following_a_link(file, OFlags::RDONLY)?.read_to_end(&mut bytes)?;
    Ok(bytes)
}

pub fn read(places: &Places, _lock: &Lock) -> Result<Option<Enrollment>, Failure> {
    none_when_missing(bytes_of(&places.enrollment_file))
        .map_err(Failure::NotRead)?
        .map(|bytes| serde_json::from_slice(&bytes).map_err(Failure::NotAnEnrollment))
        .transpose()
}

fn put_in_the_place_of_the_old_one(places: &Places, text: &[u8]) -> io::Result<()> {
    none_when_missing(fs::remove_file(&places.file_being_written))?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(MODE_OF_A_FILE)
        .open(&places.file_being_written)?;
    file.set_permissions(Permissions::from_mode(MODE_OF_A_FILE))?;
    file.write_all(text)?;
    fs::rename(&places.file_being_written, &places.enrollment_file)
}

pub fn write(places: &Places, enrollment: &Enrollment, _lock: &Lock) -> Result<(), Failure> {
    fs::set_permissions(
        &places.enrollment_folder,
        Permissions::from_mode(MODE_OF_THE_FOLDER),
    )
    .map_err(Failure::FolderNotClosed)?;
    let text = Zeroizing::new(serde_json::to_vec(enrollment).map_err(Failure::NotSerialized)?);
    put_in_the_place_of_the_old_one(places, &text).map_err(Failure::NotWritten)
}

fn file_to_give(path: &Path) -> io::Result<Option<File>> {
    if !is_a_file_with_one_name(&fs::symlink_metadata(path)?) {
        return Ok(None);
    }
    let file = opened_without_following_a_link(path, OFlags::RDONLY | OFlags::NONBLOCK)?;
    Ok(is_a_file_with_one_name(&file.metadata()?).then_some(file))
}

fn given(places: &Places, give_one: impl Fn(&File) -> io::Result<()>) -> io::Result<()> {
    for entry in fs::read_dir(&places.enrollment_folder)? {
        if let Some(file) = file_to_give(&entry?.path())? {
            give_one(&file)?;
        }
    }
    let folder = opened_without_following_a_link(
        &places.enrollment_folder,
        OFlags::RDONLY | OFlags::DIRECTORY,
    )?;
    give_one(&folder)
}

pub fn give_with(
    give_one: impl Fn(&File) -> io::Result<()>,
    places: &Places,
    _lock: &Lock,
) -> Result<(), Failure> {
    given(places, give_one).map_err(Failure::NotGiven)
}

pub fn delete(places: &Places, _lock: &Lock) -> Result<(), Failure> {
    none_when_missing(fs::remove_dir_all(&places.enrollment_folder))
        .map(|_deleted_or_missing| ())
        .map_err(Failure::NotDeleted)
}
