use crate::added_keys::{self, text_of_a_day, AddedKey, AddedKeys, OpenedAddedKey};
use crate::added_keys::{SchemeOfAnAddedKey, NAME_OF_THE_SCHEME_OF_A_VALUE};
use crate::asking::{self, AllowedKeys, AskerOfARun, WayOfARun, WithoutAnAccount};
use crate::client::{self, GrantedRun, Order, Stand, Surroundings};
use crate::enclave;
use crate::keys::{label_of, Key, Level};
use crate::news::News;
use crate::offers::Moment;
use crate::opening::is_of_the_address_and_the_scheme_of;
use crate::parts::Parts;
use crate::protocol::{Act, Names, Why};
use crate::question::NamedKey;
use crate::record::{self, By, EndLine, FirstLine, KeyOfALine, Refusal, RunToRecord};
use crate::relay;
use crate::serving::{
    new_id, serve_a_run, trouble, Granted, KeysOfARun, Program, RunOfAProgram, StandingAt,
};
use std::fmt;
use std::io::BufReader;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::process::Command;
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

const STATUS_OF_A_COMMAND_THAT_DID_NOT_START: u8 = 1;
const PAUSE_BETWEEN_LOOKS_AT_A_STANDING_ADDRESS: Duration = Duration::from_millis(200);
const WORDS_OF_NO_ENVIRONMENT: &str = "(환경 없음)";
const FORM_OF_A_RUN_OF_A_VALUE: &str =
    "vault key run <이름> [--environment <환경>] <변수> -- <명령>";
const FORM_OF_A_RUN_OF_A_SERVICE: &str =
    "vault key run <이름> [--environment <환경>] <주소 변수> <토큰 변수> -- <명령>";

pub struct OrderOfAValue {
    pub names: Names,
    pub variable: String,
    pub command: Vec<String>,
}

#[derive(Debug)]
pub enum Refused {
    Ended {
        key: String,
        day: String,
    },
    NotOpen {
        key: String,
        file: PathBuf,
        cause: enclave::Failure,
    },
    ScreenLocked {
        key: String,
    },
    FormOfAValue {
        key: String,
    },
    FormOfAService {
        key: String,
        scheme: &'static str,
    },
    NoAddedKey {
        key: String,
        name: String,
        environments: Vec<Option<String>>,
    },
    ServerNotReached {
        key: String,
    },
}

impl Refused {
    #[must_use]
    pub fn is_of_the_form_of_the_run(&self) -> bool {
        match self {
            Self::FormOfAValue { .. } | Self::FormOfAService { .. } | Self::NoAddedKey { .. } => {
                true
            }
            Self::Ended { .. }
            | Self::NotOpen { .. }
            | Self::ScreenLocked { .. }
            | Self::ServerNotReached { .. } => false,
        }
    }

    fn word(&self) -> Refusal {
        match self {
            Self::Ended { .. } => Refusal::AddedKeyEnded,
            Self::NotOpen { .. } => Refusal::AddedKeyNotOpen,
            Self::ScreenLocked { .. } => Refusal::ScreenLocked,
            Self::FormOfAValue { .. } | Self::FormOfAService { .. } => Refusal::FormNotOfTheScheme,
            Self::NoAddedKey { .. } => Refusal::NoAddedKey,
            Self::ServerNotReached { .. } => Refusal::ServerNotReached,
        }
    }
}

