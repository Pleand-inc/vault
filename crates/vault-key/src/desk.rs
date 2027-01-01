use crate::choosing::{Chosen, OpenKeys, Source};
use crate::connection;
use crate::keys::{label_of, Key, Level};
use crate::keys_of_a_device::{held_when_each_fits, HandedKey, KeyForTheRun, KeysOfDevices};
use crate::login_of_a_device::{HandedLogin, LoginsOfDevices};
use crate::open::{open_key, EndOfAnApproval, Open};
use crate::opening::{approval_by_a_person, opened_by_a_presence};
use crate::parts::Parts;
use crate::places::Places;
use crate::protocol::{Act, Answer, Ask, Names, Why, Window};
use crate::record::{self, By, FirstLine, KeyOfALine, LineOfALogin, Refusal, RunToRecord};
use crate::serving::{new_id, trouble, Granted, KeysOfARun, StandingAt};
use std::time::{SystemTime, SystemTimeError};

#[derive(Clone, Copy, PartialEq, Eq)]
enum Person {
    MayBeAsked,
    IsNotAsked,
}

struct Asked {
    run: RunToRecord,
    standing: Option<StandingAt>,
    person: Person,
}

enum Closing {
    WithTheWindow {
        until: SystemTime,
        approved_until: Option<SystemTime>,
    },
    OfItsOwn {
        until: SystemTime,
    },
    WithTheRun,
    OfAnAddedKey {
        until: Option<SystemTime>,
    },
}

struct UsedKey {
    key: Key,
    by: By,
    closing: Closing,
    account: Option<String>,
}

impl Closing {
    fn ends_the_run_at(&self) -> Option<SystemTime> {
        match self {
            Self::WithTheWindow { until, .. } => Some(*until),
            Self::OfAnAddedKey { until } => *until,
            Self::OfItsOwn { .. } | Self::WithTheRun => None,
        }
    }

    fn ends_the_requests_at(&self) -> Option<SystemTime> {
        match self {
            Self::WithTheWindow { approved_until, .. } => *approved_until,
            Self::OfItsOwn { until } => Some(*until),
            Self::OfAnAddedKey { .. } | Self::WithTheRun => None,
        }
    }

    fn lets_an_answer_go_on(&self) -> bool {
        matches!(self, Self::OfItsOwn { .. } | Self::WithTheRun)
    }

    fn has_closed_the_key(&self, now: SystemTime) -> bool {
        let until = match self {
            Self::WithTheWindow { until, .. } | Self::OfItsOwn { until } => Some(*until),
            Self::OfAnAddedKey { until } => *until,
            Self::WithTheRun => None,
        };
        until.is_some_and(|until| now >= until)
    }
}

pub struct Desk {
    keys: OpenKeys,
    asks_for_a_code_alone: bool,
    logins: LoginsOfDevices,
    serves_a_run_with_its_own_keys: bool,
}

fn why_of_the_record(failure: &record::Failure) -> Why {
    Why::NotRecorded {
        message: failure.to_string(),
    }
}

fn check_the_record(parts: &Parts) -> Result<(), Why> {
    record::check_that_it_can_be_written(&parts.places.record_file)
        .map_err(|failure| why_of_the_record(&failure))
}

impl Asked {
    fn line_with(&self, id: String, now: SystemTime) -> Result<FirstLine, Why> {
        self.run
            .line(id, now)
            .map_err(|failure| why_of_the_record(&failure))
    }

    fn write_its_refusal(&self, why: &Why, parts: &Parts) -> Result<(), Why> {
        let line = FirstLine {
            refused: Some(Refusal::from(why)),
            ..self.line_with(new_id()?, (parts.clock)())?
        };
        record::write_a_first_line(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))
    }

    fn refused(&self, why: Why, parts: &Parts) -> Why {
        match self.write_its_refusal(&why, parts) {
            Ok(()) => why,
            Err(why_it_is_not_recorded) => why_it_is_not_recorded,
        }
    }
}

fn key_of_a_line(used: &UsedKey) -> KeyOfALine {
    KeyOfALine {
        name: used.key.name.clone(),
        level: Some(used.key.level),
        by: Some(used.by),
        account: used.account.clone(),
    }
}

