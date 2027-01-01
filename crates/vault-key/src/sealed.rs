use ::vault_file::sealed;
pub use ::vault_file::sealed::Sealed;
use base64::engine::general_purpose::STANDARD;
use base64::{DecodeError, Engine};
use std::fmt;
use zeroize::Zeroizing;

const VERSION_OF_THE_LAYOUT: u8 = 1;

#[derive(Debug)]
pub struct Failure(pub sealed::Failure);

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match &self.0 {
            sealed::Failure::NotBase64(cause) => write!(formatter, "base64 가 아닙니다: {cause}"),
            sealed::Failure::IvOfAnotherLength(length) => {
                write!(
                    formatter,
                    "IV 가 {}바이트가 아니라 {length}바이트입니다",
                    sealed::IV_BYTES
                )
            }
            sealed::Failure::KeyOfAnotherLength(length) => {
                write!(formatter, "키가 32바이트가 아니라 {length}바이트입니다")
            }
            sealed::Failure::NotOpened(cause) => {
                write!(formatter, "암호문이 열리지 않았습니다: {cause}")
            }
            sealed::Failure::NotSealed(cause) => {
                write!(formatter, "암호화하지 못했습니다: {cause}")
            }
            sealed::Failure::NoRandomBytes(cause) => {
                write!(formatter, "난수를 받지 못했습니다: {cause}")
            }
        }
    }
}

pub fn random_bytes<const LENGTH: usize>() -> Result<[u8; LENGTH], Failure> {
    sealed::random_bytes().map_err(Failure)
}

pub fn seal(key: &[u8], plaintext: &[u8], aad: &str) -> Result<Sealed, Failure> {
    sealed::seal(key, plaintext, aad).map_err(Failure)
}

pub fn open(key: &[u8], sealed: &Sealed, aad: &str) -> Result<Zeroizing<Vec<u8>>, Failure> {
    sealed::open(key, sealed, aad).map_err(Failure)
}

pub fn bytes_of_the_layout(sealed: &Sealed) -> Result<Vec<u8>, DecodeError> {
    let mut bytes = vec![VERSION_OF_THE_LAYOUT];
    for part in [&sealed.iv, &sealed.ct] {
        bytes.extend(STANDARD.decode(part)?);
    }
    Ok(bytes)
}
