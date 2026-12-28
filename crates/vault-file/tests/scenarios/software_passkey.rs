#![cfg(test)]

use crate::support::{raw, text_in, FieldsAsWritten};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hkdf::Hkdf;
use serde::Deserialize;
use serde_json::value::RawValue;
use sha2::Sha256;
use vault_file::changing::NewVault;
use vault_file::sealed::{open, random_bytes, seal, Sealed};

#[derive(Deserialize)]
pub struct Passkey {
    pub credential: String,
    pub output: String,
}

#[derive(Deserialize)]
struct SlotToOpen {
    credential: String,
    salt: String,
    wrapped: Sealed,
}

fn aad_in(id: &str) -> String {
    format!("chrome-vault/v1/{id}/dek/passkey")
}

fn base64_of_random_bytes<const LENGTH: usize>() -> String {
    STANDARD.encode(random_bytes::<LENGTH>().unwrap())
}

impl Passkey {
    pub fn new() -> Self {
        Self {
            credential: base64_of_random_bytes::<16>(),
            output: base64_of_random_bytes::<32>(),
        }
    }

    fn wrapping_key_with(&self, salt: &str) -> [u8; 32] {
        let output = STANDARD.decode(&self.output).unwrap();
        let salt = STANDARD.decode(salt).unwrap();
        let mut key = [0_u8; 32];
        Hkdf::<Sha256>::new(Some(&salt), &output)
            .expand(b"chrome-vault/passkey-kek/v1", &mut key)
            .unwrap();
        key
    }

    pub fn slot_in(&self, made: &NewVault) -> FieldsAsWritten {
        let salt = base64_of_random_bytes::<32>();
        let wrapped = seal(
            &self.wrapping_key_with(&salt),
            made.key.bytes(),
            &aad_in(made.vault.id()),
        )
        .unwrap();
        let of_the_text = |text: &str| raw(&format!("\"{text}\""));
        FieldsAsWritten::from([
            ("kdf".to_owned(), of_the_text("HKDF-SHA256")),
            ("credential".to_owned(), of_the_text(&self.credential)),
            ("rpId".to_owned(), of_the_text("vault.company.example")),
            ("salt".to_owned(), of_the_text(&salt)),
            (
                "accountSalt".to_owned(),
                of_the_text(&base64_of_random_bytes::<32>()),
            ),
            (
                "wrapped".to_owned(),
                raw(&serde_json::to_string(&wrapped).unwrap()),
            ),
            (
                "addedAt".to_owned(),
                of_the_text("2026-12-22T00:00:00.000Z"),
            ),
        ])
    }

    pub fn key_in(&self, id: &str, passkeys: &RawValue) -> Vec<u8> {
        let slots: Vec<SlotToOpen> = serde_json::from_str(passkeys.get()).unwrap();
        let slot = slots
            .iter()
            .find(|slot| slot.credential == self.credential)
            .unwrap();
        open(
            &self.wrapping_key_with(&slot.salt),
            &slot.wrapped,
            &aad_in(id),
        )
        .unwrap()
        .to_vec()
    }
}

pub fn list_of(slots: &[FieldsAsWritten]) -> Box<RawValue> {
    raw(&serde_json::to_string(slots).unwrap())
}

#[test]
fn a_slot_that_web_crypto_made_opens_with_the_output_of_its_passkey() {
    let slots = raw(r#"[{
        "kdf": "HKDF-SHA256",
        "credential": "Y3JlZGVudGlhbA==",
        "rpId": "vault.company.example",
        "salt": "lpeYmZqbnJ2en6ChoqOkpaanqKmqq6ytrq+wsbKztLU=",
        "accountSalt": "yMnKy8zNzs/Q0dLT1NXW19jZ2tvc3d7f4OHi4+Tl5uc=",
        "wrapped": {
            "iv": "BwgJCgsMDQ4PEBES",
            "ct": "F7c5ArQ9b5094GHl8G8cb3aYIBERxGgm1N4TNSNUEuSBtfdMOgO0RrNZJ7DVVO7h"
        },
        "addedAt": "2026-12-22T00:00:00.000Z"
    }]"#);
    let passkey = Passkey {
        credential: text_in(&raw(r#""Y3JlZGVudGlhbA==""#)),
        output: "ZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXp7fH1+f4CBgoM=".to_owned(),
    };

    let key = passkey.key_in("AQIDBAUGBwgJCgsMDQ4PEA==", &slots);

    assert_eq!(
        STANDARD.encode(key),
        "KCkqKywtLi8wMTIzNDU2Nzg5Ojs8PT4/QEFCQ0RFRkc="
    );
}