fn keys_of_a_run(used: Vec<UsedKey>) -> Result<KeysOfARun, Why> {
    let closings = || used.iter().map(|used| &used.closing);
    let end = closings().filter_map(Closing::ends_the_run_at).min();
    let end_of_the_requests = closings().filter_map(Closing::ends_the_requests_at).min();
    let lets_an_answer_go_on = closings().any(Closing::lets_an_answer_go_on);
    let holds_a_key_for_itself = closings().any(|closing| matches!(closing, Closing::WithTheRun));
    let mut keys = used.into_iter().map(|used| used.key);
    let first = keys.next().ok_or(Why::KeysNotOpen)?;
    let (until, approved_until) = if lets_an_answer_go_on {
        (None, end.into_iter().chain(end_of_the_requests).min())
    } else {
        (end, end_of_the_requests)
    };
    Ok(KeysOfARun {
        first,
        then: keys.collect(),
        until,
        approved_until,
        holds_a_key_for_itself,
    })
}

fn refusal_of_a_key_of_a_device() -> Answer {
    Answer::Refused {
        why: trouble(String::from(
            "다른 기기의 키가 금고의 키의 형식이 아니거나 키를 여는 시간이 범위를 벗어났습니다",
        )),
    }
}

fn answer_when_the_times_are_read(answer: Result<Answer, SystemTimeError>) -> Answer {
    answer.unwrap_or_else(|cause| Answer::Refused {
        why: trouble(format!("키가 닫히는 때를 읽지 못했습니다: {cause}")),
    })
}

impl Desk {
    #[must_use]
    pub fn new(open: Option<Open>) -> Self {
        Self {
            asks_for_a_code_alone: open
                .as_ref()
                .is_some_and(Open::closes_with_the_window_of_a_code),
            keys: OpenKeys {
                of_the_vault: open,
                of_devices: KeysOfDevices::default(),
                added_for_the_ask: Vec::new(),
                given_for_the_run: Vec::new(),
            },
            logins: LoginsOfDevices::default(),
            serves_a_run_with_its_own_keys: false,
        }
    }

    pub fn note_that_it_serves_a_run_with_its_own_keys(&mut self, serves: bool) {
        self.serves_a_run_with_its_own_keys = serves;
    }

    pub fn forget_the_approval_of_the_opening(&mut self) {
        if let Some(open) = &mut self.keys.of_the_vault {
            open.forget_the_approval_of_the_opening();
        }
    }

    pub fn close_those_that_ended(&mut self, now: SystemTime) {
        self.keys.close_those_that_ended(now);
        self.logins.drop_those_that_ended(now);
    }

    pub fn drop_logins_of_another_connection(&mut self, places: &Places) {
        if self.logins.is_empty() {
            return;
        }
        let connected: Vec<String> = connection::of_each_account(places)
            .into_iter()
            .flatten()
            .map(|account| account.connection.device)
            .collect();
        self.logins.drop_those_of_others_than(&connected);
    }

    #[must_use]
    pub fn holds_nothing(&self) -> bool {
        self.keys.are_all_closed() && self.logins.is_empty()
    }

    fn gives_without_a_person(&self, run: &RunToRecord, now: SystemTime) -> bool {
        run.act == Act::Run
            && self
                .keys
                .names_that_need_a_person(&run.names, now)
                .is_ok_and(|names| names.is_empty())
    }

    fn waits_for_an_opening(&self, run: &RunToRecord, now: SystemTime) -> bool {
        if self.keys.of_the_vault.is_some() {
            self.keys.wait_for_an_opening(&run.names, (run.act, now))
        } else {
            !self.gives_without_a_person(run, now)
        }
    }

    fn open_for(&mut self, asked: &Asked, parts: &Parts) -> Result<(), Why> {
        let now = (parts.clock)();
        if !self.waits_for_an_opening(&asked.run, now) {
            return Ok(());
        }
        let holds_nothing_of_a_device = self.keys.of_devices.is_empty()
            && self.logins.is_empty()
            && !self.serves_a_run_with_its_own_keys;
        if self.asks_for_a_code_alone && holds_nothing_of_a_device {
            return Err(Why::KeysNotOpen);
        }
        let names = self
            .keys
            .names_that_are_not_open(&asked.run.names, (asked.run.act, now));
        let mut open = opened_by_a_presence(&names, parts)?;
        if let Some(before) = &self.keys.of_the_vault {
            open.keep_the_asked_keys_of(before, (parts.clock)());
        }
        self.keys.of_the_vault = Some(open);
        self.asks_for_a_code_alone = false;
        Ok(())
    }

