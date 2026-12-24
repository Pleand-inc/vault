use flate2::read::MultiGzDecoder;
use std::ffi::OsStr;
use std::fmt;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader, Read};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use tar::{Archive, Entry, EntryType};
use vault_file::access::{make_the_folder, new_file, FOR_THE_USER_ALONE};
use vault_file::place::without_steps_up;

pub const NAME_OF_THE_PROGRAM: &str = "vault";
pub const NAME_OF_THE_EXTENSION: &str = "extension";
pub const NAME_OF_THE_MANIFEST_OF_THE_EXTENSION: &str = "manifest.json";

const MOST_FILES: usize = 5000;
const MOST_BYTES: u64 = 400 << 20;
const STEP_UP: &str = "..";

#[derive(Debug)]
pub enum Failure {
    NotOpened(io::Error),
    NotGzip(io::Error),
    NotRead(io::Error),
    ForbiddenPath(String),
    AnotherEntry(String),
    ProgramNotAFile,
    TooManyFiles,
    TooManyBytes,
    NeitherFileNorFolder(String),
    NotTaken(String, io::Error),
    Without(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotOpened(cause) => write!(formatter, "묶음을 열지 못했습니다 ({cause})"),
            Self::NotGzip(cause) => write!(formatter, "묶음이 gzip 이 아닙니다: {cause}"),
            Self::NotRead(cause) => write!(formatter, "묶음을 읽지 못했습니다: {cause}"),
            Self::ForbiddenPath(path) => {
                write!(formatter, "묶음에 허용하지 않는 경로가 있습니다: {path:?}")
            }
            Self::AnotherEntry(path) => write!(
                formatter,
                "묶음에 vault·extension/ 이 아닌 항목이 있습니다: {path:?}"
            ),
            Self::ProgramNotAFile => formatter.write_str("묶음의 vault 가 파일이 아닙니다"),
            Self::TooManyFiles => formatter.write_str("묶음의 파일이 너무 많습니다"),
            Self::TooManyBytes => formatter.write_str("묶음을 풀면 너무 큽니다"),
            Self::NeitherFileNorFolder(path) => write!(
                formatter,
                "묶음에 일반 파일·폴더가 아닌 항목이 있습니다: {path}"
            ),
            Self::NotTaken(path, cause) => write!(formatter, "묶음의 {path}: {cause}"),
            Self::Without(path) => write!(formatter, "묶음에 {path} 이 없습니다"),
        }
    }
}

type Unpacked = BufReader<MultiGzDecoder<File>>;

pub struct Bundle {
    pub folder: PathBuf,
}

struct Unpacking {
    folder: PathBuf,
    files: usize,
    bytes: u64,
}

fn path_in_the_bundle(written: &[u8]) -> Result<Option<PathBuf>, Failure> {
    let as_text = || String::from_utf8_lossy(written).into_owned();
    let written = written.strip_prefix(b"./").unwrap_or(written);
    if matches!(written, b"" | b"." | b"./") {
        return Ok(None);
    }
    let path = Path::new(OsStr::from_bytes(written));
    if path.is_absolute()
        || written.contains(&b'\\')
        || path.components().any(|part| part.as_os_str() == STEP_UP)
    {
        return Err(Failure::ForbiddenPath(as_text()));
    }
    let path = without_steps_up(path);
    if path == Path::new(NAME_OF_THE_PROGRAM) || path.starts_with(NAME_OF_THE_EXTENSION) {
        Ok(Some(path))
    } else {
        Err(Failure::AnotherEntry(as_text()))
    }
}

impl Unpacking {
    fn count(&mut self, bytes: u64) -> Result<(), Failure> {
        self.files += 1;
        if self.files > MOST_FILES {
            return Err(Failure::TooManyFiles);
        }
        self.bytes = self.bytes.saturating_add(bytes);
        if self.bytes > MOST_BYTES {
            return Err(Failure::TooManyBytes);
        }
        Ok(())
    }

    fn take_a_file(&mut self, path: &Path, mut entry: impl Read) -> Result<u64, Failure> {
        let target = self.folder.join(path);
        let not_taken = |cause| Failure::NotTaken(path.display().to_string(), cause);
        make_the_folder(target.parent().unwrap_or(&self.folder)).map_err(not_taken)?;
        let mut file = new_file(&target, FOR_THE_USER_ALONE).map_err(not_taken)?;
        io::copy(&mut entry, &mut file).map_err(Failure::NotRead)
    }

    fn take(&mut self, entry: Entry<'_, Unpacked>) -> Result<(), Failure> {
        let kind = entry.header().entry_type();
        if kind == EntryType::XGlobalHeader {
            return Ok(());
        }
        let written = entry.path_bytes().into_owned();
        let Some(path) = path_in_the_bundle(&written)? else {
            return Ok(());
        };
        if kind == EntryType::Directory {
            if path == Path::new(NAME_OF_THE_PROGRAM) {
                return Err(Failure::ProgramNotAFile);
            }
            return make_the_folder(&self.folder.join(&path))
                .map_err(|cause| Failure::NotTaken(path.display().to_string(), cause));
        }
        if kind != EntryType::Regular {
            return Err(Failure::NeitherFileNorFolder(
                String::from_utf8_lossy(&written).into_owned(),
            ));
        }
        let size = entry.size();
        self.count(size)?;
        if self.take_a_file(&path, entry)? == size {
            Ok(())
        } else {
            Err(Failure::NotRead(io::ErrorKind::UnexpectedEof.into()))
        }
    }
}

impl Bundle {
    fn check(&self) -> Result<(), Failure> {
        let manifest = format!("{NAME_OF_THE_EXTENSION}/{NAME_OF_THE_MANIFEST_OF_THE_EXTENSION}");
        for needed in [NAME_OF_THE_PROGRAM, &manifest] {
            let is_a_file = fs::symlink_metadata(self.folder.join(needed))
                .is_ok_and(|metadata| metadata.is_file());
            if !is_a_file {
                return Err(Failure::Without(needed.to_owned()));
            }
        }
        Ok(())
    }

    pub fn taken_from(file: &Path, folder: &Path) -> Result<Self, Failure> {
        let packed = File::open(file).map_err(Failure::NotOpened)?;
        let mut unpacked = BufReader::new(MultiGzDecoder::new(packed));
        unpacked.fill_buf().map_err(Failure::NotGzip)?;
        let mut unpacking = Unpacking {
            folder: folder.to_owned(),
            files: 0,
            bytes: 0,
        };
        make_the_folder(folder)
            .map_err(|cause| Failure::NotTaken(folder.display().to_string(), cause))?;
        for entry in Archive::new(unpacked).entries().map_err(Failure::NotRead)? {
            unpacking.take(entry.map_err(Failure::NotRead)?)?;
        }
        let bundle = Self {
            folder: unpacking.folder,
        };
        bundle.check()?;
        Ok(bundle)
    }
}

#[cfg(test)]
mod tests;
