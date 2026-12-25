use crate::answer_of_a_device::{
    answer_to_the_question, ciphertext_of, labels_of, AnswerOfADevice, Approval, NotGiven, Reason,
};
use crate::approvals::{
    AnswerToAQuestion, AnswerToAWithdrawal, Approvals, SigningDevice, StateOfAnApproval,
};
use crate::asking_keys::Ciphertext;
use crate::client::{self, GrantedRun, Look, Order, Surroundings};
use crate::connection::{self, key_of_the_questions, Connection, KeyOfTheQuestions};
use crate::enclave::{self, HelperProgram};
use crate::keys::Level;
use crate::keys_of_a_device::{HandedKey, KeyOfADevice};
use crate::news::News;
use crate::opening::why_of_the_minutes;
use crate::places::{self, minutes_in, Places};
use crate::protocol::{Act, Names, Why};
use crate::question::{self, NamedKey, WhatIsAsked};
use crate::record::{self, file_name_of, FirstLine, Refusal, RunToRecord};
use crate::sender::Sender;
use crate::serving::new_id;
use crate::signals::Heard;
use ::vault_file::access::file_of_a_lock;
use std::fmt;
use std::fs::{File, TryLockError};
use std::io;
use std::iter;
use std::mem;
use std::time::{Duration, Instant, SystemTime};
use zeroize::Zeroizing;

const TIME_TO_WAIT: Duration = Duration::from_secs(600);
const PAUSE_BETWEEN_TWO_QUESTIONS_FOR_THE_STATE: Duration = Duration::from_secs(2);
const PAUSE_BETWEEN_LOOKS_AT_THE_TURN: Duration = Duration::from_millis(100);
const TIME_TO_REMOVE_AN_ANSWER: Duration = Duration::from_secs(5);
const TIME_TO_WITHDRAW_AFTER_A_SIGNAL: Duration = Duration::from_secs(4);
const START_OF_EACH_MESSAGE: &str = "키를 열지 못했습니다.";

#[derive(Debug)]
pub enum Ending {
    Refused,
    NotAnswered,
    CannotGive(Vec<NotGiven>),
    AnswerNotOpened,
    AskedTooOften,
    TooManyKeys,
    AnotherRunAsks,
    ConnectionEnded,
    Withdrawn,
    ScreenLocked,
}

#[derive(Debug)]
pub enum Failure {
    Ended(Ending),
    Client(client::Failure),
    Connection(connection::Failure),
    Question(question::Failure),
    TurnNotTaken(io::Error),
    SignalsNotHeard(io::Error),
}

fn labels_for_the(reason: Reason, not_given: &[NotGiven]) -> Option<String> {
    let keys: Vec<NamedKey> = not_given
        .iter()
        .filter(|not_given| not_given.reason == reason)
        .map(|not_given| not_given.key.clone())
        .collect();
    (!keys.is_empty()).then(|| labels_of(&keys))
}

fn write_what_was_not_given(
    formatter: &mut fmt::Formatter<'_>,
    not_given: &[NotGiven],
) -> fmt::Result {
    if let Some(keys) = labels_for_the(Reason::NoKey, not_given) {
        write!(
            formatter,
            " 답한 기기의 금고에 없는 키입니다: {keys}. 이름과 환경을 확인하세요."
        )?;
    }
    if let Some(keys) = labels_for_the(Reason::TwoKeys, not_given) {
        write!(
            formatter,
            " 답한 기기의 금고에 여러 개 있는 키입니다: {keys}. 하나만 남기세요."
        )?;
    }
    formatter.write_str(" 그 뒤에 다시 실행하세요.")
}