impl fmt::Display for Refused {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Ended { key, day } => write!(
                formatter,
                "넣은 키 {key} 는 {day} 에 끝났습니다. vault key add 로 다시 넣으세요."
            ),
            Self::NotOpen { key, file, cause } => write!(
                formatter,
                "넣은 키 {key} 가 이 Mac 에서 열리지 않습니다: {cause}. 넣은 키 파일 {} 이 바뀌었거나 다른 Mac 에서 왔습니다. vault key add 로 다시 넣으세요.",
                file.display()
            ),
            Self::ScreenLocked { key } => write!(
                formatter,
                "이 Mac 의 화면이 잠겨 있어 키 {key} 를 열지 못했습니다. 화면 잠금을 풀고 다시 실행하세요."
            ),
            Self::FormOfAValue { key } => write!(
                formatter,
                "{key} 는 방식이 {NAME_OF_THE_SCHEME_OF_A_VALUE} 인 키입니다. {FORM_OF_A_RUN_OF_A_VALUE} 으로 쓰세요. --then 과 stand 에는 쓰지 못합니다."
            ),
            Self::FormOfAService { key, scheme } => write!(
                formatter,
                "{key} 는 방식이 {scheme} 인 키입니다. {FORM_OF_A_RUN_OF_A_SERVICE} 으로 쓰세요."
            ),
            Self::NoAddedKey {
                key,
                name,
                environments,
            } => {
                write!(
                    formatter,
                    "{key} 는 이 Mac 에 넣은 키도 이 Mac 에 허용한 키도 아닙니다. 변수 하나를 적는 실행은 방식이 {NAME_OF_THE_SCHEME_OF_A_VALUE} 인 키만 씁니다. 다른 키는 {FORM_OF_A_RUN_OF_A_SERVICE} 으로 쓰세요. vault key list 로 넣은 키를 확인하세요."
                )?;
                if environments.is_empty() {
                    return Ok(());
                }
                write!(
                    formatter,
                    "\n{}",
                    words_of_the_added_keys_of(name, environments)
                )
            }
            Self::ServerNotReached { key } => write!(
                formatter,
                "서버에 연결하지 못해 {key} 가 이 Mac 에 허용한 키인지 확인하지 못했습니다. 네트워크를 확인하고 다시 실행하세요."
            ),
        }
    }
}

#[derive(Debug)]
pub enum Failure {
    Asking(asking::Failure),
    Refused(Refused),
    NoKeyBesideAddedKeys {
        cause: Box<asking::Failure>,
        name: String,
        environments: Vec<Option<String>>,
    },
}

fn words_of_the_added_keys_of(name: &str, environments: &[Option<String>]) -> String {
    let each = environments
        .iter()
        .map(|environment| match environment {
            Some(environment) => environment.clone(),
            None => String::from(WORDS_OF_NO_ENVIRONMENT),
        })
        .collect::<Vec<_>>()
        .join(", ");
    format!(
        "이 Mac 에 넣은 키 {name} 의 환경: {each}. 그 키를 쓰려면 --environment 로 환경을 맞춰 적으세요."
    )
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Asking(cause) => write!(formatter, "{cause}"),
            Self::Refused(refused) => write!(formatter, "{refused}"),
            Self::NoKeyBesideAddedKeys {
                cause,
                name,
                environments,
            } => write!(
                formatter,
                "{cause}\n{}",
                words_of_the_added_keys_of(name, environments)
            ),
        }
    }
}

impl From<client::Failure> for Failure {
    fn from(failure: client::Failure) -> Self {
        Self::Asking(asking::Failure::Client(failure))
    }
}

impl From<Why> for Failure {
    fn from(why: Why) -> Self {
        Self::from(client::Failure::Refused(why))
    }
}

pub struct Runner {
    pub asker: AskerOfARun,
    pub parts: Parts,
}

fn why_it_is_not_recorded(failure: &record::Failure) -> Why {
    Why::NotRecorded {
        message: failure.to_string(),
    }
}

fn refusal_of_a_value_among(found: &[Option<AddedKey>]) -> Option<Refused> {
    found
        .iter()
        .flatten()
        .find(|key| match key.fields.scheme {
            SchemeOfAnAddedKey::Variable => true,
            SchemeOfAnAddedKey::OfAService(_) => false,
        })
        .map(|key| Refused::FormOfAValue {
            key: label_of_the_key(key),
        })
}

fn found_among(keys: &AddedKeys, names: &Names) -> Vec<Option<AddedKey>> {
    names
        .each()
        .map(|name| keys.named(name, names.environment.as_deref()))
        .collect()
}

fn check_the_form_of_a_value(
    scheme: SchemeOfAnAddedKey,
    (names, label): (&Names, String),
) -> Result<(), Refused> {
    match scheme {
        SchemeOfAnAddedKey::OfAService(scheme) => Err(Refused::FormOfAService {
            key: label,
            scheme: scheme.name(),
        }),
        SchemeOfAnAddedKey::Variable if !names.then.is_empty() => {
            Err(Refused::FormOfAValue { key: label })
        }
        SchemeOfAnAddedKey::Variable => Ok(()),
    }
}

fn scheme_of_the(opened: &OpenedAddedKey) -> SchemeOfAnAddedKey {
    opened
        .as_a_key()
        .map_or(SchemeOfAnAddedKey::Variable, |key| {
            SchemeOfAnAddedKey::OfAService(key.scheme)
        })
}

fn label_of_the_key(key: &AddedKey) -> String {
    label_of(&key.fields.name, key.fields.environment.as_deref())
}