    fn opened(&mut self, asked: &Asked, parts: &Parts) -> Result<(), Why> {
        check_the_record(parts)?;
        self.open_for(asked, parts)
            .map_err(|why| asked.refused(why, parts))
    }

    fn used_of_the_vault(
        &mut self,
        key: Key,
        (asked, now, parts): (&Asked, SystemTime, &Parts),
    ) -> Result<UsedKey, Why> {
        let open = self.keys.of_the_vault.as_mut().ok_or(Why::KeysNotOpen)?;
        let end = match (key.level, asked.run.act, asked.person) {
            (Level::Asked, Act::Stand, _) => {
                return Err(Why::AskedKeyAtAStandingAddress {
                    name: label_of(&key.name, key.environment.as_deref()),
                })
            }
            (Level::Asked, Act::Run, Person::MayBeAsked) => {
                approval_by_a_person(open, &key, parts)?
            }
            (Level::Open, _, _) | (Level::Asked, Act::Run, Person::IsNotAsked) => {
                EndOfAnApproval::At(open.end_of(&key, now).ok_or(Why::KeysNotOpen)?)
            }
        };
        let closing = match (end, open.window(), asked.run.act) {
            (EndOfAnApproval::WithTheRun, _, _) => Closing::WithTheRun,
            (EndOfAnApproval::At(until), Some(window), _) => Closing::WithTheWindow {
                until: window,
                approved_until: (key.level == Level::Asked).then_some(until),
            },
            (EndOfAnApproval::At(until), None, Act::Stand) => Closing::WithTheWindow {
                until,
                approved_until: None,
            },
            (EndOfAnApproval::At(until), None, Act::Run) => Closing::OfItsOwn { until },
        };
        let by = match closing {
            Closing::WithTheRun => By::Presence,
            Closing::WithTheWindow { .. }
            | Closing::OfItsOwn { .. }
            | Closing::OfAnAddedKey { .. } => {
                open.by_what_it_was_opened(&key).ok_or(Why::KeysNotOpen)?
            }
        };
        Ok(UsedKey {
            key,
            by,
            closing,
            account: None,
        })
    }

    fn used_keys(&mut self, asked: &Asked, parts: &Parts) -> Result<Vec<UsedKey>, Why> {
        if let (Act::Run, Some(open)) = (asked.run.act, &mut self.keys.of_the_vault) {
            open.give_the_run_what_the_opening_approved();
        }
        let used = self.used_keys_after_the_opening(asked, parts);
        if let Some(open) = &mut self.keys.of_the_vault {
            open.forget_the_key_of_the_run_alone();
        }
        used
    }

    fn used_keys_after_the_opening(
        &mut self,
        asked: &Asked,
        parts: &Parts,
    ) -> Result<Vec<UsedKey>, Why> {
        let now = (parts.clock)();
        let chosen: Vec<Chosen> = self
            .keys
            .each_chosen(&asked.run.names, (asked.run.act, now))
            .into_iter()
            .collect::<Result<_, _>>()?;
        let used: Vec<UsedKey> = chosen
            .into_iter()
            .map(|Chosen { key, source }| match source {
                Source::ADevice { until, account } => Ok(UsedKey {
                    key,
                    by: By::Device,
                    closing: Closing::OfItsOwn { until },
                    account,
                }),
                Source::ADeviceForTheRunAlone { account } => Ok(UsedKey {
                    key,
                    by: By::Device,
                    closing: Closing::WithTheRun,
                    account,
                }),
                Source::TheVaultForTheRunAlone => Ok(UsedKey {
                    key,
                    by: By::Presence,
                    closing: Closing::WithTheRun,
                    account: None,
                }),
                Source::BroughtByTheRun { until, by, account } => Ok(UsedKey {
                    key,
                    by,
                    closing: Closing::OfAnAddedKey { until },
                    account,
                }),
                Source::TheVault | Source::TheVaultWithoutAnApproval => {
                    self.used_of_the_vault(key, (asked, now, parts))
                }
            })
            .collect::<Result<_, _>>()?;
        let now = (parts.clock)();
        if used.iter().any(|used| used.closing.has_closed_the_key(now)) {
            Err(Why::KeysNotOpen)
        } else {
            Ok(used)
        }
    }

