use crate::answer_of_a_device::{
    answer_to_the_question, labels_of, AnswerOfADevice, NotGiven, Reason,
};
use crate::asking_a_device::{self, Asker, Fault, Progress, Reply};
use crate::client::{self, GrantedRun, Look, Order, Surroundings};
use crate::connection::Connection;
use crate::keys::Level;
use crate::keys_of_a_device::{Each, GivenKey, HandedKey, KeyOfADevice, OpensFor};
use crate::news::News;
use crate::opening::why_of_the_minutes;
use crate::places::{self, minutes_in};
use crate::protocol::{Act, Names, Why};
use crate::question::{KeysThatAreAsked, NamedKey};
use crate::record::{self, file_name_of, FirstLine, Refusal, RunToRecord};
use crate::serving::new_id;
use crate::signals::Heard;
use std::fmt;
use std::io;
use std::iter;

const START_OF_EACH_MESSAGE: &str = "키를 열지 못했습니다.";

#[derive(Debug)]
pub enum Ending {
    OfTheApproval(asking_a_device::Ending),
    CannotGive(Vec<NotGiven>),
    TooManyKeys,
}

#[derive(Debug)]
pub enum Failure {
    Ended(Ending),
    Client(client::Failure),
    Fault(Fault),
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

const fn sentence_of(ending: asking_a_device::Ending) -> &'static str {
    match ending {
        asking_a_device::Ending::Refused => "승인이 거절됐습니다.",
        asking_a_device::Ending::NotAnswered => {
            "10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요."
        }
        asking_a_device::Ending::AnswerNotOpened => {
            "받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요."
        }
        asking_a_device::Ending::AskedTooOften => {
            "승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있습니다."
        }
        asking_a_device::Ending::AnotherRequestAsks => {
            "이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝난 뒤 다시 실행하세요."
        }
        asking_a_device::Ending::ConnectionEnded => {
            "이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요."
        }
        asking_a_device::Ending::Withdrawn => "신호를 받아 승인을 더 기다리지 않습니다.",
        asking_a_device::Ending::ScreenLocked => {
            "이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요."
        }
    }
}

impl fmt::Display for Ending {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(START_OF_EACH_MESSAGE)?;
        match self {
            Self::OfTheApproval(ending) => write!(formatter, " {}", sentence_of(*ending)),
            Self::CannotGive(not_given) => write_what_was_not_given(formatter, not_given),
            Self::TooManyKeys => formatter
                .write_str(" 한 번에 청할 수 있는 키보다 많습니다. 키를 나누어 실행하세요."),
        }
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Ended(ending) => write!(formatter, "{ending}"),
            Self::Client(cause) => write!(formatter, "{cause}"),
            Self::Fault(cause) => write!(formatter, "{START_OF_EACH_MESSAGE} {cause}."),
        }
    }
}

impl From<asking_a_device::Failure> for Failure {
    fn from(failure: asking_a_device::Failure) -> Self {
        match failure {
            asking_a_device::Failure::Ended(ending) => Self::Ended(Ending::OfTheApproval(ending)),
            asking_a_device::Failure::Fault(fault) => Self::Fault(fault),
        }
    }
}