fn beside_the_added_keys(cause: asking::Failure, keys: &AddedKeys) -> Failure {
    let Some(name) = cause.name_without_a_key_at_the_mac().map(str::to_owned) else {
        return Failure::Asking(cause);
    };
    let environments = keys.environments_of(&name);
    if environments.is_empty() {
        return Failure::Asking(cause);
    }
    Failure::NoKeyBesideAddedKeys {
        cause: Box::new(cause),
        name,
        environments,
    }
}

fn keys_in_their_order(opened: &[OpenedAddedKey], names: &Names) -> Result<Vec<Key>, Why> {
    let mut keys: Vec<Key> = Vec::new();
    for (place, (name, opened)) in names.each().zip(opened).enumerate() {
        if names.each().take(place).any(|before| before == name) {
            return Err(Why::NamedTwice { name: name.clone() });
        }
        let key = opened
            .as_a_key()
            .ok_or_else(|| trouble(String::from("넣은 키가 키의 형식이 아닙니다")))?;
        let is_of_the_first = keys
            .first()
            .is_none_or(|first| is_of_the_address_and_the_scheme_of(&key, first));
        if !is_of_the_first {
            return Err(Why::KeysDiffer { name: name.clone() });
        }
        keys.push(key);
    }
    Ok(keys)
}

fn line_of_a_key_that_is_brought(name: &str, (by, account): (By, Option<String>)) -> KeyOfALine {
    KeyOfALine {
        name: name.to_owned(),
        level: Some(Level::Open),
        by: Some(by),
        account,
    }
}

fn failure_of_the_relay(ended: thread::Result<Result<(), relay::Failure>>) -> relay::Failure {
    match ended.unwrap_or(Err(relay::Failure::ThreadStopped)) {
        Ok(()) => relay::Failure::ThreadStopped,
        Err(failure) => failure,
    }
}

impl Runner {
    fn keys_of_this_mac(&self) -> AddedKeys {
        added_keys::of_the_form_in(&self.parts.places.added_keys_file)
    }

    fn write_a_refusal(&self, refusal: Refusal, run: &RunToRecord) -> Result<(), Why> {
        let line = FirstLine {
            refused: Some(refusal),
            ..run
                .line(new_id()?, (self.parts.clock)())
                .map_err(|failure| why_it_is_not_recorded(&failure))?
        };
        record::write_a_first_line(&self.parts.places.record_file, &line)
            .map_err(|failure| why_it_is_not_recorded(&failure))
    }

    fn refused_for_its_key(&self, refused: Refused, run: &RunToRecord) -> Failure {
        match self.write_a_refusal(refused.word(), run) {
            Ok(()) => Failure::Refused(refused),
            Err(why_it_is_not_recorded) => Failure::from(why_it_is_not_recorded),
        }
    }

    fn refused_as_a_run_of_open_keys(&self, why: Why, run: &RunToRecord) -> Failure {
        match self.write_a_refusal(Refusal::from(&why), run) {
            Ok(()) => Failure::from(why),
            Err(why_it_is_not_recorded) => Failure::from(why_it_is_not_recorded),
        }
    }

    fn opened(&self, key: &AddedKey, keys: &AddedKeys) -> Result<OpenedAddedKey, Refused> {
        let label = label_of_the_key(key);
        if let Some(until) = key
            .fields
            .until
            .filter(|_| key.fields.has_ended_at((self.parts.clock)()))
        {
            return Err(Refused::Ended {
                key: label,
                day: text_of_a_day(until),
            });
        }
        let not_open = |cause| {
            if matches!(cause, enclave::Failure::ScreenLocked(_)) {
                return Refused::ScreenLocked { key: label.clone() };
            }
            Refused::NotOpen {
                key: label.clone(),
                file: self.parts.places.added_keys_file.clone(),
                cause,
            }
        };
        let of_the_mac = keys
            .key_of_the_mac()
            .ok_or_else(|| not_open(enclave::Failure::CiphertextNotOpened))?;
        key.value_opened_by(&self.asker.asker.helper, of_the_mac)
            .map(|value| key.opened_with(value))
            .map_err(not_open)
    }

    #[must_use]
    pub fn refused_for_the_form_of_a_standing_address(&self, names: &Names) -> Option<Failure> {
        let found = found_among(&self.keys_of_this_mac(), names);
        let refused = refusal_of_a_value_among(&found)?;
        let run = RunToRecord {
            act: Act::Stand,
            names: names.clone(),
            program: None,
        };
        Some(self.refused_for_its_key(refused, &run))
    }

