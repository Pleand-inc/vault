use crate::asking_keys::{AskingKey, Ciphertext};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use p256::PublicKey;

pub const BYTES_OF_THE_KEY: usize = 32;
const BYTES_OF_A_PUBLIC_KEY: usize = 65;
const BYTES_OF_THE_SEALED_KEY: usize = 12 + BYTES_OF_THE_KEY + 16;
const VERSION_OF_THE_LAYOUT: [u8; 1] = [1];
const NAME_OF_THE_WRAPPING: &str = "pleand-vault/approval/question-key/v1";

pub struct AskingDevice {
    pub person: String,
    pub device: String,
}

#[must_use]
pub fn ciphertext_of(
    question_key: &str,
    opened_by: &AskingKey,
    given_to: &AskingDevice,
) -> Option<Ciphertext> {
    let bytes = URL_SAFE_NO_PAD.decode(question_key).ok()?;
    let (version, after_the_version) = bytes.split_first_chunk()?;
    let (peer, sealed) = after_the_version.split_first_chunk::<BYTES_OF_A_PUBLIC_KEY>()?;
    let is_of_the_layout = *version == VERSION_OF_THE_LAYOUT
        && sealed.len() == BYTES_OF_THE_SEALED_KEY
        && PublicKey::from_sec1_bytes(peer).is_ok();
    let own = STANDARD.decode(&opened_by.public_key).ok()?;
    is_of_the_layout.then(|| Ciphertext {
        key: opened_by.key.clone(),
        public_key_of_the_peer: STANDARD.encode(peer),
        salt: STANDARD.encode([peer.as_slice(), &own].concat()),
        info: STANDARD.encode(NAME_OF_THE_WRAPPING),
        sealed: STANDARD.encode(sealed),
        associated_data: STANDARD.encode(
            [
                NAME_OF_THE_WRAPPING,
                given_to.person.as_str(),
                given_to.device.as_str(),
            ]
            .join("\n"),
        ),
    })
}
