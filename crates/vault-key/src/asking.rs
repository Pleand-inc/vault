use crate::added_keys::OpenedAddedKey;
use crate::allowed_keys;
use crate::answer_of_a_device::{
    answer_to_the_question, labels_of, AnswerOfADevice, NotGiven, Reason,
};
use crate::asking_a_device::{self, Asker, Fault, Progress, Reply};
use crate::client::{self, GrantedRun, Look, Order, Surroundings};
use crate::connection::ConnectedAccount;
use crate::givers::{givers_in_order, AskedInVain, Giver, NeededKey};
use crate::keys::Level;
use crate::keys_of_a_device::{Each, GivenKey, HandedKey, KeyForTheRun, OpensFor};
use crate::news::{start_of_a_line_about, News};
use crate::opening::why_of_the_minutes;
use crate::places::{self, minutes_in};
use crate::protocol::{Act, Names, Why};
use crate::question::{KeysThatAreAsked, NamedKey};
use crate::record::{self, file_name_of, FirstLine, Refusal, RunToRecord};
use crate::serving::new_id;
use crate::signals::Heard;
use std::collections::HashMap;
use std::fmt;
use std::fs::File;
use std::io;
use std::iter;
use std::mem;

const START_OF_EACH_MESSAGE: &str = "키를 열지 못했습니다.";

#[derive(Debug)]
pub enum Ending {
    OfTheApproval(asking_a_device::Ending),
    CannotGive(Vec<NotGiven>),
    TooManyKeys,
}

#[derive(Debug)]
pub struct EndOfTheAsking {
    pub account: Option<String>,
    pub ending: Ending,
}

#[derive(Debug)]
pub enum Failure {
    Ended(EndOfTheAsking),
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

fn has_several_of_a_name(not_given: &[NotGiven]) -> bool {
    not_given
        .iter()
        .any(|not_given| not_given.reason == Reason::TwoKeys)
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
            "이 컴퓨터의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝난 뒤 다시 실행하세요."
        }
        asking_a_device::Ending::ConnectionEnded => {
            "이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요."
        }
        asking_a_device::Ending::Withdrawn => "신호를 받아 승인을 더 기다리지 않습니다.",
        asking_a_device::Ending::ScreenLocked => {
            "이 컴퓨터의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요."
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

impl fmt::Display for EndOfTheAsking {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let start = start_of_a_line_about(self.account.as_deref());
        write!(formatter, "{start}{}", self.ending)
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Ended(end) => write!(formatter, "{end}"),
            Self::Client(cause) => write!(formatter, "{cause}"),
            Self::Fault(cause) => write!(formatter, "{START_OF_EACH_MESSAGE} {cause}."),
        }
    }
}

impl From<Ending> for Failure {
    fn from(ending: Ending) -> Self {
        Self::Ended(EndOfTheAsking {
            account: None,
            ending,
        })
    }
}

impl From<asking_a_device::Failure> for Failure {
    fn from(failure: asking_a_device::Failure) -> Self {
        match failure {
            asking_a_device::Failure::Ended(ending) => Ending::OfTheApproval(ending).into(),
            asking_a_device::Failure::Fault(fault) => Self::Fault(fault),
        }
    }
}

const fn is_about_the_asked_account(ending: asking_a_device::Ending) -> bool {
    match ending {
        asking_a_device::Ending::Refused
        | asking_a_device::Ending::NotAnswered
        | asking_a_device::Ending::AnswerNotOpened
        | asking_a_device::Ending::AskedTooOften
        | asking_a_device::Ending::ConnectionEnded => true,
        asking_a_device::Ending::AnotherRequestAsks
        | asking_a_device::Ending::Withdrawn
        | asking_a_device::Ending::ScreenLocked => false,
    }
}

impl Failure {
    fn while_the_account_was_asked(
        failure: asking_a_device::Failure,
        account: Option<&String>,
    ) -> Self {
        match failure {
            asking_a_device::Failure::Ended(ending) => Self::Ended(EndOfTheAsking {
                account: account
                    .filter(|_address| is_about_the_asked_account(ending))
                    .cloned(),
                ending: Ending::OfTheApproval(ending),
            }),
            asking_a_device::Failure::Fault(fault) => Self::Fault(fault),
        }
    }