    fn each_opened_for_an_address(
        &self,
        found: &[Option<AddedKey>],
        keys: &AddedKeys,
    ) -> Result<Vec<Option<OpenedAddedKey>>, Refused> {
        if let Some(refused) = refusal_of_a_value_among(found) {
            return Err(refused);
        }
        found
            .iter()
            .map(|found| found.as_ref().map(|key| self.opened(key, keys)).transpose())
            .collect()
    }

    fn granted(
        &self,
        run: &RunToRecord,
        (opened, standing): (&[OpenedAddedKey], Option<&StandingAt>),
    ) -> Result<Granted, Why> {
        let record_file = &self.parts.places.record_file;
        record::check_that_it_can_be_written(record_file)
            .map_err(|failure| why_it_is_not_recorded(&failure))?;
        let keys = keys_in_their_order(opened, &run.names)?;
        let lines = opened
            .iter()
            .map(|key| line_of_a_key_that_is_brought(&key.name, key.by_what_it_is_used()))
            .collect();
        let mut each = keys.into_iter();
        let keys_of_the_run = KeysOfARun {
            first: each.next().ok_or(Why::KeysNotOpen)?,
            then: each.collect(),
            until: opened.iter().filter_map(OpenedAddedKey::end).min(),
            approved_until: None,
            holds_a_key_for_itself: false,
        };
        let granted = Granted::of(keys_of_the_run, standing)?;
        let line = FirstLine {
            keys: lines,
            ..run
                .line(granted.id.clone(), (self.parts.clock)())
                .map_err(|failure| why_it_is_not_recorded(&failure))?
        };
        record::write_a_first_line(record_file, &line)
            .map_err(|failure| why_it_is_not_recorded(&failure))?;
        Ok(granted)
    }

    fn run_in_this_process(
        &self,
        order: &Order,
        surroundings: &dyn Surroundings,
    ) -> Result<u8, Failure> {
        let run = RunToRecord {
            act: Act::Run,
            names: order.names.clone(),
            program: order.command.first().cloned(),
        };
        let granted = self
            .granted(&run, (&order.added_keys, None))
            .map_err(|why| self.refused_as_a_run_of_open_keys(why, &run))?;
        let not_joined =
            |cause| trouble(format!("실행을 이 프로세스에서 잇지 못했습니다: {cause}"));
        let parts = &self.parts;
        let (of_the_command, of_the_run) = UnixStream::pair().map_err(not_joined)?;
        of_the_run.set_nonblocking(true).map_err(not_joined)?;
        let answer = granted.answer();
        let (keeps_it_going, stop) = mpsc::channel();
        let served = RunOfAProgram {
            granted,
            program: Program {
                lines: BufReader::new(of_the_run),
                heard: Vec::new(),
            },
            stop,
        };
        thread::scope(|threads| {
            let serving = thread::Builder::new()
                .spawn_scoped(threads, || serve_a_run(served, parts))
                .map_err(not_joined)?;
            let status = GrantedRun::served_in_this_process(of_the_command, answer)
                .and_then(|run| client::status_of_the_command(order, run, surroundings));
            drop(keeps_it_going);
            drop(serving.join());
            status.map_err(Failure::from)
        })
    }

    fn run_that_may_ask(
        &self,
        (order, keys): (&Order, &AddedKeys),
        surroundings: &dyn Surroundings,
    ) -> Result<u8, Failure> {
        let way = self
            .asker
            .run(order, surroundings)
            .map_err(|cause| beside_the_added_keys(cause, keys))?;
        match way {
            WayOfARun::Ended(status) => Ok(status),
            WayOfARun::ServesItself(order) => self.run_in_this_process(&order, surroundings),
            WayOfARun::NamesAValue { key } => {
                let run = RunToRecord {
                    act: Act::Run,
                    names: order.names.clone(),
                    program: order.command.first().cloned(),
                };
                Err(self.refused_for_its_key(Refused::FormOfAValue { key }, &run))
            }
        }
    }

    fn send_the_offers(&self, surroundings: &dyn Surroundings) {
        for news in &self.asker.asker.send_the_offers(&Moment::OfARun).news {
            surroundings.tell(news);
        }
    }

