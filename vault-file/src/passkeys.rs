use crate::fields::{self, Fields};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde_json::value::RawValue;

const KDF: &str = "HKDF-SHA256";
const SALT_BYTES: usize = 32;

#[derive(Debug)]
pub enum Failure {
    NotAList(serde_json::Error),
    Slot(fields::Failure),
    AnotherKdf(String),
    SaltNotBase64(base64::DecodeError),
    SaltOfAnotherLength(usize),
}

fn check_the_salt(salt: &str) -> Result<(), Failure> {
    let bytes = STANDARD.decode(salt).map_err(Failure::SaltNotBase64)?;
    if bytes.len() != SALT_BYTES {
        return Err(Failure::SaltOfAnotherLength(bytes.len()));
    }
    Ok(())
}

fn check_the_slot(slot: &RawValue) -> Result<(), Failure> {
    let fields = Fields::read(slot.get().as_bytes()).map_err(Failure::Slot)?;
    let kdf = fields.text("kdf").map_err(Failure::Slot)?;
    if kdf != KDF {
        return Err(Failure::AnotherKdf(kdf));
    }
    for name in ["credential", "rpId", "addedAt"] {
        fields.text(name).map_err(Failure::Slot)?;
    }
    for name in ["salt", "accountSalt"] {
        check_the_salt(&fields.text(name).map_err(Failure::Slot)?)?;
    }
    fields
        .object("wrapped")
        .and_then(|wrapped| wrapped.sealed())
        .map_err(Failure::Slot)?;
    Ok(())
}

pub fn count_of_the_slots_in(list: &RawValue) -> Result<usize, Failure> {
    let slots: Vec<Box<RawValue>> = serde_json::from_str(list.get()).map_err(Failure::NotAList)?;
    for slot in &slots {
        check_the_slot(slot)?;
    }
    Ok(slots.len())
}