impl From<&Ending> for Refusal {
    fn from(ending: &Ending) -> Self {
        match ending {
            Ending::OfTheApproval(ending) => Self::from(*ending),
            Ending::CannotGive(_) => Self::DeviceCannotGive,
            Ending::TooManyKeys => Self::DeviceNotAsked,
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

enum Outcome {
    KeysOfTheAnswerHeld,
    AtTheMac(News),
}

#[derive(Default)]
struct ProgressOfARun {
    asking: Progress,
    ended_an_older_process: bool,
    keys_of_the_run: Vec<KeyOfADevice>,
}

impl ProgressOfARun {
    fn failure_of(&self, failure: client::Failure) -> Failure {
        match self.asking.check_that_it_goes_on() {
            Ok(()) => Failure::Client(failure),
            Err(withdrawn) => withdrawn.into(),
        }
    }
}

pub struct AskerOfARun {
    pub asker: Asker,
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

const fn minutes_of_the_question(asked: &KeysThatAreAsked, level: Level) -> u64 {
    match level {
        Level::Open => asked.key_minutes,
        Level::Asked => asked.asked_minutes,
    }
}

fn handed_and_kept_for_the_run(
    given: Vec<GivenKey>,
    asked: &KeysThatAreAsked,
) -> (Vec<HandedKey>, Vec<KeyOfADevice>) {
    let mut handed = Vec::new();
    let mut kept_for_the_run = Vec::new();
    for GivenKey { key, opens_for } in given {
        match opens_for {
            OpensFor::Each(Each::Use) => kept_for_the_run.push(key),
            OpensFor::Minutes(minutes) => handed.push(HandedKey { key, minutes }),
            OpensFor::TheMinutesOfTheQuestion => handed.push(HandedKey {
                minutes: minutes_of_the_question(asked, key.level).into(),
                key,
            }),
        }
    }
    (handed, kept_for_the_run)
}

fn program_of(order: &Order) -> String {
    let typed = order.command.first().cloned().unwrap_or_default();
    file_name_of(&typed).unwrap_or(typed)
}

impl AskerOfARun {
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
                .line(new_id()?, (self.asker.clock)())
                .map_err(|failure| why_it_is_not_recorded(&failure))?
        };
        record::write_a_first_line(&self.asker.places.record_file, &line)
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

    fn granted(&self, around: (&Order, &dyn Surroundings)) -> Result<GrantedRun, Failure> {
        let mut progress = ProgressOfARun::default();
        let granted = self.granted_after_each_question(around, &mut progress);
        if let (
            Err(Failure::Ended(Ending::OfTheApproval(asking_a_device::Ending::Withdrawn))),
            Some(heard),
        ) = (&granted, &progress.asking.signals)
        {
            heard.answer_for_the_signal();
        }
        granted
    }

    fn granted_after_each_question(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut ProgressOfARun,
    ) -> Result<GrantedRun, Failure> {
        loop {
            match self.found((order, surroundings), progress)? {
                Found::Granted(run) => return Ok(run),
                Found::NotConnected => return self.at_the_mac((order, surroundings), progress),
                Found::Needs(needed) => drop(self.what_is_asked(order, needed.names)?),
            }
            if progress.asking.signals.is_none() {
                let heard = (self.hear_signals)()
                    .map_err(|cause| Failure::Fault(Fault::SignalsNotHeard(cause)))?;
                progress.asking.signals = Some(heard);
            }
            let tell_that_it_waits = || surroundings.tell(&News::WaitsForAnotherRun);
            let turn = self
                .asker
                .turn_to_ask((surroundings, &tell_that_it_waits), &mut progress.asking)?;
            let outcome = match self.found((order, surroundings), progress)? {
                Found::Granted(run) => return Ok(run),
                Found::NotConnected => None,
                Found::Needs(needed) => {
                    Some(self.asked_of_a_device((needed, order), (surroundings, progress))?)
                }
            };
            drop(turn);
            match outcome {
                Some(Outcome::KeysOfTheAnswerHeld) => {}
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
        progress: &mut ProgressOfARun,
    ) -> Result<Found, Failure> {
        let Some(connection) = self.asker.connection()? else {
            return Ok(Found::NotConnected);
        };
        loop {
            let look = client::run_without_a_person(
                &self.asker.places.socket,
                (order, &progress.keys_of_the_run),
                (surroundings, &|| progress.asking.goes_on()),
            );
            match look.map_err(|failure| progress.failure_of(failure))? {
                Look::Granted(run) => {
                    progress.asking.check_that_it_goes_on()?;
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
        progress: &mut ProgressOfARun,
    ) -> Result<GrantedRun, Failure> {
        progress.asking.check_that_it_goes_on()?;
        progress.asking.signals = None;
        let socket = &self.asker.places.socket;
        let asked = (order, progress.keys_of_the_run.as_slice());
        client::run_at_the_mac(socket, asked, surroundings).map_err(|failure| {
            let asks_for_a_code = progress.ended_an_older_process
                && matches!(failure, client::Failure::Refused(Why::NotEnrolled));
            Failure::Client(if asks_for_a_code {
                client::Failure::NotEnrolledAfterTheUpdate
            } else {
                failure
            })
        })
    }

    fn minutes_of_the_keys(&self) -> Result<(u64, u64), places::Failure> {
        let settings_file = &self.asker.places.settings_file;
        Ok((
            minutes_in(places::window(settings_file)?),
            minutes_in(places::time_of_an_approval(settings_file)?),
        ))
    }

    fn what_is_asked(
        &self,
        order: &Order,
        names: Vec<String>,
    ) -> Result<KeysThatAreAsked, Failure> {
        let record_file = &self.asker.places.record_file;
        record::check_that_it_can_be_written(record_file).map_err(|failure| {
            Failure::Client(client::Failure::Refused(why_it_is_not_recorded(&failure)))
        })?;
        let (key_minutes, asked_minutes) = self
            .minutes_of_the_keys()
            .map_err(|failure| self.refused(why_of_the_minutes(&failure), order))?;
        if let Some(name) = name_given_twice(&order.names) {
            return Err(self.refused(Why::NamedTwice { name }, order));
        }
        let asked = KeysThatAreAsked {
            program: program_of(order),
            key_minutes,
            asked_minutes,
            takes_opens_for: true,
            keys: names
                .into_iter()
                .map(|name| NamedKey {
                    name,
                    environment: order.names.environment.clone(),
                })
                .collect(),
        };
        let fits = asked.fit((self.asker.clock)());
        if fits.map_err(|cause| Failure::Fault(Fault::Question(cause)))? {
            Ok(asked)
        } else {
            Err(Failure::Ended(Ending::TooManyKeys))
        }
    }

    fn asked_of_a_device(
        &self,
        (Needed { connection, names }, order): (Needed, &Order),
        (surroundings, progress): (&dyn Surroundings, &mut ProgressOfARun),
    ) -> Result<Outcome, Failure> {
        let asked = self.what_is_asked(order, names)?;
        let tell_that_it_waits = || {
            surroundings.tell(&News::WaitsForAnApproval {
                keys: labels_of(&asked.keys),
            });
        };
        let reply = self.asker.reply_of_a_device(
            (&connection, &asked),
            ((surroundings, &tell_that_it_waits), &mut progress.asking),
        )?;
        let opened = match reply {
            Reply::Opened(opened) => opened,
            Reply::ServerNotReached => return Ok(Outcome::AtTheMac(News::ServerNotReached)),
            Reply::DeviceEnded => return Ok(Outcome::AtTheMac(News::ConnectionEnded)),
        };
        let keys = match opened.and_then(|opened| answer_to_the_question(&opened, &asked.keys)) {
            Some(AnswerOfADevice::Keys(keys)) => keys,
            Some(AnswerOfADevice::NotGiven(not_given)) => {
                return Err(Failure::Ended(Ending::CannotGive(not_given)))
            }
            None => {
                return Err(Failure::Ended(Ending::OfTheApproval(
                    asking_a_device::Ending::AnswerNotOpened,
                )))
            }
        };
        let (handed, kept_for_the_run) = handed_and_kept_for_the_run(keys, &asked);
        progress.keys_of_the_run.extend(kept_for_the_run);
        if !handed.is_empty() {
            client::hand_over(
                &self.asker.places.socket,
                (handed, !progress.keys_of_the_run.is_empty()),
                (surroundings, &|| progress.asking.goes_on()),
            )
            .map_err(|failure| progress.failure_of(failure))?;
        }
        Ok(Outcome::KeysOfTheAnswerHeld)
    }
}
