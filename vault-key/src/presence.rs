use crate::enclave::{self, Agreement, Enclave};
use crate::sealed::{self, Sealed};
use crate::vault_file::{self, VaultKey, KEY_BYTES};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::fmt;
use std::fs::{self, OpenOptions, Permissions};
use std::io::{self, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::Path;
use zeroize::Zeroizing;

const PURPOSE: &str = "vault-key/presence/v1";
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o600;

#[derive(Debug)]
pub enum Failure {
    Enclave(enclave::Failure),
    NoRandomBytes(sealed::Failure),
    NotASecretKey(p256::elliptic_curve::Error),
    NotAPublicKey(p256::elliptic_curve::Error),
    KeyNotDerived(hkdf::InvalidLength),
    NotWrapped(sealed::Failure),
    NotUnwrapped(sealed::Failure),
    NotBase64(base64::DecodeError),
    NotAVaultKey(vault_file::Failure),
    NotWritten(io::Error),
    NotRead(io::Error),
    NotAPresenceFile(serde_json::Error),
    NotWrittenAsJson(serde_json::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Enclave(cause) => write!(formatter, "{cause}"),
            Self::NoRandomBytes(cause) => write!(formatter, "{cause}"),
            Self::NotASecretKey(cause) => write!(formatter, "임시 키를 만들지 못했습니다: {cause}"),
            Self::NotAPublicKey(cause) => write!(formatter, "공개 키를 읽지 못했습니다: {cause}"),
            Self::KeyNotDerived(cause) => {
                write!(formatter, "감싸는 키를 만들지 못했습니다: {cause}")
            }
            Self::NotWrapped(cause) => write!(formatter, "금고 키를 감싸지 못했습니다: {cause}"),
            Self::NotUnwrapped(cause) => write!(formatter, "금고 키가 풀리지 않았습니다: {cause}"),
            Self::NotBase64(cause) => {
                write!(formatter, "인증 파일의 값이 base64 가 아닙니다: {cause}")
            }
            Self::NotAVaultKey(cause) => write!(formatter, "{cause}"),
            Self::NotWritten(cause) => write!(formatter, "인증 파일을 쓰지 못했습니다: {cause}"),
            Self::NotRead(cause) => write!(formatter, "인증 파일을 읽지 못했습니다: {cause}"),
            Self::NotAPresenceFile(cause) => {
                write!(formatter, "인증 파일의 형식이 아닙니다: {cause}")
            }
            Self::NotWrittenAsJson(cause) => {
                write!(formatter, "인증 파일의 내용을 만들지 못했습니다: {cause}")
            }
        }
    }
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PresenceFile {
    pub vault_id: String,
    enclave_key: String,
    public_key_of_the_wrapping: String,
    wrapped: Sealed,
}

fn aad_of(vault_id: &str) -> String {
    format!("{PURPOSE}/{vault_id}")
}

fn wrapping_key_from(secret: &[u8], vault_id: &str) -> Result<Zeroizing<[u8; KEY_BYTES]>, Failure> {
    let mut key = Zeroizing::new([0_u8; KEY_BYTES]);
    Hkdf::<Sha256>::new(Some(vault_id.as_bytes()), secret)
        .expand(PURPOSE.as_bytes(), key.as_mut_slice())
        .map_err(Failure::KeyNotDerived)?;
    Ok(key)
}

pub fn wrap(
    vault_id: &str,
    key: &VaultKey,
    enclave: &dyn Enclave,
) -> Result<PresenceFile, Failure> {
    let enclave_key = enclave.new_key().map_err(Failure::Enclave)?;
    let public_key_of_the_enclave =
        PublicKey::from_sec1_bytes(&enclave_key.public_key).map_err(Failure::NotAPublicKey)?;
    let scalar =
        Zeroizing::new(sealed::random_bytes::<KEY_BYTES>().map_err(Failure::NoRandomBytes)?);
    let secret_of_the_wrapping =
        SecretKey::from_slice(scalar.as_slice()).map_err(Failure::NotASecretKey)?;
    let agreed = secret_of_the_wrapping.diffie_hellman(&public_key_of_the_enclave);
    let secret = enclave::secret_from_what_two_keys_agree_on(agreed.raw_secret_bytes().as_slice())
        .map_err(Failure::Enclave)?;
    let wrapping_key = wrapping_key_from(&secret, vault_id)?;
    Ok(PresenceFile {
        vault_id: vault_id.to_owned(),
        enclave_key: STANDARD.encode(&enclave_key.handle),
        public_key_of_the_wrapping: STANDARD
            .encode(secret_of_the_wrapping.public_key().to_sec1_bytes()),
        wrapped: sealed::seal(wrapping_key.as_slice(), key.bytes(), &aad_of(vault_id))
            .map_err(Failure::NotWrapped)?,
    })
}

pub fn unwrap(
    file: &PresenceFile,
    enclave: &dyn Enclave,
    reason: &str,
) -> Result<VaultKey, Failure> {
    let agreement = Agreement {
        handle: STANDARD
            .decode(&file.enclave_key)
            .map_err(Failure::NotBase64)?,
        public_key_of_the_peer: STANDARD
            .decode(&file.public_key_of_the_wrapping)
            .map_err(Failure::NotBase64)?,
        reason: reason.to_owned(),
    };
    let secret = enclave
        .shared_secret(&agreement)
        .map_err(Failure::Enclave)?;
    let wrapping_key = wrapping_key_from(&secret, &file.vault_id)?;
    let key = sealed::open(
        wrapping_key.as_slice(),
        &file.wrapped,
        &aad_of(&file.vault_id),
    )
    .map_err(Failure::NotUnwrapped)?;
    VaultKey::from_bytes(&key).map_err(|failure| Failure::NotAVaultKey(failure.into()))
}

pub fn write(path: &Path, file: &PresenceFile) -> Result<(), Failure> {
    let text = serde_json::to_vec_pretty(file).map_err(Failure::NotWrittenAsJson)?;
    let beside = path.with_extension("writing");
    let mut writing = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(MODE_OF_ITS_OWNER_ALONE)
        .open(&beside)
        .map_err(Failure::NotWritten)?;
    writing
        .set_permissions(Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE))
        .map_err(Failure::NotWritten)?;
    writing.write_all(&text).map_err(Failure::NotWritten)?;
    writing.sync_all().map_err(Failure::NotWritten)?;
    fs::rename(&beside, path).map_err(Failure::NotWritten)
}

pub fn read(path: &Path) -> Result<Option<PresenceFile>, Failure> {
    match fs::read(path) {
        Ok(text) => serde_json::from_slice(&text)
            .map(Some)
            .map_err(Failure::NotAPresenceFile),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(cause) => Err(Failure::NotRead(cause)),
    }
}