impl fmt::Display for Ending {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(START_OF_EACH_MESSAGE)?;
        match self {
            Self::Refused => formatter.write_str(" 승인이 거절됐습니다."),
            Self::NotAnswered => formatter
                .write_str(" 10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요."),
            Self::CannotGive(not_given) => write_what_was_not_given(formatter, not_given),
            Self::AnswerNotOpened => formatter
                .write_str(" 받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요."),
            Self::AskedTooOften => formatter.write_str(
                " 승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있습니다.",
            ),
            Self::TooManyKeys => formatter.write_str(
                " 한 번에 청할 수 있는 키보다 많습니다. 키를 나누어 실행하세요.",
            ),
            Self::AnotherRunAsks => formatter.write_str(
                " 이 Mac의 다른 실행이 승인을 기다리고 있습니다. 그 실행이 끝난 뒤 다시 실행하세요.",
            ),
            Self::ConnectionEnded => formatter.write_str(
                " 이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.",
            ),
            Self::Withdrawn => formatter.write_str(" 신호를 받아 승인을 더 기다리지 않습니다."),
            Self::ScreenLocked => formatter.write_str(
                " 이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.",
            ),
        }
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Ended(ending) => write!(formatter, "{ending}"),
            Self::Client(cause) => write!(formatter, "{cause}"),
            Self::Connection(cause) => write!(formatter, "{START_OF_EACH_MESSAGE} {cause}."),
            Self::Question(cause) => write!(formatter, "{START_OF_EACH_MESSAGE} {cause}."),
            Self::TurnNotTaken(cause) => write!(
                formatter,
                "{START_OF_EACH_MESSAGE} 이 Mac의 다른 실행과 차례를 나누지 못했습니다: {cause}."
            ),
            Self::SignalsNotHeard(cause) => write!(
                formatter,
                "{START_OF_EACH_MESSAGE} 신호를 받을 준비를 하지 못했습니다: {cause}."
            ),
        }
    }
}

impl From<&Ending> for Refusal {
    fn from(ending: &Ending) -> Self {
        match ending {
            Ending::Refused => Self::DeviceRefused,
            Ending::NotAnswered => Self::DeviceDidNotAnswer,
            Ending::CannotGive(_) => Self::DeviceCannotGive,
            Ending::AnswerNotOpened => Self::AnswerNotOpened,
            Ending::AskedTooOften | Ending::TooManyKeys | Ending::AnotherRunAsks => {
                Self::DeviceNotAsked
            }
            Ending::ConnectionEnded => Self::ConnectionEnded,
            Ending::Withdrawn => Self::Withdrawn,
            Ending::ScreenLocked => Self::ScreenLocked,
        }
    }
}

enum Found {
    Granted(GrantedRun),
    NotConnected,
    Needs(Needed),
}

struct Needed {
    connection: Connection,
    names: Vec<String>,
}

enum Asked {
    Added(Approval),
    ServerNotReached,
    DeviceEnded,
}

enum Outcome {
    KeysHandedOver,
    AtTheMac(News),
}

#[derive(Default)]
struct Progress {
    signals: Option<Heard>,
    told_of_another_run: bool,
    ended_an_older_process: bool,
    sent_a_question: bool,
}

impl Progress {
    fn goes_on(&self) -> bool {
        !self.signals.as_ref().is_some_and(Heard::a_signal_came)
    }

    fn check_that_it_goes_on(&self) -> Result<(), Failure> {
        if self.goes_on() {
            Ok(())
        } else {
            Err(Failure::Ended(Ending::Withdrawn))
        }
    }

    fn failure_of(&self, failure: client::Failure) -> Failure {
        match self.check_that_it_goes_on() {
            Ok(()) => Failure::Client(failure),
            Err(withdrawn) => withdrawn,
        }
    }
}

pub struct Asker {
    pub places: Places,
    pub helper: HelperProgram,
    pub sender: Sender,
    pub clock: Box<dyn Fn() -> SystemTime>,
    pub hear_signals: Box<dyn Fn() -> io::Result<Heard>>,
}

fn why_it_is_not_recorded(failure: &record::Failure) -> Why {
    Why::NotRecorded {
        message: failure.to_string(),
    }
}

fn name_given_twice(names: &Names) -> Option<String> {
    let each = || iter::once(&names.name).chain(&names.then);
    each()
        .enumerate()
        .find(|(place, name)| each().take(*place).any(|before| before == *name))
        .map(|(_, name)| name.clone())
}

