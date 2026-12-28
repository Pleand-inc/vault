use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use p256::ecdh::SharedSecret;
use p256::ecdsa::signature::Signer;
use p256::ecdsa::{Signature, SigningKey};
use p256::{PublicKey, SecretKey};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::env;
use std::fmt;
use std::fs;
use std::io;
use std::num::ParseIntError;
use std::path::PathBuf;
use std::process::ExitCode;
use std::string::FromUtf8Error;
use vault_file::sealed::{self, random_bytes, Sealed, IV_BYTES};
use vault_key::asking_keys::{AskingKey, AskingKeys};
use vault_key::enclave::{self, secret_from_what_two_keys_agree_on};
use zeroize::Zeroizing;

const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_CIPHERTEXT_THAT_DOES_NOT_OPEN: u8 = 4;
const STATUS_OF_A_LOCKED_SCREEN: u8 = 5;
const NAME_OF_THE_USES_BEFORE_THE_LOCK: &str = "uses-before-the-lock";

enum Failure {
    NoSuchAct,
    ScreenLocked,
    UsesNotRead(io::Error),
    UsesNotCounted(ParseIntError),
    UsesNotWritten(io::Error),
    NotJson(serde_json::Error),
    NotBase64(base64::DecodeError),
    NotAKey(p256::elliptic_curve::Error),
    NotASigningKey(p256::ecdsa::Error),
    NothingSealed,
    NotText(FromUtf8Error),
    NotDerived(hkdf::InvalidLength),
    NoSecret(enclave::Failure),
    Sealed(sealed::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoSuchAct => formatter.write_str("the tests have no such act"),
            Self::ScreenLocked => formatter.write_str("the screen is locked"),
            Self::UsesNotRead(cause) => write!(formatter, "uses not read: {cause}"),
            Self::UsesNotCounted(cause) => write!(formatter, "uses not counted: {cause}"),
            Self::UsesNotWritten(cause) => write!(formatter, "uses not written: {cause}"),
            Self::NotJson(cause) => write!(formatter, "no JSON: {cause}"),
            Self::NotBase64(cause) => write!(formatter, "no base64: {cause}"),
            Self::NotAKey(cause) => write!(formatter, "no key: {cause}"),
            Self::NotASigningKey(cause) => write!(formatter, "no key that signs: {cause}"),
            Self::NothingSealed => formatter.write_str("nothing is sealed"),
            Self::NotText(cause) => write!(formatter, "no text: {cause}"),
            Self::NotDerived(cause) => write!(formatter, "no derived key: {cause}"),
            Self::NoSecret(cause) => write!(formatter, "no secret: {cause}"),
            Self::Sealed(cause) => write!(formatter, "not opened: {cause:?}"),
        }
    }
}

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Request {
    key: String,
    text: String,
    public_key_of_the_peer: String,
    salt: String,
    info: String,
    sealed: String,
    associated_data: String,
}

#[derive(Serialize)]
struct Signed {
    signature: String,
}

#[derive(Serialize)]
struct Agreed {
    secret: String,
}

#[derive(Serialize)]
struct Opened {
    opened: String,
}

fn bytes_of(text: &str) -> Result<Vec<u8>, Failure> {
    STANDARD.decode(text).map_err(Failure::NotBase64)
}

fn new_key() -> Result<AskingKey, Failure> {
    let scalar = random_bytes::<32>().map_err(Failure::Sealed)?;
    let key = SecretKey::from_slice(&scalar).map_err(Failure::NotAKey)?;
    Ok(AskingKey {
        key: STANDARD.encode(scalar),
        public_key: STANDARD.encode(key.public_key().to_sec1_bytes()),
    })
}

fn new_keys() -> Result<AskingKeys, Failure> {
    Ok(AskingKeys {
        encryption: new_key()?,
        signature: new_key()?,
    })
}

fn signed(request: &Request) -> Result<Signed, Failure> {
    let key = SigningKey::from_slice(&bytes_of(&request.key)?).map_err(Failure::NotASigningKey)?;
    let signature: Signature = key.sign(&bytes_of(&request.text)?);
    Ok(Signed {
        signature: STANDARD.encode(signature.to_bytes()),
    })
}