    pub fn run(&self, mut order: Order, surroundings: &dyn Surroundings) -> Result<u8, Failure> {
        self.send_the_offers(surroundings);
        let keys = self.keys_of_this_mac();
        let found = found_among(&keys, &order.names);
        if found.iter().all(Option::is_none) {
            return self.run_that_may_ask((&order, &keys), surroundings);
        }
        let run = RunToRecord {
            act: Act::Run,
            names: order.names.clone(),
            program: order.command.first().cloned(),
        };
        let opened = self
            .each_opened_for_an_address(&found, &keys)
            .map_err(|refused| self.refused_for_its_key(refused, &run))?;
        let each_is_added = opened.iter().all(Option::is_some);
        order.added_keys = opened.into_iter().flatten().collect();
        if each_is_added {
            return self.run_in_this_process(&order, surroundings);
        }
        self.run_that_may_ask((&order, &keys), surroundings)
    }

    fn allowed_key_for(
        &self,
        run: &RunToRecord,
        surroundings: &dyn Surroundings,
    ) -> Result<AllowedKeys, Failure> {
        record::check_that_it_can_be_written(&self.parts.places.record_file)
            .map_err(|failure| why_it_is_not_recorded(&failure))?;
        let asked = NamedKey {
            name: run.names.name.clone(),
            environment: run.names.environment.clone(),
        };
        self.asker
            .allowed_in_each_account((vec![asked], WithoutAnAccount::AsksNobody), surroundings)
            .map_err(|failure| {
                if failure.is_of_a_locked_screen() {
                    let key = run.names.label_of_the_first();
                    return self.refused_for_its_key(Refused::ScreenLocked { key }, run);
                }
                Failure::Asking(failure)
            })
    }

    fn value_of_an_allowed_key(
        &self,
        (run, keys): (&RunToRecord, &AddedKeys),
        surroundings: &dyn Surroundings,
    ) -> Result<OpenedAddedKey, Failure> {
        let names = &run.names;
        let allowed = self.allowed_key_for(run, surroundings)?;
        let Some(opened) = allowed.keys.into_iter().next() else {
            let key = names.label_of_the_first();
            let refused = if allowed.server_was_away {
                Refused::ServerNotReached { key }
            } else {
                Refused::NoAddedKey {
                    key,
                    name: names.name.clone(),
                    environments: keys.environments_of(&names.name),
                }
            };
            return Err(self.refused_for_its_key(refused, run));
        };
        check_the_form_of_a_value(scheme_of_the(&opened), (names, opened.label()))
            .map_err(|refused| self.refused_for_its_key(refused, run))?;
        Ok(opened)
    }

    fn value_for(
        &self,
        run: &RunToRecord,
        surroundings: &dyn Surroundings,
    ) -> Result<OpenedAddedKey, Failure> {
        let names = &run.names;
        let keys = self.keys_of_this_mac();
        let Some(key) = keys.named(&names.name, names.environment.as_deref()) else {
            return self.value_of_an_allowed_key((run, &keys), surroundings);
        };
        check_the_form_of_a_value(key.fields.scheme, (names, label_of_the_key(&key)))
            .and_then(|()| self.opened(&key, &keys))
            .map_err(|refused| self.refused_for_its_key(refused, run))
    }

    fn write_the_first_line_of_a_value(
        &self,
        run: &RunToRecord,
        opened: &OpenedAddedKey,
    ) -> Result<String, Why> {
        let record_file = &self.parts.places.record_file;
        record::check_that_it_can_be_written(record_file)
            .map_err(|failure| why_it_is_not_recorded(&failure))?;
        let id = new_id()?;
        let line = FirstLine {
            keys: vec![line_of_a_key_that_is_brought(
                &run.names.name,
                opened.by_what_it_is_used(),
            )],
            ..run
                .line(id.clone(), (self.parts.clock)())
                .map_err(|failure| why_it_is_not_recorded(&failure))?
        };
        record::write_a_first_line(record_file, &line)
            .map_err(|failure| why_it_is_not_recorded(&failure))?;
        Ok(id)
    }

    fn write_the_end_of_a_value(&self, id: String, status: u8) -> Result<(), record::Failure> {
        let line = EndLine {
            id,
            time: record::utc_of((self.parts.clock)())?,
            requests: 0,
            status: Some(status),
        };
        record::write_an_end(&self.parts.places.record_file, &line)
    }