fn handed_for(asked: &WhatIsAsked, key: KeyOfADevice) -> HandedKey {
    let time = match key.level {
        Level::Open => asked.time_of_a_key,
        Level::Asked => asked.time_of_an_asked_key,
    };
    HandedKey {
        key,
        minutes: minutes_in(time).into(),
    }
}

fn program_of(order: &Order) -> String {
    let typed = order.command.first().cloned().unwrap_or_default();
    file_name_of(&typed).unwrap_or(typed)
}

impl Asker {
    pub fn run(&self, order: &Order, surroundings: &dyn Surroundings) -> Result<u8, Failure> {
        if order.command.is_empty() {
            return Err(Failure::Client(client::Failure::NoCommand));
        }
        let granted = self.granted((order, surroundings));
        if let Err(Failure::Ended(ending)) = &granted {
            if let Err(why) = self.write_a_refusal(ending.into(), order) {
                surroundings.tell(&News::RunNotRecorded {
                    message: why.to_string(),
                });
            }
        }
        client::status_of_the_command(order, granted?, surroundings).map_err(Failure::Client)
    }

    fn write_a_refusal(&self, refusal: Refusal, order: &Order) -> Result<(), Why> {
        let run = RunToRecord {
            act: Act::Run,
            names: order.names.clone(),
            program: order.command.first().cloned(),
        };
        let line = FirstLine {
            refused: Some(refusal),
            ..run
                .line(new_id()?, (self.clock)())
                .map_err(|failure| why_it_is_not_recorded(&failure))?
        };
        record::write_a_first_line(&self.places.record_file, &line)
            .map_err(|failure| why_it_is_not_recorded(&failure))
    }

    fn refused(&self, why: Why, order: &Order) -> Failure {
        Failure::Client(client::Failure::Refused(
            match self.write_a_refusal(Refusal::from(&why), order) {
                Ok(()) => why,
                Err(why_it_is_not_recorded) => why_it_is_not_recorded,
            },
        ))
    }

    fn has_passed(&self, time: Duration, since: SystemTime) -> bool {
        (self.clock)()
            .duration_since(since)
            .is_ok_and(|passed| passed >= time)
    }

    fn granted(&self, around: (&Order, &dyn Surroundings)) -> Result<GrantedRun, Failure> {
        let mut progress = Progress::default();
        let granted = self.granted_after_each_question(around, &mut progress);
        if let (Err(Failure::Ended(Ending::Withdrawn)), Some(heard)) = (&granted, &progress.signals)
        {
            heard.answer_for_the_signal();
        }
        granted
    }

    fn granted_after_each_question(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut Progress,
    ) -> Result<GrantedRun, Failure> {
        loop {
            match self.found((order, surroundings), progress)? {
                Found::Granted(run) => return Ok(run),
                Found::NotConnected => return self.at_the_mac((order, surroundings), progress),
                Found::Needs(needed) => drop(self.what_is_asked(order, needed.names)?),
            }
            if progress.signals.is_none() {
                let heard = (self.hear_signals)().map_err(Failure::SignalsNotHeard)?;
                progress.signals = Some(heard);
            }
            let turn = self.turn_to_ask(surroundings, progress)?;
            let outcome = match self.found((order, surroundings), progress)? {
                Found::Granted(run) => return Ok(run),
                Found::NotConnected => None,
                Found::Needs(needed) => {
                    Some(self.asked_of_a_device((needed, order), (surroundings, progress))?)
                }
            };
            drop(turn);
            match outcome {
                Some(Outcome::KeysHandedOver) => {}
                Some(Outcome::AtTheMac(news)) => {
                    surroundings.tell(&news);
                    return self.at_the_mac((order, surroundings), progress);
                }
                None => return self.at_the_mac((order, surroundings), progress),
            }
        }
    }

