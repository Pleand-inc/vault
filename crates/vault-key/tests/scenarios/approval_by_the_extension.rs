#![cfg(test)]

use crate::connected_mac::{asking_device, presence_of_the_tests};
use crate::server_of_the_tests::Question;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::Deserialize;
use vault_key::answer_of_a_device::{
    answer_to_the_question, ciphertext_of, AnswerOfADevice, Approval,
};
use vault_key::asking_keys::AskingKey;
use vault_key::enclave::HelperProgram;
use vault_key::keys::Level;
use vault_key::keys_of_a_device::{Each, OpensFor};

const ANSWERED_BY_THE_EXTENSION: &str =
    include_str!("../fixtures/approval-answered-by-the-extension.json");
const MINUTES_OF_30_DAYS: u64 = 43_200;

#[derive(Deserialize)]
struct AnsweredApproval {
    approval: String,
    asked: Question,
    question: String,
    answer: String,
}

#[test]
fn an_answer_that_the_extension_sealed_opens_to_the_keys_of_the_question_with_the_time_of_each() {
    let answered: AnsweredApproval = serde_json::from_str(ANSWERED_BY_THE_EXTENSION).unwrap();
    let device = asking_device();
    let approval = Approval {
        id: answered.approval,
        question: URL_SAFE_NO_PAD.decode(answered.question).unwrap(),
    };
    let question: Question =
        serde_json::from_slice(&device.plaintext_in(&approval.question)).unwrap();
    assert_eq!(question, answered.asked);
    let opened_by = AskingKey {
        key: device.private_key,
        public_key: device.encryption_public_key,
    };
    let key_of_the_questions = URL_SAFE_NO_PAD.decode(device.key_of_the_questions).unwrap();
    let helper = HelperProgram {
        program: presence_of_the_tests(),
        words: Vec::new(),
    };

    let ciphertext = ciphertext_of(
        &answered.answer,
        &approval,
        (&opened_by, &key_of_the_questions),
    )
    .unwrap();
    let opened = helper.opened(&ciphertext).unwrap();

    let Some(AnswerOfADevice::Keys(keys)) = answer_to_the_question(&opened, &answered.asked.keys)
    else {
        panic!("the answer holds no keys of the question");
    };
    let given: Vec<_> = keys
        .iter()
        .map(|given| &given.key)
        .map(|key| (key.name.as_str(), key.level, key.password.as_str()))
        .collect();
    assert_eq!(
        given,
        [
            ("first", Level::Open, "value of first in the extension"),
            ("second", Level::Asked, "value of second in the extension"),
        ]
    );
    assert!(matches!(
        &keys[0].opens_for,
        OpensFor::Minutes(minutes) if minutes.as_u64() == Some(MINUTES_OF_30_DAYS)
    ));
    assert!(matches!(keys[1].opens_for, OpensFor::Each(Each::Use)));
}