    fn let_through(&mut self, asked: &Asked, parts: &Parts) -> Result<(Granted, FirstLine), Why> {
        let used = self.used_keys(asked, parts)?;
        let keys_of_the_line = used.iter().map(key_of_a_line).collect();
        let granted = Granted::of(keys_of_a_run(used)?, asked.standing.as_ref())?;
        let line = FirstLine {
            keys: keys_of_the_line,
            ..asked.line_with(granted.id.clone(), (parts.clock)())?
        };
        Ok((granted, line))
    }

    fn granted(&mut self, asked: &Asked, parts: &Parts) -> Result<Granted, Why> {
        check_the_record(parts)?;
        let (granted, line) = self
            .let_through(asked, parts)
            .map_err(|why| asked.refused(why, parts))?;
        record::write_a_first_line(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))?;
        Ok(granted)
    }

    fn granted_without_a_person(
        &mut self,
        run: RunToRecord,
        parts: &Parts,
    ) -> (Answer, Option<Granted>) {
        let asked = Asked {
            run,
            standing: None,
            person: Person::IsNotAsked,
        };
        let needed = self
            .keys
            .names_that_need_a_person(&asked.run.names, (parts.clock)());
        match needed {
            Ok(names) if names.is_empty() => answer_to_a_run(self.granted(&asked, parts)),
            Ok(names) => (Answer::NeedsAPerson { names }, None),
            Err(why) => {
                let why = asked.refused(why, parts);
                (Answer::Refused { why }, None)
            }
        }
    }

    fn taken(&mut self, handed: &[HandedKey], now: SystemTime) -> Answer {
        match held_when_each_fits(handed, now) {
            Some(keys) => {
                self.keys.of_devices.hold(keys);
                Answer::Opened
            }
            None => refusal_of_a_key_of_a_device(),
        }
    }

    fn login_taken(&mut self, handed: HandedLogin, now: SystemTime) -> Answer {
        if self.logins.hold_when_it_fits(handed, now) {
            Answer::LoginHeld
        } else {
            Answer::LoginNotTaken
        }
    }

    fn login_given(&self, page: String, parts: &Parts) -> Result<Answer, Why> {
        let Some(login) = self.logins.asked_for(&page) else {
            return Ok(Answer::NoLoginHeld);
        };
        let written = record::utc_of((parts.clock)()).map(|time| (new_id(), time));
        let (id, time) = written.map_err(|failure| why_of_the_record(&failure))?;
        let line = LineOfALogin {
            id: id?,
            time,
            page,
            by: Some(By::Held),
            account: None,
            refused: None,
        };
        record::write_a_login(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))?;
        Ok(Answer::Login(login))
    }

    fn state(&self, now: SystemTime) -> Answer {
        self.told_when_open(now, |window| Answer::OpenUntil {
            unix_time: window.unix_time,
        })
    }

    fn state_of_keys(&self, now: SystemTime) -> Answer {
        self.told_when_open(now, |window| Answer::KeysOpenUntil {
            unix_time: window.unix_time,
            asked_keys: window.asked_keys,
        })
    }

    fn told_when_open(&self, now: SystemTime, tell: impl Fn(Window) -> Answer) -> Answer {
        let answer = self
            .window(now)
            .map(|window| window.map_or(Answer::NotOpen, tell));
        answer_when_the_times_are_read(answer)
    }

    fn window(&self, now: SystemTime) -> Result<Option<Window>, SystemTimeError> {
        let Some(open) = &self.keys.of_the_vault else {
            return Ok(None);
        };
        let asked_keys = open.asked_keys_of_a_code(now)?;
        Ok(open
            .last_end_of_the_usual_keys(now)?
            .map(|unix_time| Window {
                unix_time,
                asked_keys,
            }))
    }

    fn state_of_each_key(&self, now: SystemTime) -> Result<Answer, SystemTimeError> {
        let of_the_vault = self.keys.of_the_vault.as_ref();
        Ok(Answer::StateOfEachKey {
            window: self.window(now)?,
            keys_with_their_own_ends: of_the_vault
                .map_or(Ok(None), |open| open.keys_with_their_own_ends(now))?,
            keys_of_devices: self
                .keys
                .of_devices
                .each()
                .map(|held| open_key(&held.key, held.until))
                .collect::<Result<_, _>>()?,
            holds_a_login: !self.logins.is_empty(),
            serves_a_run_with_its_own_keys: self.serves_a_run_with_its_own_keys,
        })
    }
}