    fn found(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut Progress,
    ) -> Result<Found, Failure> {
        let Some(connection) =
            connection::of_the_commands(&self.places).map_err(Failure::Connection)?
        else {
            return Ok(Found::NotConnected);
        };
        loop {
            let look = client::run_without_a_person(
                &self.places.socket,
                order,
                (surroundings, &|| progress.goes_on()),
            );
            match look.map_err(|failure| progress.failure_of(failure))? {
                Look::Granted(run) => {
                    progress.check_that_it_goes_on()?;
                    return Ok(Found::Granted(run));
                }
                Look::NeedsAPerson { names } => {
                    return Ok(Found::Needs(Needed { connection, names }))
                }
                Look::OlderProcessEnded => progress.ended_an_older_process = true,
            }
        }
    }

    fn at_the_mac(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut Progress,
    ) -> Result<GrantedRun, Failure> {
        progress.check_that_it_goes_on()?;
        progress.signals = None;
        client::run_at_the_mac(&self.places.socket, order, surroundings).map_err(|failure| {
            let asks_for_a_code = progress.ended_an_older_process
                && matches!(failure, client::Failure::Refused(Why::NotEnrolled));
            Failure::Client(if asks_for_a_code {
                client::Failure::NotEnrolledAfterTheUpdate
            } else {
                failure
            })
        })
    }

    fn times_of_the_keys(&self) -> Result<(Duration, Duration), places::Failure> {
        let settings_file = &self.places.settings_file;
        Ok((
            places::window(settings_file)?,
            places::time_of_an_approval(settings_file)?,
        ))
    }

    fn what_is_asked(&self, order: &Order, names: Vec<String>) -> Result<WhatIsAsked, Failure> {
        record::check_that_it_can_be_written(&self.places.record_file).map_err(|failure| {
            Failure::Client(client::Failure::Refused(why_it_is_not_recorded(&failure)))
        })?;
        let (time_of_a_key, time_of_an_asked_key) = self
            .times_of_the_keys()
            .map_err(|failure| self.refused(why_of_the_minutes(&failure), order))?;
        if let Some(name) = name_given_twice(&order.names) {
            return Err(self.refused(Why::NamedTwice { name }, order));
        }
        let asked = WhatIsAsked {
            program: program_of(order),
            time_of_a_key,
            time_of_an_asked_key,
            keys: names
                .into_iter()
                .map(|name| NamedKey {
                    name,
                    environment: order.names.environment.clone(),
                })
                .collect(),
        };
        if asked.fits((self.clock)()).map_err(Failure::Question)? {
            Ok(asked)
        } else {
            Err(Failure::Ended(Ending::TooManyKeys))
        }
    }

    fn turn_to_ask(
        &self,
        surroundings: &dyn Surroundings,
        progress: &mut Progress,
    ) -> Result<File, Failure> {
        let turn = file_of_a_lock(&self.places.turn_file).map_err(Failure::TurnNotTaken)?;
        let began_to_wait_at = (self.clock)();
        loop {
            match turn.try_lock() {
                Ok(()) => return Ok(turn),
                Err(TryLockError::WouldBlock) => {}
                Err(TryLockError::Error(cause)) => return Err(Failure::TurnNotTaken(cause)),
            }
            if !progress.told_of_another_run {
                surroundings.tell(&News::WaitsForAnotherRun);
                progress.told_of_another_run = true;
            }
            progress.check_that_it_goes_on()?;
            if self.has_passed(TIME_TO_WAIT, began_to_wait_at) {
                return Err(Failure::Ended(Ending::AnotherRunAsks));
            }
            surroundings.wait(PAUSE_BETWEEN_LOOKS_AT_THE_TURN, &|| progress.goes_on());
        }
    }

