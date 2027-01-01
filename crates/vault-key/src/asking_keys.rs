use crate::enclave::{output_of_a_success, Failure, HelperProgram};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

const STATUS_OF_A_CIPHERTEXT_THAT_DOES_NOT_OPEN: i32 = 4;

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AskingKey {
    pub key: String,
    pub public_key: String,
}

#[derive(Deserialize, Serialize)]
pub struct AskingKeys {
    pub encryption: AskingKey,
    pub signature: AskingKey,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ciphertext {
    pub key: String,
    pub public_key_of_the_peer: String,
    pub salt: String,
    pub info: String,
    pub sealed: String,
    pub associated_data: String,
}

#[derive(Deserialize)]
struct AnswerWithTheOpened {
    opened: Zeroizing<String>,
}

#[derive(Serialize)]
struct AskToSign {
    key: String,
    text: String,
}

#[derive(Deserialize)]
struct AnswerWithASignature {
    signature: String,
}

impl HelperProgram {
    pub fn signature_of(&self, text: &[u8], key: &str) -> Result<Vec<u8>, Failure> {
        let ask = AskToSign {
            key: key.to_owned(),
            text: STANDARD.encode(text),
        };
        let input = serde_json::to_vec(&ask).map_err(Failure::AskNotWritten)?;
        let answer: AnswerWithASignature = serde_json::from_slice(&self.output_of("sign", &input)?)
            .map_err(Failure::AnswerNotRead)?;
        STANDARD
            .decode(answer.signature)
            .map_err(Failure::AnswerNotBase64)
    }

    pub fn new_asking_keys(&self) -> Result<AskingKeys, Failure> {
        let output = self.output_of("make-asking-keys", &[])?;
        serde_json::from_slice(&output).map_err(Failure::AnswerNotRead)
    }

    pub fn opened(&self, ciphertext: &Ciphertext) -> Result<Zeroizing<Vec<u8>>, Failure> {
        let input = serde_json::to_vec(ciphertext).map_err(Failure::AskNotWritten)?;
        let ended = self.asked("open", &input)?;
        if ended.status.code() == Some(STATUS_OF_A_CIPHERTEXT_THAT_DOES_NOT_OPEN) {
            return Err(Failure::CiphertextNotOpened);
        }
        let output = Zeroizing::new(output_of_a_success(ended)?);
        let answer: AnswerWithTheOpened =
            serde_json::from_slice(&output).map_err(Failure::AnswerNotRead)?;
        STANDARD
            .decode(answer.opened.as_bytes())
            .map(Zeroizing::new)
            .map_err(Failure::AnswerNotBase64)
    }
}
