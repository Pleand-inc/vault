use crate::purpose::Purpose;
use crate::recovery_key;
use crate::sealed::{self, Sealed};
use crate::slots::{PasswordSlot, RecoverySlot};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use sha2::Sha256;
use unicode_normalization::UnicodeNormalization;
use zeroize::Zeroizing;

const INFORMATION_FOR_THE_RECOVERY_KEY: &[u8] = b"chrome-vault/recovery-kek/v1";
pub const KEY_BYTES: usize = 32;

#[derive(Debug)]
pub enum Failure {
    SaltNotBase64(base64::DecodeError),
    WrongPassword(sealed::Failure),
    NotARecoveryKey,
    WrappingKeyNotDerived(hkdf::InvalidLength),
    WrongRecoveryKey(sealed::Failure),
    KeyOfAnotherLength(usize),
}

pub struct VaultKey {
    bytes: Zeroizing<[u8; KEY_BYTES]>,
}

impl VaultKey {
    pub(crate) fn new(bytes: Zeroizing<[u8; KEY_BYTES]>) -> Self {
        Self { bytes }
    }

    pub fn from_bytes(bytes: &[u8]) -> Result<Self, Failure> {
        <[u8; KEY_BYTES]>::try_from(bytes)
            .map(|bytes| Self {
                bytes: Zeroizing::new(bytes),
            })
            .map_err(|_length| Failure::KeyOfAnotherLength(bytes.len()))
    }

    #[must_use]
    pub fn bytes(&self) -> &[u8] {
        self.bytes.as_slice()
    }
}

pub(crate) fn wrapping_key_of_a_password(
    password: &str,
    salt: &[u8],
    iterations: u32,
) -> Zeroizing<[u8; KEY_BYTES]> {
    let normalized: Zeroizing<String> = Zeroizing::new(password.nfc().collect());
    Zeroizing::new(pbkdf2::pbkdf2_hmac_array::<Sha256, KEY_BYTES>(
        normalized.as_bytes(),
        salt,
        iterations,
    ))
}

pub(crate) fn wrapping_key_of_a_recovery_key(
    recovery_key: &[u8],
    salt: &[u8],
) -> Result<Zeroizing<[u8; KEY_BYTES]>, hkdf::InvalidLength> {
    let mut wrapping_key = Zeroizing::new([0_u8; KEY_BYTES]);
    Hkdf::<Sha256>::new(Some(salt), recovery_key).expand(
        INFORMATION_FOR_THE_RECOVERY_KEY,
        wrapping_key.as_mut_slice(),
    )?;
    Ok(wrapping_key)
}

fn bytes_of_the_salt(salt: &str) -> Result<Vec<u8>, Failure> {
    STANDARD.decode(salt).map_err(Failure::SaltNotBase64)
}

pub fn key_from_password(id: &str, slot: &PasswordSlot, typed: &str) -> Result<VaultKey, Failure> {
    let wrapping_key =
        wrapping_key_of_a_password(typed, &bytes_of_the_salt(&slot.salt)?, slot.iterations);
    let key = sealed::open(
        wrapping_key.as_slice(),
        &slot.wrapped,
        &Purpose::KeyUnderThePassword.aad_in(id),
    )
    .map_err(Failure::WrongPassword)?;
    VaultKey::from_bytes(&key)
}

pub fn key_from_recovery_key(
    id: &str,
    slot: &RecoverySlot,
    typed: &str,
) -> Result<VaultKey, Failure> {
    let recovery_key = recovery_key::bytes_of(typed).ok_or(Failure::NotARecoveryKey)?;
    let wrapping_key =
        wrapping_key_of_a_recovery_key(&recovery_key, &bytes_of_the_salt(&slot.salt)?)
            .map_err(Failure::WrappingKeyNotDerived)?;
    let key = sealed::open(
        wrapping_key.as_slice(),
        &slot.wrapped,
        &Purpose::KeyUnderTheRecoveryKey.aad_in(id),
    )
    .map_err(Failure::WrongRecoveryKey)?;
    VaultKey::from_bytes(&key)
}

pub fn open_the_entries(
    id: &str,
    data: &Sealed,
    key: &VaultKey,
) -> Result<Zeroizing<Vec<u8>>, sealed::Failure> {
    sealed::open(key.bytes(), data, &Purpose::Entries.aad_in(id))
}