    fn asked_of_a_device(
        &self,
        (Needed { connection, names }, order): (Needed, &Order),
        (surroundings, progress): (&dyn Surroundings, &mut Progress),
    ) -> Result<Outcome, Failure> {
        let asked = self.what_is_asked(order, names)?;
        let key = match key_of_the_questions(&connection, &self.helper) {
            Ok(key) => key,
            Err(connection::Failure::Helper(enclave::Failure::ScreenLocked(_))) => {
                return Err(Failure::Ended(Ending::ScreenLocked));
            }
            Err(_another_failure) => return Ok(Outcome::AtTheMac(News::ServerNotReached)),
        };
        let device = SigningDevice::of(&connection, self.helper.clone(), self.sender.clone());
        let mut approvals = Approvals::of(device);
        let approval = match self.added((&mut approvals, progress), (&key, &asked))? {
            Asked::Added(approval) => approval,
            Asked::ServerNotReached => return Ok(Outcome::AtTheMac(News::ServerNotReached)),
            Asked::DeviceEnded => {
                self.take_away(&connection)?;
                return Ok(Outcome::AtTheMac(News::ConnectionEnded));
            }
        };
        surroundings.tell(&News::WaitsForAnApproval {
            keys: labels_of(&asked.keys),
        });
        let answer = self
            .answer_of_a_device((&mut approvals, &approval.id), (surroundings, progress))
            .or_else(|failure| {
                if matches!(failure, Failure::Ended(Ending::ConnectionEnded)) {
                    self.take_away(&connection)?;
                }
                Err(failure)
            })?;
        let opened_with = (&connection.keys.encryption, key.bytes.as_slice());
        let given = ciphertext_of(&answer, &approval, opened_with)
            .map(|ciphertext| self.opened(&ciphertext))
            .transpose()?
            .flatten()
            .and_then(|opened| answer_to_the_question(&opened, &asked.keys));
        approvals.remove_within(
            TIME_TO_REMOVE_AN_ANSWER,
            (&approval.id, self.clock.as_ref()),
        );
        let keys = match given {
            Some(AnswerOfADevice::Keys(keys)) => keys,
            Some(AnswerOfADevice::NotGiven(not_given)) => {
                return Err(Failure::Ended(Ending::CannotGive(not_given)))
            }
            None => return Err(Failure::Ended(Ending::AnswerNotOpened)),
        };
        client::hand_over(
            &self.places.socket,
            keys.into_iter()
                .map(|key| handed_for(&asked, key))
                .collect(),
            (surroundings, &|| progress.goes_on()),
        )
        .map(|()| Outcome::KeysHandedOver)
        .map_err(|failure| progress.failure_of(failure))
    }

    fn opened(&self, ciphertext: &Ciphertext) -> Result<Option<Zeroizing<Vec<u8>>>, Failure> {
        match self.helper.opened(ciphertext) {
            Ok(opened) => Ok(Some(opened)),
            Err(enclave::Failure::ScreenLocked(_)) => Err(Failure::Ended(Ending::ScreenLocked)),
            Err(_another_failure) => Ok(None),
        }
    }

    fn take_away(&self, connection: &Connection) -> Result<(), Failure> {
        connection::take_away_that_of(&connection.device, &self.places).map_err(Failure::Connection)
    }

    fn added(
        &self,
        (approvals, progress): (&mut Approvals, &mut Progress),
        (key, asked): (&KeyOfTheQuestions, &WhatIsAsked),
    ) -> Result<Asked, Failure> {
        let mut has_withdrawn = false;
        loop {
            let question = asked
                .sealed_with(key, (self.clock)())
                .map_err(Failure::Question)?;
            let is_the_first = !mem::replace(&mut progress.sent_a_question, true);
            let around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool) =
                (self.clock.as_ref(), &|| progress.goes_on());
            match approvals.ask(&question, around) {
                AnswerToAQuestion::Added { id } => {
                    return Ok(Asked::Added(Approval { id, question }))
                }
                AnswerToAQuestion::TooOften => {
                    return Err(Failure::Ended(Ending::AskedTooOften));
                }
                AnswerToAQuestion::DeviceNotRecognized => return Ok(Asked::DeviceEnded),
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
                            return Ok(Asked::ServerNotReached);
                        }
                    }
                }
                AnswerToAQuestion::Nothing if is_the_first => progress.check_that_it_goes_on()?,
                AnswerToAQuestion::Nothing
                | AnswerToAQuestion::OfNoUse
                | AnswerToAQuestion::AnotherWaits { .. } => {
                    progress.check_that_it_goes_on()?;
                    return Ok(Asked::ServerNotReached);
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
