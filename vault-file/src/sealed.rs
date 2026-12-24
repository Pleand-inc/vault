use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

pub const IV_BYTES: usize = 12;

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Sealed {
    pub iv: String,
    pub ct: String,
}

#[derive(Debug)]
pub enum Failure {
    NotBase64(base64::DecodeError),
    IvOfAnotherLength(usize),
    KeyOfAnotherLength(usize),
    NotOpened(aes_gcm::Error),
    NotSealed(aes_gcm::Error),
    NoRandomBytes(getrandom::Error),
}

fn cipher_of(key: &[u8]) -> Result<Aes256Gcm, Failure> {
    Aes256Gcm::new_from_slice(key).map_err(|_length| Failure::KeyOfAnotherLength(key.len()))
}

pub fn random_bytes<const LENGTH: usize>() -> Result<[u8; LENGTH], Failure> {
    let mut bytes = [0_u8; LENGTH];
    getrandom::fill(&mut bytes).map_err(Failure::NoRandomBytes)?;
    Ok(bytes)
}

pub fn seal(key: &[u8], plaintext: &[u8], aad: &str) -> Result<Sealed, Failure> {
    let iv = random_bytes::<IV_BYTES>()?;
    let payload = Payload {
        msg: plaintext,
        aad: aad.as_bytes(),
    };
    let ciphertext = cipher_of(key)?
        .encrypt(&Nonce::from(iv), payload)
        .map_err(Failure::NotSealed)?;
    Ok(Sealed {
        iv: STANDARD.encode(iv),
        ct: STANDARD.encode(ciphertext),
    })
}

pub fn open(key: &[u8], sealed: &Sealed, aad: &str) -> Result<Zeroizing<Vec<u8>>, Failure> {
    let iv = STANDARD.decode(&sealed.iv).map_err(Failure::NotBase64)?;
    let iv = <[u8; IV_BYTES]>::try_from(iv.as_slice())
        .map_err(|_length| Failure::IvOfAnotherLength(iv.len()))?;
    let ciphertext = STANDARD.decode(&sealed.ct).map_err(Failure::NotBase64)?;
    let payload = Payload {
        msg: &ciphertext,
        aad: aad.as_bytes(),
    };
    cipher_of(key)?
        .decrypt(&Nonce::from(iv), payload)
        .map(Zeroizing::new)
        .map_err(Failure::NotOpened)
}
