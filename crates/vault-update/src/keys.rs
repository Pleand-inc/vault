use aws_lc_rs::encoding::{AsBigEndian, Curve25519SeedBin};
use aws_lc_rs::error::{KeyRejected, Unspecified};
use aws_lc_rs::signature::{Ed25519KeyPair, KeyPair, UnparsedPublicKey, ED25519};
use base64::prelude::{Engine, BASE64_STANDARD};
use std::fmt;
use zeroize::Zeroizing;

pub const PUBLIC_KEY_OF_THIS_SOURCE: &str = "m+CITmDB4TMSTl64z7CGZRwVchgD1kOUN66xXo1l2hE=";

const BYTES_OF_A_PUBLIC_KEY: usize = 32;
const BYTES_OF_A_SEED: usize = 32;
const BYTES_OF_A_PRIVATE_KEY: usize = BYTES_OF_A_SEED + BYTES_OF_A_PUBLIC_KEY;

#[derive(Debug)]
pub enum Failure {
    NoPublicKey,
    NotAPublicKey,
    NotAPrivateKey,
    HalvesOfTwoKeys(KeyRejected),
    NotMade(Unspecified),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoPublicKey => {
                formatter.write_str("이 빌드에는 업데이트 서명 공개키가 없습니다")
            }
            Self::NotAPublicKey => write!(
                formatter,
                "업데이트 서명 공개키가 올바르지 않습니다 (base64 로 {BYTES_OF_A_PUBLIC_KEY}바이트여야 함)"
            ),
            Self::NotAPrivateKey => write!(
                formatter,
                "서명 비밀키가 올바르지 않습니다 (base64 로 {BYTES_OF_A_PRIVATE_KEY}바이트여야 함)"
            ),
            Self::HalvesOfTwoKeys(_) => {
                formatter.write_str("서명 비밀키의 공개키 부분이 시드와 맞지 않습니다")
            }
            Self::NotMade(cause) => write!(formatter, "서명 키를 만들지 못했습니다 ({cause})"),
        }
    }
}

fn bytes_in(text: &str, count: usize) -> Option<Zeroizing<Vec<u8>>> {
    let bytes = BASE64_STANDARD
        .decode(text.trim())
        .map(Zeroizing::new)
        .ok()?;
    (bytes.len() == count).then_some(bytes)
}

#[derive(Debug)]
pub struct PublicKey {
    bytes: Vec<u8>,
}

impl PublicKey {
    pub fn read(text: &str) -> Result<Self, Failure> {
        if text.trim().is_empty() {
            return Err(Failure::NoPublicKey);
        }
        bytes_in(text, BYTES_OF_A_PUBLIC_KEY)
            .map(|bytes| Self {
                bytes: bytes.to_vec(),
            })
            .ok_or(Failure::NotAPublicKey)
    }

    #[must_use]
    pub fn proves(&self, signed: &[u8], signature: &[u8]) -> bool {
        UnparsedPublicKey::new(&ED25519, &self.bytes)
            .verify(signed, signature)
            .is_ok()
    }

    #[must_use]
    pub fn text(&self) -> String {
        BASE64_STANDARD.encode(&self.bytes)
    }
}

pub struct PrivateKey {
    pair: Ed25519KeyPair,
}

impl PrivateKey {
    pub fn new() -> Result<Self, Failure> {
        Ed25519KeyPair::generate()
            .map(|pair| Self { pair })
            .map_err(Failure::NotMade)
    }

    pub fn read(text: &str) -> Result<Self, Failure> {
        let bytes = bytes_in(text, BYTES_OF_A_PRIVATE_KEY).ok_or(Failure::NotAPrivateKey)?;
        let (seed, public_key) = bytes
            .split_at_checked(BYTES_OF_A_SEED)
            .ok_or(Failure::NotAPrivateKey)?;
        Ed25519KeyPair::from_seed_and_public_key(seed, public_key)
            .map(|pair| Self { pair })
            .map_err(Failure::HalvesOfTwoKeys)
    }

    #[must_use]
    pub fn public_key(&self) -> PublicKey {
        PublicKey {
            bytes: self.pair.public_key().as_ref().to_vec(),
        }
    }

    #[must_use]
    pub fn signature_of(&self, text: &[u8]) -> Vec<u8> {
        self.pair.sign(text).as_ref().to_vec()
    }

    pub fn text(&self) -> Result<Zeroizing<String>, Failure> {
        let seed: Curve25519SeedBin<'_> = self
            .pair
            .seed()
            .and_then(|seed| seed.as_be_bytes())
            .map_err(Failure::NotMade)?;
        let bytes = Zeroizing::new([seed.as_ref(), self.pair.public_key().as_ref()].concat());
        Ok(Zeroizing::new(BASE64_STANDARD.encode(&bytes)))
    }
}

#[cfg(test)]
mod tests {
    use super::{Failure, PrivateKey, PublicKey, PUBLIC_KEY_OF_THIS_SOURCE};
    use base64::prelude::{Engine, BASE64_STANDARD};

    #[test]
    fn a_private_key_is_read_again_from_its_text() {
        let made = PrivateKey::new().unwrap();
        let written = made.text().unwrap();

        let read = PrivateKey::read(&format!("{}\n", written.as_str())).unwrap();

        assert!(made
            .public_key()
            .proves(b"text", &read.signature_of(b"text")));
        assert!(!made
            .public_key()
            .proves(b"other", &read.signature_of(b"text")));
    }

    #[test]
    fn the_public_key_of_the_source_is_one() {
        let key = PublicKey::read(PUBLIC_KEY_OF_THIS_SOURCE).unwrap();

        assert_eq!(key.text(), PUBLIC_KEY_OF_THIS_SOURCE);
    }

    #[test]
    fn a_text_that_is_no_public_key_is_refused() {
        let private = PrivateKey::new().unwrap().text().unwrap();

        assert!(matches!(PublicKey::read(" \n"), Err(Failure::NoPublicKey)));
        for text in ["@@@", private.as_str()] {
            assert!(
                matches!(PublicKey::read(text), Err(Failure::NotAPublicKey)),
                "{text}"
            );
        }
    }

    #[test]
    fn a_text_that_is_no_private_key_is_refused() {
        let [one, other] =
            [(); 2].map(|()| BASE64_STANDARD.decode(PrivateKey::new().unwrap().text().unwrap()));
        let (one, other) = (one.unwrap(), other.unwrap());
        let halves_of_two = BASE64_STANDARD.encode([&one[..32], &other[32..]].concat());

        assert!(matches!(
            PrivateKey::read(&halves_of_two),
            Err(Failure::HalvesOfTwoKeys(_))
        ));
        for text in ["", "@@@", &BASE64_STANDARD.encode(&one[..32])] {
            assert!(
                matches!(PrivateKey::read(text), Err(Failure::NotAPrivateKey)),
                "{text}"
            );
        }
    }
}
