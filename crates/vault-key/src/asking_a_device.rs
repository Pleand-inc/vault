use crate::answer_of_a_device::{ciphertext_of, Approval};
use crate::approvals::{
    AnswerToAQuestion, AnswerToAWithdrawal, Approvals, SigningDevice, StateOfAnApproval,
};
use crate::asking_keys::Ciphertext;
use crate::client::Surroundings;
use crate::connection::{self, key_of_the_questions, ConnectedAccount, KeyOfTheQuestions};
use crate::enclave::{self, HelperProgram};
use crate::places::Places;
use crate::question::{self, sealed_with};
use crate::record::Refusal;
use crate::sender::Sender;
use crate::signals::Heard;
use ::vault_file::access::file_of_a_lock;
use serde::Serialize;
use std::fmt;
use std::fs::{File, TryLockError};
use std::io;
use std::mem;
use std::time::{Duration, Instant, SystemTime};
use zeroize::Zeroizing;

const TIME_TO_WAIT: Duration = Duration::from_secs(600);
const PAUSE_BETWEEN_TWO_QUESTIONS_FOR_THE_STATE: Duration = Duration::from_secs(2);
const PAUSE_BETWEEN_LOOKS_AT_THE_TURN: Duration = Duration::from_millis(100);
const TIME_TO_REMOVE_AN_ANSWER: Duration = Duration::from_secs(5);
const TIME_TO_WITHDRAW_AFTER_A_SIGNAL: Duration = Duration::from_secs(4);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ending {
    Refused,
    NotAnswered,
    AnswerNotOpened,
    AskedTooOften,
    AnotherRequestAsks,
    ConnectionEnded,
    Withdrawn,
    ScreenLocked,
}

#[derive(Debug)]
pub enum Fault {
    Connection(connection::Failure),
    Question(question::Failure),
    TurnNotTaken(io::Error),
    SignalsNotHeard(io::Error),
}

#[derive(Debug)]
pub enum Failure {
    Ended(Ending),
    Fault(Fault),
}

impl fmt::Display for Fault {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Connection(cause) => write!(formatter, "{cause}"),
            Self::Question(cause) => write!(formatter, "{cause}"),
            Self::TurnNotTaken(cause) => write!(
                formatter,
                "이 Mac의 다른 요청과 차례를 나누지 못했습니다: {cause}"
            ),
            Self::SignalsNotHeard(cause) => {
                write!(formatter, "신호를 받을 준비를 하지 못했습니다: {cause}")
            }
        }
    }
}

impl From<Fault> for Failure {
    fn from(fault: Fault) -> Self {
        Self::Fault(fault)
    }
}

impl From<Ending> for Refusal {
    fn from(ending: Ending) -> Self {
        match ending {
            Ending::Refused => Self::DeviceRefused,
            Ending::NotAnswered => Self::DeviceDidNotAnswer,
            Ending::AnswerNotOpened => Self::AnswerNotOpened,
            Ending::AskedTooOften | Ending::AnotherRequestAsks => Self::DeviceNotAsked,
            Ending::ConnectionEnded => Self::ConnectionEnded,
            Ending::Withdrawn => Self::Withdrawn,
            Ending::ScreenLocked => Self::ScreenLocked,
        }
    }
}

pub struct Asker {
    pub places: Places,
    pub helper: HelperProgram,
    pub sender: Sender,
    pub clock: Box<dyn Fn() -> SystemTime>,
}

pub enum Reply {
    Opened(Option<Zeroizing<Vec<u8>>>),
    ServerNotReached,
    DeviceEnded,
}

enum Added {
    Approval(Approval),
    ServerNotReached,
    DeviceEnded,
}

#[derive(Default)]
pub struct Progress {
    pub signals: Option<Heard>,
    told_of_another_request: bool,
    sent_a_question: bool,
}

impl Progress {
    #[must_use]
    pub fn until(heard: Heard) -> Self {
        Self {
            signals: Some(heard),
            ..Self::default()
        }
    }