fn asked_by_an_older_program(act: Act, name: &str, then: &[String]) -> Asked {
    asked_at_the_mac(RunToRecord {
        act,
        names: Names {
            name: name.to_owned(),
            then: then.to_vec(),
            environment: None,
        },
        program: None,
    })
}

fn asked_at_the_mac(run: RunToRecord) -> Asked {
    Asked {
        run,
        standing: None,
        person: Person::MayBeAsked,
    }
}

fn answer_to_an_opening(opened: Result<(), Why>) -> (Answer, Option<Granted>) {
    match opened {
        Ok(()) => (Answer::Opened, None),
        Err(why) => (Answer::Refused { why }, None),
    }
}

fn answer_to_a_run(granted: Result<Granted, Why>) -> (Answer, Option<Granted>) {
    match granted {
        Ok(granted) => (granted.answer(), Some(granted)),
        Err(why) => (Answer::Refused { why }, None),
    }
}

pub fn answer_to(ask: Ask, desk: &mut Desk, parts: &Parts) -> (Answer, Option<Granted>) {
    desk.close_those_that_ended((parts.clock)());
    match ask {
        Ask::Open { name } => answer_to_an_opening(
            desk.opened(&asked_by_an_older_program(Act::Run, &name, &[]), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::Run { name } => answer_to_a_run(
            desk.granted(&asked_by_an_older_program(Act::Run, &name, &[]), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::RunOfKeys { name, then } => answer_to_a_run(
            desk.granted(&asked_by_an_older_program(Act::Run, &name, &then), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::Stand {
            name,
            then,
            port,
            token,
        } => {
            let asked = Asked {
                standing: Some(StandingAt { port, token }),
                ..asked_by_an_older_program(Act::Stand, &name, &then)
            };
            answer_to_a_run(
                desk.granted(&asked, parts)
                    .map_err(Why::for_an_older_program),
            )
        }
        Ask::State => (desk.state((parts.clock)()), None),
        Ask::OpenFor {
            act,
            names,
            program,
        } => {
            let asked = asked_at_the_mac(RunToRecord {
                act,
                names,
                program,
            });
            answer_to_an_opening(desk.opened(&asked, parts))
        }
        Ask::RunOfNames { names, program } => {
            let asked = asked_at_the_mac(RunToRecord {
                act: Act::Run,
                names,
                program,
            });
            answer_to_a_run(desk.granted(&asked, parts))
        }
        Ask::StandOfNames { names, port, token } => {
            let asked = Asked {
                standing: Some(StandingAt { port, token }),
                ..asked_at_the_mac(RunToRecord {
                    act: Act::Stand,
                    names,
                    program: None,
                })
            };
            answer_to_a_run(desk.granted(&asked, parts))
        }
        Ask::EndRun { .. } => (Answer::Unknown, None),
        Ask::StateOfKeys => (desk.state_of_keys((parts.clock)()), None),
        Ask::TakeKeys { keys } => (desk.taken(&keys, (parts.clock)()), None),
        Ask::RunWithoutAPerson { names, program } => desk.granted_without_a_person(
            RunToRecord {
                act: Act::Run,
                names,
                program,
            },
            parts,
        ),
        Ask::StateOfEachKey => {
            let state = desk.state_of_each_key((parts.clock)());
            (answer_when_the_times_are_read(state), None)
        }
        Ask::TakeLogin(handed) => (desk.login_taken(handed, (parts.clock)()), None),
        Ask::GiveLogin { page } => {
            let given = desk.login_given(page, parts);
            (given.unwrap_or_else(|why| Answer::Refused { why }), None)
        }
        Ask::Close => (Answer::Closed, None),
        Ask::WithAddedKeys { keys, wrapped } => {
            desk.keys.added_for_the_ask = keys;
            let answered = answer_to(*wrapped, desk, parts);
            desk.keys.added_for_the_ask = Vec::new();
            answered
        }
        Ask::WithKeysOfTheRun { keys, wrapped } => {
            let Some(given) = keys.iter().map(KeyForTheRun::given).collect() else {
                return (refusal_of_a_key_of_a_device(), None);
            };
            desk.keys.given_for_the_run = given;
            let answered = answer_to(*wrapped, desk, parts);
            desk.keys.given_for_the_run = Vec::new();
            answered
        }
    }
}
