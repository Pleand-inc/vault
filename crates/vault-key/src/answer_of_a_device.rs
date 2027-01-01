use crate::asking_keys::{AskingKey, Ciphertext};
use crate::keys::label_of;
use crate::keys_of_a_device::{GivenKey, KeyOfADevice};
use crate::question::NamedKey;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::Deserialize;
use sha2::{Digest, Sha256};

const VERSION_OF_THE_LAYOUT: [u8; 1] = [1];
const BYTES_OF_A_PUBLIC_KEY: usize = 65;
const NAME_OF_AN_ANSWER: &str = "pleand-vault/approval/answer/v1";

pub struct Approval {
    pub id: String,
    pub question: Vec<u8>,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum Reason {
    NoKey,
    TwoKeys,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
pub struct NotGiven {
    #[serde(flatten)]
    pub key: NamedKey,
    pub reason: Reason,
}

pub enum AnswerOfADevice {
    Keys(Vec<GivenKey>),
    NotGiven(Vec<NotGiven>),
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Plaintext {
    keys: Option<Vec<GivenKey>>,
    not_given: Option<Vec<NotGiven>>,
}

impl NamedKey {
    #[must_use]
    pub fn label(&self) -> String {
        label_of(&self.name, self.environment.as_deref())
    }

    #[must_use]
    pub fn names(&self, key: &KeyOfADevice) -> bool {
        self.name == key.name && self.environment == key.environment
    }
}

#[must_use]
pub fn labels_of(keys: &[NamedKey]) -> String {
    let labels: Vec<String> = keys.iter().map(NamedKey::label).collect();
    labels.join(", ")
}

#[must_use]
pub fn ciphertext_for_the_asking_device(
    text: &str,
    name: &str,
    (opened_by, key_of_the_questions): (&AskingKey, &[u8]),
) -> Option<Ciphertext> {
    let bytes = URL_SAFE_NO_PAD.decode(text).ok()?;
    let (version, after_the_version) = bytes.split_first_chunk()?;
    let (peer, sealed) = after_the_version.split_first_chunk::<BYTES_OF_A_PUBLIC_KEY>()?;
    (*version == VERSION_OF_THE_LAYOUT).then(|| Ciphertext {
        key: opened_by.key.clone(),
        public_key_of_the_peer: STANDARD.encode(peer),
        salt: STANDARD.encode(key_of_the_questions),
        info: STANDARD.encode(name),
        sealed: STANDARD.encode(sealed),
        associated_data: String::new(),
    })
}

#[must_use]
pub fn ciphertext_of(
    answer: &str,
    approval: &Approval,
    opened_with: (&AskingKey, &[u8]),
) -> Option<Ciphertext> {
    let name = [
        NAME_OF_AN_ANSWER,
        approval.id.as_str(),
        &URL_SAFE_NO_PAD.encode(Sha256::digest(&approval.question)),
    ]
    .join("\n");
    ciphertext_for_the_asking_device(answer, &name, opened_with)
}

fn are_the_asked(given: &[GivenKey], asked: &[NamedKey]) -> bool {
    given.len() == asked.len()
        && asked
            .iter()
            .all(|asked| given.iter().any(|given| asked.names(&given.key)))
        && given.iter().all(GivenKey::is_of_the_form)
}

fn in_the_order_of_the_question(
    mut not_given: Vec<NotGiven>,
    asked: &[NamedKey],
) -> Option<Vec<NotGiven>> {
    let mut ordered = Vec::new();
    for asked in asked {
        let place = not_given
            .iter()
            .position(|not_given| not_given.key == *asked);
        ordered.extend(place.map(|place| not_given.remove(place)));
    }
    (not_given.is_empty() && !ordered.is_empty()).then_some(ordered)
}

#[must_use]
pub fn answer_to_the_question(opened: &[u8], asked: &[NamedKey]) -> Option<AnswerOfADevice> {
    let plaintext: Plaintext = serde_json::from_slice(opened).ok()?;
    match (plaintext.keys, plaintext.not_given) {
        (Some(keys), None) => are_the_asked(&keys, asked).then_some(AnswerOfADevice::Keys(keys)),
        (None, Some(not_given)) => {
            in_the_order_of_the_question(not_given, asked).map(AnswerOfADevice::NotGiven)
        }
        (Some(_), Some(_)) | (None, None) => None,
    }
}
