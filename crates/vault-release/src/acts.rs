use crate::command_line::{Act, ReleaseToSign};
use std::collections::BTreeMap;
use std::fmt;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
#[cfg(unix)]
use std::os::unix::fs::OpenOptionsExt;
use std::path::Path;
use time::error::Format;
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use vault_update::keys::{self, PrivateKey, PublicKey, PUBLIC_KEY_OF_THIS_SOURCE};
use vault_update::manifest::{self, Asset, Manifest, Sum};
use zeroize::Zeroizing;

#[cfg(unix)]
const MODE_OF_A_PRIVATE_KEY: u32 = 0o600;

#[derive(Debug)]
pub enum Failure {
    KeyNotWritten(String, io::Error),
    NotRead(String, io::Error),
    NoPrivateKey,
    Key(keys::Failure),
    Manifest(manifest::Failure),
    NoTime(Format),
    NotJson(serde_json::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::KeyNotWritten(file, cause) => {
                write!(formatter, "비밀키를 {file} 에 쓰지 못했습니다 ({cause})")
            }
            Self::NotRead(file, cause) => {
                write!(formatter, "{file} 을 읽지 못했습니다 ({cause})")
            }
            Self::NoPrivateKey => formatter
                .write_str("비밀키가 없습니다: --key-file 또는 환경변수 VAULT_UPDATE_SIGNING_KEY"),
            Self::Key(cause) => cause.fmt(formatter),
            Self::Manifest(cause) => cause.fmt(formatter),
            Self::NoTime(cause) => write!(formatter, "지금 시각을 적지 못했습니다 ({cause})"),
            Self::NotJson(cause) => {
                write!(formatter, "매니페스트를 적지 못했습니다 ({cause})")
            }
        }
    }
}

#[derive(Default)]
pub struct Said {
    pub output: String,
    pub note: String,
}

fn new_file_of_a_key() -> OpenOptions {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    options.mode(MODE_OF_A_PRIVATE_KEY);
    options
}

fn write_into(mut file: &File, key: &str) -> io::Result<()> {
    file.write_all(key.as_bytes())?;
    file.write_all(b"\n")?;
    file.sync_all()
}

fn make_a_key(file: &str) -> Result<Said, Failure> {
    let key = PrivateKey::new().map_err(Failure::Key)?;
    let text = key.text().map_err(Failure::Key)?;
    let not_written = |cause| Failure::KeyNotWritten(file.to_owned(), cause);
    let opened = new_file_of_a_key().open(file).map_err(not_written)?;
    if let Err(cause) = write_into(&opened, &text) {
        let _the_write_is_told = fs::remove_file(file);
        return Err(not_written(cause));
    }
    Ok(Said {
        output: format!("{}\n", key.public_key().text()),
        note: format!(
            "비밀키를 {file} 에 썼습니다. 그 내용을 GitHub 저장소 비밀 VAULT_UPDATE_SIGNING_KEY 에 넣고 파일은 지우세요.\n\
             위의 공개키는 vault-update/src/keys.rs 의 PUBLIC_KEY_OF_THIS_SOURCE 에 넣습니다.\n"
        ),
    })
}

fn private_key_for(
    release: &ReleaseToSign,
    of_the_environment: Option<Zeroizing<String>>,
) -> Result<PrivateKey, Failure> {
    let text = match &release.key_file {
        Some(file) => fs::read_to_string(file)
            .map(Zeroizing::new)
            .map(Some)
            .map_err(|cause| Failure::NotRead(file.clone(), cause))?,
        None => of_the_environment,
    }
    .filter(|text| !text.trim().is_empty())
    .ok_or(Failure::NoPrivateKey)?;
    PrivateKey::read(&text).map_err(Failure::Key)
}

fn asset_of(file: &str) -> Result<Asset, Failure> {
    let mut sum = Sum::default();
    File::open(file)
        .and_then(|mut opened| io::copy(&mut opened, &mut sum))
        .map_err(|cause| Failure::NotRead(file.to_owned(), cause))?;
    let name = Path::new(file).file_name().unwrap_or_default();
    Ok(Asset::with(name.to_string_lossy().into_owned(), sum))
}

fn now() -> Result<String, Failure> {
    OffsetDateTime::now_utc()
        .truncate_to_second()
        .format(&Rfc3339)
        .map_err(Failure::NoTime)
}

fn sign(release: ReleaseToSign, key: &PrivateKey) -> Result<Said, Failure> {
    let assets = release
        .files
        .into_iter()
        .map(|(platform, file)| Ok((platform, asset_of(&file)?)))
        .collect::<Result<BTreeMap<_, _>, Failure>>()?;
    let manifest = Manifest {
        version: release.version,
        published_at: now()?,
        assets,
    };
    Ok(Said {
        output: manifest.signed(key).map_err(Failure::Manifest)?,
        ..Said::default()
    })
}

fn prove(file: &str, public_key: Option<&str>) -> Result<Said, Failure> {
    let key =
        PublicKey::read(public_key.unwrap_or(PUBLIC_KEY_OF_THIS_SOURCE)).map_err(Failure::Key)?;
    let envelope = fs::read(file).map_err(|cause| Failure::NotRead(file.to_owned(), cause))?;
    let manifest = Manifest::proven(&envelope, &key).map_err(Failure::Manifest)?;
    let text = serde_json::to_string_pretty(&manifest).map_err(Failure::NotJson)?;
    Ok(Said {
        output: format!("{text}\n"),
        ..Said::default()
    })
}

pub fn do_the_act(
    act: Act,
    private_key_of_the_environment: Option<Zeroizing<String>>,
) -> Result<Said, Failure> {
    match act {
        Act::MakeAKey { file } => make_a_key(&file),
        Act::Sign(release) => {
            let key = private_key_for(&release, private_key_of_the_environment)?;
            sign(release, &key)
        }
        Act::Prove { public_key, file } => prove(&file, public_key.as_deref()),
    }
}
