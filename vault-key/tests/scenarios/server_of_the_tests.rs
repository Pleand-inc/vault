#![cfg(test)]

pub use crate::server_of_approvals::{
    answer_from_a_vault, opened_for_the_device, question_in, Approval, Kept, Question,
    ServerOfTheTests, StateOfAnApproval,
};

use crate::server_of_approvals::{
    plaintext_in, Asked, Done, QuestionOfALogin, Received, Recorded, Reply,
};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use std::time::Duration;

pub enum Doing {
    AsAlways,
    Instead(Reply),
    NotReached,
    InsteadAfter(Duration, Reply),
    AnsweredAfter(Duration),
    Held,
    DoneAndHeld,
    DoneAndCut,
}

impl Doing {
    fn done(self, reply_as_always: impl FnOnce() -> Reply) -> Option<Done> {
        let answered_after = |after, reply| Done {
            reply: Some(reply),
            after,
            keeps_the_connection: true,
        };
        let without_a_reply = |keeps_the_connection| Done {
            reply: None,
            after: Duration::ZERO,
            keeps_the_connection,
        };
        Some(match self {
            Self::NotReached => return None,
            Self::AsAlways => answered_after(Duration::ZERO, reply_as_always()),
            Self::Instead(reply) => answered_after(Duration::ZERO, reply),
            Self::InsteadAfter(after, reply) => answered_after(after, reply),
            Self::AnsweredAfter(after) => answered_after(after, reply_as_always()),
            Self::Held => without_a_reply(true),
            Self::DoneAndHeld => {
                reply_as_always();
                without_a_reply(true)
            }
            Self::DoneAndCut => {
                reply_as_always();
                without_a_reply(false)
            }
        })
    }
}

impl ServerOfTheTests {
    pub fn does(&self, does: impl FnMut(&Recorded) -> Doing + Send + 'static) {
        self.with(move |kept| kept.does_from_now_on(does));
    }

    pub fn names_of_each_question(&self) -> Vec<Vec<String>> {
        self.with(|kept| kept.approvals.iter().map(Approval::names).collect())
    }
}

impl Kept {
    pub fn does_from_now_on(&mut self, mut does: impl FnMut(&Recorded) -> Doing + Send + 'static) {
        self.does = Box::new(move |kept, request, address| {
            does(request).done(|| kept.reply_to(request, address))
        });
    }

    pub fn forget_the_refusal(&mut self) {
        self.refused_at = None;
    }
}

impl Approval {
    pub fn question_of_a_login(&self) -> QuestionOfALogin {
        serde_json::from_slice(&self.plaintext()).unwrap()
    }
}

impl Received {
    fn plaintext(&self) -> Vec<u8> {
        let asked: Asked = serde_json::from_slice(&self.request.body).unwrap();
        plaintext_in(&URL_SAFE_NO_PAD.decode(asked.question).unwrap())
    }

    pub fn question(&self) -> Question {
        serde_json::from_slice(&self.plaintext()).unwrap()
    }

    pub fn question_of_a_login(&self) -> QuestionOfALogin {
        serde_json::from_slice(&self.plaintext()).unwrap()
    }
}