    pub fn run_of_a_value(
        &self,
        order: &OrderOfAValue,
        surroundings: &dyn Surroundings,
    ) -> Result<u8, Failure> {
        let Some((program, arguments)) = order.command.split_first() else {
            return Err(Failure::from(client::Failure::NoCommand));
        };
        self.send_the_offers(surroundings);
        let run = RunToRecord {
            act: Act::Run,
            names: order.names.clone(),
            program: Some(program.clone()),
        };
        let opened = self.value_for(&run, surroundings)?;
        let id = self.write_the_first_line_of_a_value(&run, &opened)?;
        let ended = Command::new(program)
            .args(arguments)
            .env(&order.variable, opened.value.as_str())
            .status()
            .map(client::status_of);
        let status = match &ended {
            Ok(status) => *status,
            Err(_) => STATUS_OF_A_COMMAND_THAT_DID_NOT_START,
        };
        if let Err(failure) = self.write_the_end_of_a_value(id, status) {
            surroundings.tell(&News::EndNotRecorded {
                message: failure.to_string(),
            });
        }
        ended.map_err(|cause| Failure::from(client::Failure::CommandNotStarted(cause)))
    }

    fn stand_in_this_process(
        &self,
        order: &Stand,
        surroundings: &dyn Surroundings,
    ) -> Result<client::Failure, Failure> {
        let port = order.standing.port;
        let listener =
            relay::bound(port).map_err(|cause| client::Failure::PortInUse { port, cause })?;
        let run = RunToRecord {
            act: Act::Stand,
            names: order.names.clone(),
            program: None,
        };
        let standing = StandingAt {
            port,
            token: order.standing.token.clone(),
        };
        let granted = self
            .granted(&run, (&order.added_keys, Some(&standing)))
            .map_err(|why| self.refused_as_a_run_of_open_keys(why, &run))?
            .that_goes_on_past_the_end_of_its_keys();
        let address_of_the_run = granted.address_of_its_listener();
        let (of_the_stand, of_the_run) =
            UnixStream::pair().map_err(client::Failure::RelayNotStarted)?;
        of_the_run
            .set_nonblocking(true)
            .map_err(client::Failure::RelayNotStarted)?;
        let (keeps_it_going, stop) = mpsc::channel();
        let served = RunOfAProgram {
            granted,
            program: Program {
                lines: BufReader::new(of_the_run),
                heard: Vec::new(),
            },
            stop,
        };
        let (relay, orders) = mpsc::channel();
        let tell = |failure| surroundings.tell(&News::NotPassed { failure });
        let parts = &self.parts;
        thread::scope(|threads| {
            let relayed = thread::Builder::new()
                .spawn_scoped(threads, move || relay::serve(&listener, &orders, &tell))
                .map_err(client::Failure::RelayNotStarted)?;
            let serving = thread::Builder::new()
                .spawn_scoped(threads, || serve_a_run(served, parts))
                .map_err(client::Failure::RelayNotStarted)?;
            relay
                .send(relay::Order::PassTo(address_of_the_run))
                .map_err(client::Failure::OrderNotTaken)?;
            surroundings.tell(&News::Stands {
                address: format!("http://127.0.0.1:{port}"),
            });
            let goes_on = || {
                !relayed.is_finished() && !serving.is_finished() && !surroundings.is_told_to_end()
            };
            while goes_on() {
                surroundings.wait(PAUSE_BETWEEN_LOOKS_AT_A_STANDING_ADDRESS, &goes_on);
            }
            let was_told_to_end = surroundings.is_told_to_end();
            drop(of_the_stand);
            drop(keeps_it_going);
            drop(relay);
            drop(serving.join());
            let relay_ended = failure_of_the_relay(relayed.join());
            Ok(if was_told_to_end {
                client::Failure::ToldToEnd
            } else {
                client::Failure::RelayEnded(relay_ended)
            })
        })
    }

    pub fn stand(&self, mut order: Stand, surroundings: &dyn Surroundings) -> Failure {
        let socket = &self.parts.places.socket;
        let keys = self.keys_of_this_mac();
        let found = found_among(&keys, &order.names);
        if found.iter().all(Option::is_none) {
            return Failure::from(client::stand(socket, &order, surroundings));
        }
        let run = RunToRecord {
            act: Act::Stand,
            names: order.names.clone(),
            program: None,
        };
        let opened = match self.each_opened_for_an_address(&found, &keys) {
            Ok(opened) => opened,
            Err(refused) => return self.refused_for_its_key(refused, &run),
        };
        let each_is_added = opened.iter().all(Option::is_some);
        order.added_keys = opened.into_iter().flatten().collect();
        if !each_is_added {
            return Failure::from(client::stand(socket, &order, surroundings));
        }
        match self.stand_in_this_process(&order, surroundings) {
            Ok(ended) => Failure::from(ended),
            Err(failure) => failure,
        }
    }
}