    #[must_use]
    pub fn is_of_a_locked_screen(&self) -> bool {
        match self {
            Self::Ended(EndOfTheAsking {
                ending: Ending::OfTheApproval(asking_a_device::Ending::ScreenLocked),
                ..
            }) => true,
            Self::Ended(_) | Self::Client(_) | Self::Fault(_) => false,
        }
    }

    #[must_use]
    pub fn name_without_a_key_at_the_mac(&self) -> Option<&str> {
        match self {
            Self::Client(client::Failure::Refused(
                Why::NoKey { name } | Why::NoKeyForTheEnvironment { name, .. },
            )) => Some(name),
            Self::Client(_) | Self::Ended(_) | Self::Fault(_) => None,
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
    NobodyIsLeft,
    DueAtTheMac(Vec<NeededKey>),
    DueAtAnAccount(DueQuestion),
}

struct DueQuestion {
    account: ConnectedAccount,
    names: Vec<String>,
    needed: Vec<NeededKey>,
}

enum Outcome {
    Granted(GrantedRun),
    LooksAgain,
    AsksAtTheMac,
}

#[derive(Default)]
struct ProgressOfARun {
    asking: Progress,
    turn_until_it_asks_at_the_mac: Option<File>,
    ended_an_older_process: bool,
    keys_of_the_run: Vec<KeyForTheRun>,
    in_vain: AskedInVain,
    not_given: Vec<NotGiven>,
}

impl ProgressOfARun {
    fn failure_of(&self, failure: client::Failure) -> Failure {
        match self.asking.check_that_it_goes_on() {
            Ok(()) => Failure::Client(failure),
            Err(withdrawn) => withdrawn.into(),
        }
    }

    fn note_what_was_not_given(&mut self, giver: &Giver, not_given: Vec<NotGiven>) {
        for NotGiven { key, .. } in &not_given {
            self.in_vain.note(giver, &key.name);
        }
        self.not_given = not_given;
    }
}

enum Start {
    Granted(GrantedRun),
    OfItsOwnKeys(Order),
    NamesAValue { key: String },
}

pub enum WayOfARun {
    Ended(u8),
    ServesItself(Order),
    NamesAValue { key: String },
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum WithoutAnAccount {
    AsksAtTheMac,
    AsksNobody,
}

#[derive(Default)]
pub struct AllowedKeys {
    pub keys: Vec<OpenedAddedKey>,
    pub server_was_away: bool,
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
    account: Option<&String>,
) -> (Vec<HandedKey>, Vec<KeyForTheRun>) {
    let mut handed = Vec::new();
    let mut kept_for_the_run = Vec::new();
    for GivenKey { key, opens_for } in given {
        let account = account.cloned();
        match opens_for {
            OpensFor::Each(Each::Use) => kept_for_the_run.push(KeyForTheRun { key, account }),
            OpensFor::Minutes(minutes) => handed.push(HandedKey {
                key,
                minutes,
                account,
            }),
            OpensFor::TheMinutesOfTheQuestion => handed.push(HandedKey {
                minutes: minutes_of_the_question(asked, key.level).into(),
                key,
                account,
            }),
        }
    }
    (handed, kept_for_the_run)
}

fn with_the_allowed_keys(order: Order, allowed: Vec<OpenedAddedKey>) -> Order {
    let environment = order.names.environment.as_deref();
    let brought: Vec<OpenedAddedKey> = order.added_keys.into_iter().chain(allowed).collect();
    let added_keys = order
        .names
        .each()
        .filter_map(|name| brought.iter().find(|key| key.is_named(name, environment)))
        .cloned()
        .collect();
    Order {
        added_keys,
        ..order
    }
}

fn has_each_of_its_keys(order: &Order) -> bool {
    order.added_keys.len() == order.names.each().count()
}

fn program_of(order: &Order) -> String {
    let typed = order.command.first().cloned().unwrap_or_default();
    file_name_of(&typed).unwrap_or(typed)
}

impl AskerOfARun {
    pub fn run(
        &self,
        order: &Order,
        surroundings: &dyn Surroundings,
    ) -> Result<WayOfARun, Failure> {
        if order.command.is_empty() {
            return Err(Failure::Client(client::Failure::NoCommand));
        }
        let started = self.started((order, surroundings));
        if let Err(Failure::Ended(end)) = &started {
            if let Err(why) = self.write_a_refusal((&end.ending).into(), order) {
                surroundings.tell(&News::RunNotRecorded {
                    message: why.to_string(),
                });
            }
        }
        match started? {
            Start::Granted(run) => client::status_of_the_command(order, run, surroundings)
                .map(WayOfARun::Ended)
                .map_err(Failure::Client),
            Start::OfItsOwnKeys(order) => Ok(WayOfARun::ServesItself(order)),
            Start::NamesAValue { key } => Ok(WayOfARun::NamesAValue { key }),
        }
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

    pub fn allowed_in_each_account(
        &self,
        (mut asked, without_an_account): (Vec<NamedKey>, WithoutAnAccount),
        surroundings: &dyn Surroundings,
    ) -> Result<AllowedKeys, Failure> {
        let mut allowed = AllowedKeys::default();
        for account in self.asker.accounts()? {
            if asked.is_empty() {
                break;
            }
            let address = account.connection.account.as_ref();
            let look = self
                .asker
                .allowed_keys_of(&account, &asked)
                .map_err(|failure| Failure::while_the_account_was_asked(failure, address))?;
            match look {
                allowed_keys::Look::Found(found) => {
                    if !found.of_kept_copies.is_empty() {
                        surroundings.tell(&News::KeptKeysUsed {
                            account: address.cloned(),
                            keys: labels_of(&found.of_kept_copies),
                        });
                    }
                    asked.retain(|key| {
                        !found
                            .keys
                            .iter()
                            .any(|found| found.is_named(&key.name, key.environment.as_deref()))
                    });
                    allowed.server_was_away |= found.server_was_away;
                    allowed.keys.extend(found.keys);
                }
                allowed_keys::Look::DeviceEnded => {
                    surroundings.tell(&News::ConnectionEnded {
                        account: address.cloned(),
                        asks_at_the_mac: without_an_account == WithoutAnAccount::AsksAtTheMac
                            && self.asker.accounts()?.is_empty(),
                    });
                }
            }
        }
        Ok(allowed)
    }

    fn is_refused(&self, order: &Order) -> bool {
        name_given_twice(&order.names).is_some()
            || self.minutes_of_the_keys().is_err()
            || record::check_that_it_can_be_written(&self.asker.places.record_file).is_err()
    }

    fn started(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
    ) -> Result<Start, Failure> {
        let mut progress = ProgressOfARun::default();
        let needed = match self.found((order, surroundings), &mut progress)? {
            Found::Granted(run) => return Ok(Start::Granted(run)),
            Found::DueAtAnAccount(DueQuestion { needed, .. }) | Found::DueAtTheMac(needed)
                if !self.is_refused(order) =>
            {
                needed
            }
            Found::DueAtAnAccount(_)
            | Found::DueAtTheMac(_)
            | Found::NotConnected
            | Found::NobodyIsLeft => Vec::new(),
        };
        let asked = needed
            .into_iter()
            .map(|needed| NamedKey {
                name: needed.name,
                environment: order.names.environment.clone(),
            })
            .collect();
        let allowed =
            self.allowed_in_each_account((asked, WithoutAnAccount::AsksAtTheMac), surroundings)?;
        if let Some(value) = allowed.keys.iter().find(|key| key.is_a_value()) {
            return Ok(Start::NamesAValue { key: value.label() });
        }
        let order = with_the_allowed_keys(order.clone(), allowed.keys);
        if has_each_of_its_keys(&order) {
            return Ok(Start::OfItsOwnKeys(order));
        }
        self.granted((&order, surroundings), progress)
            .map(Start::Granted)
    }

    fn granted(
        &self,
        around: (&Order, &dyn Surroundings),
        mut progress: ProgressOfARun,
    ) -> Result<GrantedRun, Failure> {
        let granted = self.granted_after_each_question(around, &mut progress);
        if let (
            Err(Failure::Ended(EndOfTheAsking {
                ending: Ending::OfTheApproval(asking_a_device::Ending::Withdrawn),
                ..
            })),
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
                Found::NobodyIsLeft => {
                    return Err(Ending::CannotGive(mem::take(&mut progress.not_given)).into())
                }
                Found::DueAtTheMac(needed) => {
                    let around = (order, surroundings);
                    match self.at_the_mac_before_an_account(&needed, (around, progress))? {
                        Some(run) => return Ok(run),
                        None => continue,
                    }
                }
                Found::DueAtAnAccount(due) => drop(self.what_is_asked(order, due.names)?),
            }
            match self.asked_in_its_turn((order, surroundings), progress)? {
                Outcome::Granted(run) => return Ok(run),
                Outcome::LooksAgain => {}
                Outcome::AsksAtTheMac => return self.at_the_mac((order, surroundings), progress),
            }
        }
    }

    fn asked_in_its_turn(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut ProgressOfARun,
    ) -> Result<Outcome, Failure> {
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
            Found::Granted(run) => Outcome::Granted(run),
            Found::DueAtAnAccount(due) => {
                self.asked_of_a_device((due, order), (surroundings, progress))?
            }
            Found::NotConnected | Found::NobodyIsLeft | Found::DueAtTheMac(_) => {
                Outcome::LooksAgain
            }
        };
        match outcome {
            Outcome::AsksAtTheMac => progress.turn_until_it_asks_at_the_mac = Some(turn),
            Outcome::Granted(_) | Outcome::LooksAgain => drop(turn),
        }
        Ok(outcome)
    }

    fn found(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut ProgressOfARun,
    ) -> Result<Found, Failure> {
        let accounts = self.asker.accounts()?;
        if accounts.is_empty() {
            return Ok(Found::NotConnected);
        }
        let names = loop {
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
                Look::NeedsAPerson { names } => break names,
                Look::OlderProcessEnded => progress.ended_an_older_process = true,
            }
        };
        let needed = self.needed_keys(names, (&accounts, order))?;
        let Some(due) = progress.in_vain.next(&needed) else {
            return Ok(Found::NobodyIsLeft);
        };
        let asked = accounts
            .into_iter()
            .find(|account| Giver::from(account) == due.giver);
        Ok(match asked {
            Some(account) => Found::DueAtAnAccount(DueQuestion {
                account,
                names: due.names,
                needed,
            }),
            None => Found::DueAtTheMac(needed),
        })
    }

    fn needed_keys(
        &self,
        names: Vec<String>,
        (accounts, order): (&[ConnectedAccount], &Order),
    ) -> Result<Vec<NeededKey>, Failure> {
        let gave_the_last_time = if accounts.iter().any(|account| account.further.is_some()) {
            let environment = order.names.environment.as_deref();
            record::accounts_that_gave_the_keys(&self.asker.places.record_file, environment)
                .map_err(|failure| {
                    Failure::Client(client::Failure::Refused(why_it_is_not_recorded(&failure)))
                })?
        } else {
            HashMap::new()
        };
        Ok(names
            .into_iter()
            .map(|name| NeededKey {
                givers: givers_in_order(accounts, gave_the_last_time.get(&name)),
                name,
            })
            .collect())
    }

    fn at_the_mac(
        &self,
        around: (&Order, &dyn Surroundings),
        progress: &mut ProgressOfARun,
    ) -> Result<GrantedRun, Failure> {
        progress.asking.check_that_it_goes_on()?;
        progress.asking.signals = None;
        self.opened_at_the_mac(around, progress)
    }

    fn at_the_mac_before_an_account(
        &self,
        needed: &[NeededKey],
        (around, progress): ((&Order, &dyn Surroundings), &mut ProgressOfARun),
    ) -> Result<Option<GrantedRun>, Failure> {
        let an_account_is_left = needed
            .iter()
            .any(|key| progress.in_vain.leave_an_account_for(key));
        if !an_account_is_left {
            return self.at_the_mac(around, progress).map(Some);
        }
        progress.asking.check_that_it_goes_on()?;
        let failure = match self.opened_at_the_mac(around, progress) {
            Ok(run) => return Ok(Some(run)),
            Err(failure) => failure,
        };
        let asked_for_next = needed.iter().find(|key| {
            failure.name_without_a_key_at_the_mac() == Some(key.name.as_str())
                && progress.in_vain.leave_an_account_for(key)
        });
        let Some(key) = asked_for_next else {
            return Err(failure);
        };
        progress.in_vain.note(&Giver::TheMac, &key.name);
        Ok(None)
    }

    fn opened_at_the_mac(
        &self,
        (order, surroundings): (&Order, &dyn Surroundings),
        progress: &mut ProgressOfARun,
    ) -> Result<GrantedRun, Failure> {
        let turn = progress.turn_until_it_asks_at_the_mac.take();
        client::run_at_the_mac(
            &self.asker.places.socket,
            (order, &progress.keys_of_the_run, turn),
            (surroundings, &|| progress.asking.goes_on()),
        )
        .map_err(|failure| {
            let asks_for_a_code = progress.ended_an_older_process
                && matches!(failure, client::Failure::Refused(Why::NotEnrolled));
            progress.failure_of(if asks_for_a_code {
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
            Err(Ending::TooManyKeys.into())
        }
    }

    fn asked_of_a_device(
        &self,
        (DueQuestion { account, names, .. }, order): (DueQuestion, &Order),
        (surroundings, progress): (&dyn Surroundings, &mut ProgressOfARun),
    ) -> Result<Outcome, Failure> {
        let asked = self.what_is_asked(order, names)?;
        let address = account.connection.account.as_ref();
        let tell_that_it_waits = || {
            surroundings.tell(&News::WaitsForAnApproval {
                account: address.cloned(),
                keys: labels_of(&asked.keys),
            });
        };
        let reply = self
            .asker
            .reply_of_a_device(
                (&account, &asked),
                ((surroundings, &tell_that_it_waits), &mut progress.asking),
            )
            .map_err(|failure| Failure::while_the_account_was_asked(failure, address))?;
        let opened = match reply {
            Reply::Opened(opened) => opened,
            Reply::ServerNotReached => {
                surroundings.tell(&News::ServerNotReached {
                    account: address.cloned(),
                });
                return Ok(Outcome::AsksAtTheMac);
            }
            Reply::DeviceEnded => {
                surroundings.tell(&News::ConnectionEnded {
                    account: address.cloned(),
                    asks_at_the_mac: self.asker.accounts()?.is_empty(),
                });
                return Ok(Outcome::LooksAgain);
            }
        };
        match opened.and_then(|opened| answer_to_the_question(&opened, &asked.keys)) {
            Some(AnswerOfADevice::Keys(keys)) => {
                let keys = handed_and_kept_for_the_run(keys, &asked, address);
                self.hold_the_given(keys, (surroundings, progress))?;
                Ok(Outcome::LooksAgain)
            }
            Some(AnswerOfADevice::NotGiven(not_given)) if has_several_of_a_name(&not_given) => {
                Err(Failure::Ended(EndOfTheAsking {
                    account: address.cloned(),
                    ending: Ending::CannotGive(not_given),
                }))
            }
            Some(AnswerOfADevice::NotGiven(not_given)) => {
                progress.note_what_was_not_given(&Giver::from(&account), not_given);
                Ok(Outcome::LooksAgain)
            }
            None => Err(Failure::while_the_account_was_asked(
                asking_a_device::Failure::Ended(asking_a_device::Ending::AnswerNotOpened),
                address,
            )),
        }
    }

    fn hold_the_given(
        &self,
        (handed, kept_for_the_run): (Vec<HandedKey>, Vec<KeyForTheRun>),
        (surroundings, progress): (&dyn Surroundings, &mut ProgressOfARun),
    ) -> Result<(), Failure> {
        progress.keys_of_the_run.extend(kept_for_the_run);
        if handed.is_empty() {
            return Ok(());
        }
        client::hand_over(
            &self.asker.places.socket,
            (handed, !progress.keys_of_the_run.is_empty()),
            (surroundings, &|| progress.asking.goes_on()),
        )
        .map_err(|failure| progress.failure_of(failure))
    }
}
