#[cfg(not(any(target_os = "macos", windows)))]
mod of_another_platform;
#[cfg(target_os = "macos")]
mod of_macos;
#[cfg(windows)]
mod of_windows;

#[cfg(not(any(target_os = "macos", windows)))]
use of_another_platform::Workplace;
#[cfg(target_os = "macos")]
use of_macos::Workplace;
#[cfg(windows)]
use of_windows::Workplace;

use crate::build::Build;
#[cfg(target_os = "macos")]
use crate::bundle;
use crate::folders;
use crate::handing_over::{self, latest_json_from, WORDS_THAT_TAKE_THE_FILES};
use crate::keys::{self, PublicKey};
use crate::manifest::{
    self, platform_of_this_program, Asset, Manifest, Sum, LONGEST_ENVELOPE, NAME_OF_THE_MANIFEST,
};
use crate::record::{self, Record};
#[cfg(target_os = "macos")]
use crate::replacing;
#[cfg(target_os = "macos")]
use crate::turn;
use crate::version::is_newer;
use std::ffi::OsString;
use std::fmt;
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use vault_file::access::{new_file, FOR_THE_USER_ALONE};

const NAME_OF_THE_STANDARD_INPUT: &str = "표준 입력";

#[derive(Debug)]
pub enum Failure {
    Key(keys::Failure),
    NoAdministratorOfMacos,
    NoAdministratorOfWindows,
    AnotherPlatform,
    PlaceNotRead(io::Error),
    Folder(folders::Failure),
    FolderOfAnother(PathBuf),
    Record(record::Failure),
    NotHandedOver(handing_over::Failure),
    NotCopied(PathBuf, io::Error),
    TooLarge(String, i64),
    NotProven(manifest::Failure),
    Older {
        installed: String,
        version: String,
    },
    #[cfg(target_os = "macos")]
    Bundle(bundle::Failure),
    #[cfg(target_os = "macos")]
    Turn(turn::Failure),
    #[cfg(target_os = "macos")]
    NotReplaced(replacing::Failure),
    NotAnInstaller(String),
    InstallerNotStarted(io::Error),
    CopyLeft(Box<Failure>, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Key(cause) => cause.fmt(formatter),
            Self::NoAdministratorOfMacos => formatter.write_str(
                "관리자 권한이 아닙니다. vault update install 이 관리자 확인 창으로 이 단계를 띄웁니다 (테스트로 실행하려면 VAULT_BIN_DIR 와 VAULT_EXT_DIR 를 지정)",
            ),
            Self::NoAdministratorOfWindows => formatter.write_str(
                "관리자 권한으로 실행되지 않았습니다. vault update install 이 UAC 창으로 이 단계를 띄웁니다",
            ),
            Self::AnotherPlatform => {
                formatter.write_str("이 운영체제에서는 자동 업데이트를 지원하지 않습니다")
            }
            Self::PlaceNotRead(cause) => {
                write!(formatter, "설치할 폴더를 알 수 없습니다 ({cause})")
            }
            Self::Folder(cause) => cause.fmt(formatter),
            Self::FolderOfAnother(folder) => write!(
                formatter,
                "작업 폴더 {} 가 root 전용이 아닙니다",
                folder.display()
            ),
            Self::Record(cause) => cause.fmt(formatter),
            Self::NotHandedOver(cause) => cause.fmt(formatter),
            Self::NotCopied(file, cause) => write!(
                formatter,
                "{} 를 복사하지 못했습니다 ({cause})",
                file.display()
            ),
            Self::TooLarge(name, limit) => {
                write!(formatter, "{name} 이 너무 큽니다 ({limit}바이트 초과)")
            }
            Self::NotProven(cause) => cause.fmt(formatter),
            Self::Older { installed, version } => write!(
                formatter,
                "설치된 버전({installed})보다 오래된 {version} 은 설치하지 않습니다"
            ),
            #[cfg(target_os = "macos")]
            Self::Bundle(cause) => cause.fmt(formatter),
            #[cfg(target_os = "macos")]
            Self::Turn(cause) => cause.fmt(formatter),
            #[cfg(target_os = "macos")]
            Self::NotReplaced(cause) => cause.fmt(formatter),
            Self::NotAnInstaller(name) => write!(
                formatter,
                "Windows 업데이트 파일은 설치 프로그램(.exe)이어야 합니다: {name}"
            ),
            Self::InstallerNotStarted(cause) => {
                write!(formatter, "설치 프로그램을 띄우지 못했습니다 ({cause})")
            }
            Self::CopyLeft(failure, cause) => write!(
                formatter,
                "{failure}. 복사한 파일을 지우지 못했습니다 ({cause})"
            ),
        }
    }
}

#[derive(Debug)]
pub struct NotApplied {
    record: Option<PathBuf>,
    cause: Failure,
}

impl fmt::Display for NotApplied {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.cause.fmt(formatter)?;
        match &self.record {
            Some(record) => write!(formatter, "\n  기록: {}", record.display()),
            None => Ok(()),
        }
    }
}