    #[must_use]
    pub fn goes_on(&self) -> bool {
        !self.signals.as_ref().is_some_and(Heard::a_signal_came)
    }

    pub fn check_that_it_goes_on(&self) -> Result<(), Failure> {
        if self.goes_on() {
            Ok(())
        } else {
            Err(Failure::Ended(Ending::Withdrawn))
        }
    }
}

impl Asker {
    pub fn accounts(&self) -> Result<Vec<ConnectedAccount>, Failure> {
        connection::of_each_account(&self.places).map_err(|cause| Fault::Connection(cause).into())
    }

    fn has_passed(&self, time: Duration, since: SystemTime) -> bool {
        (self.clock)()
            .duration_since(since)
            .is_ok_and(|passed| passed >= time)
    }

    pub fn turn_to_ask(
        &self,
        (surroundings, tell_that_it_waits): (&dyn Surroundings, &dyn Fn()),
        progress: &mut Progress,
    ) -> Result<File, Failure> {
        let turn = file_of_a_lock(&self.places.turn_file).map_err(Fault::TurnNotTaken)?;
        let began_to_wait_at = (self.clock)();
        loop {
            match turn.try_lock() {
                Ok(()) => return Ok(turn),
                Err(TryLockError::WouldBlock) => {}
                Err(TryLockError::Error(cause)) => return Err(Fault::TurnNotTaken(cause).into()),
            }
            if !mem::replace(&mut progress.told_of_another_request, true) {
                tell_that_it_waits();
            }
            progress.check_that_it_goes_on()?;
            if self.has_passed(TIME_TO_WAIT, began_to_wait_at) {
                return Err(Failure::Ended(Ending::AnotherRequestAsks));
            }
            surroundings.wait(PAUSE_BETWEEN_LOOKS_AT_THE_TURN, &|| progress.goes_on());
        }
    }