fn agreement_with_the_peer(request: &Request) -> Result<SharedSecret, Failure> {
    let own = SecretKey::from_slice(&bytes_of(&request.key)?).map_err(Failure::NotAKey)?;
    let peer = PublicKey::from_sec1_bytes(&bytes_of(&request.public_key_of_the_peer)?)
        .map_err(Failure::NotAKey)?;
    Ok(own.diffie_hellman(&peer))
}

fn agreed_on(request: &Request) -> Result<Agreed, Failure> {
    let agreed = agreement_with_the_peer(request)?;
    let secret = secret_from_what_two_keys_agree_on(agreed.raw_secret_bytes().as_slice())
        .map_err(Failure::NoSecret)?;
    Ok(Agreed {
        secret: STANDARD.encode(secret.as_slice()),
    })
}

fn key_of_the_ciphertext(request: &Request) -> Result<[u8; 32], Failure> {
    let agreed = agreement_with_the_peer(request)?;
    let mut key = [0_u8; 32];
    Hkdf::<Sha256>::new(
        Some(&bytes_of(&request.salt)?),
        agreed.raw_secret_bytes().as_slice(),
    )
    .expand(&bytes_of(&request.info)?, &mut key)
    .map_err(Failure::NotDerived)?;
    Ok(key)
}

fn opened(request: &Request) -> Result<Zeroizing<Vec<u8>>, Failure> {
    let bytes = bytes_of(&request.sealed)?;
    let (iv, ciphertext) = bytes
        .split_at_checked(IV_BYTES)
        .ok_or(Failure::NothingSealed)?;
    let sealed = Sealed {
        iv: STANDARD.encode(iv),
        ct: STANDARD.encode(ciphertext),
    };
    let associated_data =
        String::from_utf8(bytes_of(&request.associated_data)?).map_err(Failure::NotText)?;
    sealed::open(&key_of_the_ciphertext(request)?, &sealed, &associated_data)
        .map_err(Failure::Sealed)
}

fn request() -> Result<Request, Failure> {
    serde_json::from_reader(io::stdin()).map_err(Failure::NotJson)
}

fn json_of(answer: &impl Serialize) -> Result<String, Failure> {
    serde_json::to_string(answer).map_err(Failure::NotJson)
}

fn use_a_key() -> Result<(), Failure> {
    let own_file = env::args().next().ok_or(Failure::NoSuchAct)?;
    let uses_file = PathBuf::from(own_file).with_file_name(NAME_OF_THE_USES_BEFORE_THE_LOCK);
    let uses: u32 = match fs::read_to_string(&uses_file) {
        Ok(text) => text.parse().map_err(Failure::UsesNotCounted)?,
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(cause) => return Err(Failure::UsesNotRead(cause)),
    };
    let uses_after_this_one = uses.checked_sub(1).ok_or(Failure::ScreenLocked)?;
    fs::write(uses_file, uses_after_this_one.to_string()).map_err(Failure::UsesNotWritten)
}

fn request_for_a_key() -> Result<Request, Failure> {
    let request = request()?;
    use_a_key()?;
    Ok(request)
}

fn answer() -> Result<String, Failure> {
    match env::args().nth(1).as_deref() {
        Some("make") => json_of(&new_key()?),
        Some("agree") => json_of(&agreed_on(&request()?)?),
        Some("make-asking-keys") => json_of(&new_keys()?),
        Some("sign") => json_of(&signed(&request_for_a_key()?)?),
        Some("open") => json_of(&Opened {
            opened: STANDARD.encode(opened(&request_for_a_key()?)?),
        }),
        Some(_) | None => Err(Failure::NoSuchAct),
    }
}

fn main() -> ExitCode {
    match answer() {
        Ok(answer) => {
            println!("{answer}");
            ExitCode::SUCCESS
        }
        Err(Failure::Sealed(sealed::Failure::NotOpened(_))) => {
            ExitCode::from(STATUS_OF_A_CIPHERTEXT_THAT_DOES_NOT_OPEN)
        }
        Err(cause) => {
            eprintln!("{cause}");
            ExitCode::from(if matches!(cause, Failure::ScreenLocked) {
                STATUS_OF_A_LOCKED_SCREEN
            } else {
                STATUS_OF_A_FAILURE
            })
        }
    }
}