pub struct Applied {
    pub version: String,
    pub record: PathBuf,
    pub steps: Vec<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct FilesToApply {
    pub file: PathBuf,
    pub latest_json: PathBuf,
}

#[derive(Debug, PartialEq, Eq)]
pub enum HandedOver {
    AsFiles(FilesToApply),
    OnTheStandardInput,
}

struct Part {
    from: PathBuf,
    content: Box<dyn Read>,
}

struct Proven {
    version: String,
    file: PathBuf,
}

fn name_in(path: &Path) -> String {
    path.file_name()
        .unwrap_or(path.as_os_str())
        .to_string_lossy()
        .into_owned()
}

fn part_at(path: &Path) -> Result<Part, Failure> {
    let file = File::open(path).map_err(|cause| Failure::NotCopied(path.to_owned(), cause))?;
    Ok(Part {
        from: path.to_owned(),
        content: Box::new(file),
    })
}

fn copied(part: Part, to: &Path, most: i64) -> Result<(), Failure> {
    let one_more = u64::try_from(most).map_or(u64::MAX, |most| most.saturating_add(1));
    let length = new_file(to, FOR_THE_USER_ALONE)
        .and_then(|mut copy| io::copy(&mut part.content.take(one_more), &mut copy))
        .map_err(|cause| Failure::NotCopied(part.from.clone(), cause))?;
    if length == one_more {
        return Err(Failure::TooLarge(name_in(&part.from), most));
    }
    Ok(())
}

fn prove_the_copy(copy: &Path, asset: &Asset) -> Result<(), Failure> {
    let mut sum = Sum::default();
    File::open(copy)
        .and_then(|mut copy| io::copy(&mut copy, &mut sum))
        .map_err(|cause| Failure::NotCopied(copy.to_owned(), cause))?;
    asset.prove(sum).map_err(Failure::NotProven)
}

fn without_the_copy(copy: &Path, failure: Failure) -> Failure {
    match fs::remove_file(copy) {
        Ok(()) => failure,
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => failure,
        Err(cause) => Failure::CopyLeft(Box::new(failure), cause),
    }
}

impl HandedOver {
    fn words(&self) -> String {
        match self {
            Self::AsFiles(files) => format!(
                "update --apply {:?} {:?}",
                files.file.display().to_string(),
                files.latest_json.display().to_string()
            ),
            Self::OnTheStandardInput => WORDS_THAT_TAKE_THE_FILES.join(" "),
        }
    }

    fn latest_json(&self) -> Result<Part, Failure> {
        match self {
            Self::AsFiles(files) => part_at(&files.latest_json),
            Self::OnTheStandardInput => latest_json_from(&mut io::stdin().lock())
                .map(|latest_json| Part {
                    from: PathBuf::from(NAME_OF_THE_MANIFEST),
                    content: Box::new(io::Cursor::new(latest_json)),
                })
                .map_err(Failure::NotHandedOver),
        }
    }

    fn file(&self) -> Result<Part, Failure> {
        match self {
            Self::AsFiles(files) => part_at(&files.file),
            Self::OnTheStandardInput => Ok(Part {
                from: PathBuf::from(NAME_OF_THE_STANDARD_INPUT),
                content: Box::new(io::stdin()),
            }),
        }
    }

    fn proven_in(&self, folder: &Path, build: &Build) -> Result<Proven, Failure> {
        let key = PublicKey::read(&build.public_key).map_err(Failure::Key)?;
        let latest_json = folder.join(NAME_OF_THE_MANIFEST);
        let longest = i64::try_from(LONGEST_ENVELOPE).unwrap_or(i64::MAX);
        copied(self.latest_json()?, &latest_json, longest)?;
        let envelope = fs::read(&latest_json)
            .map_err(|cause| Failure::NotCopied(latest_json.clone(), cause))?;
        let manifest = Manifest::proven(&envelope, &key).map_err(Failure::NotProven)?;
        if is_newer(&build.version, &manifest.version) {
            return Err(Failure::Older {
                installed: build.version.clone(),
                version: manifest.version,
            });
        }
        let asset = manifest
            .file_for(&platform_of_this_program())
            .map_err(Failure::NotProven)?;
        let copy = folder.join(&asset.name);
        copied(self.file()?, &copy, asset.size)
            .and_then(|()| prove_the_copy(&copy, asset))
            .map_err(|failure| without_the_copy(&copy, failure))?;
        Ok(Proven {
            file: copy,
            version: manifest.version,
        })
    }

    fn install(
        &self,
        workplace: &Workplace,
        build: &Build,
    ) -> Result<(Proven, Vec<String>), Failure> {
        let mut record = Record::beginning_in(workplace.folder()).map_err(Failure::Record)?;
        let begun = format!(
            "vault {} {} (관리자: {})",
            build.version,
            self.words(),
            workplace.is_of_an_administrator()
        );
        record.keep(&begun).map_err(Failure::Record)?;
        let mut steps = Vec::new();
        let installed = self
            .proven_in(workplace.folder(), build)
            .and_then(|proven| {
                record
                    .keep(&format!(
                        "서명과 SHA-256 을 확인했습니다: {} {}",
                        proven.version,
                        name_in(&proven.file)
                    ))
                    .map_err(Failure::Record)?;
                workplace.install(&proven, &mut steps)?;
                Ok(proven)
            });
        for step in &steps {
            record.keep(step).map_err(Failure::Record)?;
        }
        let end = match &installed {
            Ok(_) => String::from("끝"),
            Err(cause) => format!("실패: {cause}"),
        };
        record.keep(&end).map_err(Failure::Record)?;
        installed.map(|proven| (proven, steps))
    }

    pub fn apply(
        &self,
        build: &Build,
        value_of: fn(&str) -> Option<OsString>,
    ) -> Result<Applied, NotApplied> {
        let workplace =
            Workplace::of(&build.administrator, value_of).map_err(|cause| NotApplied {
                record: None,
                cause,
            })?;
        let record = record::file_in(workplace.folder());
        match self.install(&workplace, build) {
            Ok((proven, steps)) => Ok(Applied {
                version: proven.version,
                record,
                steps,
            }),
            Err(cause) => Err(NotApplied {
                record: Some(record),
                cause,
            }),
        }
    }
}