    pub fn reply_of_a_device(
        &self,
        (account, what): (&ConnectedAccount, &impl Serialize),
        ((surroundings, tell_that_it_waits), progress): (
            (&dyn Surroundings, &dyn Fn()),
            &mut Progress,
        ),
    ) -> Result<Reply, Failure> {
        let connection = &account.connection;
        let key = match key_of_the_questions(connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Err(Failure::Ended(Ending::ScreenLocked));
            }
            Err(_another_failure) => return Ok(Reply::ServerNotReached),
        };
        let device = SigningDevice::of(connection, self.helper.clone(), self.sender.clone());
        let mut approvals = Approvals::of(device);
        let approval = match self.added((&mut approvals, progress), (&key, what))? {
            Added::Approval(approval) => approval,
            Added::ServerNotReached => return Ok(Reply::ServerNotReached),
            Added::DeviceEnded => {
                self.take_away(account)?;
                return Ok(Reply::DeviceEnded);
            }
        };
        tell_that_it_waits();
        let answer = self
            .answer_of_a_device((&mut approvals, &approval.id), (surroundings, progress))
            .or_else(|failure| {
                if matches!(failure, Failure::Ended(Ending::ConnectionEnded)) {
                    self.take_away(account)?;
                }
                Err(failure)
            })?;
        let opened_with = (&connection.keys.encryption, key.bytes.as_slice());
        let opened = ciphertext_of(&answer, &approval, opened_with)
            .map(|ciphertext| self.opened(&ciphertext))
            .transpose()?
            .flatten();
        approvals.remove_within(
            TIME_TO_REMOVE_AN_ANSWER,
            (&approval.id, self.clock.as_ref()),
        );
        Ok(Reply::Opened(opened))
    }

    fn opened(&self, ciphertext: &Ciphertext) -> Result<Option<Zeroizing<Vec<u8>>>, Failure> {
        match self.helper.opened(ciphertext) {
            Ok(opened) => Ok(Some(opened)),
            Err(enclave::Failure::ScreenLocked(_)) => Err(Failure::Ended(Ending::ScreenLocked)),
            Err(_another_failure) => Ok(None),
        }
    }

    pub fn take_away(&self, account: &ConnectedAccount) -> Result<(), Failure> {
        let places = self.places.of_the_account(account.further.as_ref());
        connection::take_away_that_of(&account.connection.device, &places)
            .map_err(|cause| Fault::Connection(cause).into())
    }

    fn added(
        &self,
        (approvals, progress): (&mut Approvals, &mut Progress),
        (key, what): (&KeyOfTheQuestions, &impl Serialize),
    ) -> Result<Added, Failure> {
        let mut has_withdrawn = false;
        loop {
            let question = sealed_with(key, what, (self.clock)()).map_err(Fault::Question)?;
            let is_the_first = !mem::replace(&mut progress.sent_a_question, true);
            let around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool) =
                (self.clock.as_ref(), &|| progress.goes_on());
            match approvals.ask(&question, around) {
                AnswerToAQuestion::Added { id } => {
                    return Ok(Added::Approval(Approval { id, question }))
                }
                AnswerToAQuestion::TooOften => {
                    return Err(Failure::Ended(Ending::AskedTooOften));
                }
                AnswerToAQuestion::DeviceNotRecognized => return Ok(Added::DeviceEnded),
                AnswerToAQuestion::ScreenLocked => {
                    return Err(Failure::Ended(Ending::ScreenLocked));
                }
                AnswerToAQuestion::AnotherWaits { id } if !has_withdrawn => {
                    has_withdrawn = true;
                    match approvals.withdraw(&id, around) {
                        AnswerToAWithdrawal::Something => {}
                        AnswerToAWithdrawal::ScreenLocked => {
                            return Err(Failure::Ended(Ending::ScreenLocked));
                        }
                        AnswerToAWithdrawal::Nothing => {
                            progress.check_that_it_goes_on()?;
                            return Ok(Added::ServerNotReached);
                        }
                    }
                }
                AnswerToAQuestion::Nothing if is_the_first => progress.check_that_it_goes_on()?,
                AnswerToAQuestion::Nothing
                | AnswerToAQuestion::OfNoUse
                | AnswerToAQuestion::AnotherWaits { .. } => {
                    progress.check_that_it_goes_on()?;
                    return Ok(Added::ServerNotReached);
                }
            }
        }
    }

    fn answer_of_a_device(
        &self,
        (approvals, id): (&mut Approvals, &str),
        (surroundings, progress): (&dyn Surroundings, &Progress),
    ) -> Result<String, Failure> {
        let added_at = (self.clock)();
        let goes_on = || progress.goes_on();
        loop {
            let is_the_last = self.has_passed(TIME_TO_WAIT, added_at);
            let asked_at = Instant::now();
            let ending = match approvals.state_of(id, (self.clock.as_ref(), &goes_on)) {
                StateOfAnApproval::Given { answer } => return Ok(answer),
                StateOfAnApproval::Waits => None,
                StateOfAnApproval::Refused => Some(Ending::Refused),
                StateOfAnApproval::Ended => Some(Ending::NotAnswered),
                StateOfAnApproval::DeviceNotRecognized => Some(Ending::ConnectionEnded),
                StateOfAnApproval::ScreenLocked => Some(Ending::ScreenLocked),
            };
            if let Some(ending) = ending {
                return Err(Failure::Ended(ending));
            }
            if let Err(withdrawn) = progress.check_that_it_goes_on() {
                approvals.remove_within(TIME_TO_WITHDRAW_AFTER_A_SIGNAL, (id, self.clock.as_ref()));
                return Err(withdrawn);
            }
            if is_the_last {
                return Err(Failure::Ended(Ending::NotAnswered));
            }
            surroundings.wait(
                PAUSE_BETWEEN_TWO_QUESTIONS_FOR_THE_STATE.saturating_sub(asked_at.elapsed()),
                &goes_on,
            );
        }
    }
}
