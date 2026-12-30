use crate::choosing::{Chosen, OpenKeys, Source};
use crate::connection;
use crate::keys::{label_of, Key, Level};
use crate::keys_of_a_device::{held_when_each_fits, HandedKey, KeyOfADevice, KeysOfDevices};
use crate::login_of_a_device::{HandedLogin, LoginsOfDevices};
use crate::opening::{opened_by_a_presence, unix_time_of, Approval, Open};
use crate::parts::Parts;
use crate::places::Places;
use crate::protocol::{Act, Answer, Ask, Names, OpenKeyOfADevice, Why, Window};
use crate::record::{self, By, FirstLine, KeyOfALine, LineOfALogin, Refusal, RunToRecord};
use crate::serving::{new_id, trouble, Granted, KeysOfARun, StandingAt};
use std::time::{SystemTime, SystemTimeError};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Way {
    ByAPresence,
    ByACode,
}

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

struct UsedKey {
    key: Key,
    by: By,
    window_until: Option<SystemTime>,
    approved_until: Option<SystemTime>,
}

impl UsedKey {
    fn is_of_a_device_without_an_end(&self) -> bool {
        self.by == By::Device && self.approved_until.is_none()
    }
}

pub struct Desk {
    keys: OpenKeys,
    approval_of_the_opening: Option<Approval>,
    way: Way,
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
    }
}

fn keys_of_a_run(used: Vec<UsedKey>) -> Result<KeysOfARun, Why> {
    let window = used.iter().filter_map(|used| used.window_until).min();
    let approval = used.iter().filter_map(|used| used.approved_until).min();
    let uses_a_key_of_a_device = used.iter().any(|used| used.by == By::Device);
    let holds_a_key_for_itself = used.iter().any(UsedKey::is_of_a_device_without_an_end);
    let mut keys = used.into_iter().map(|used| used.key);
    let first = keys.next().ok_or(Why::KeysNotOpen)?;
    let (until, approved_until) = if uses_a_key_of_a_device {
        (None, window.into_iter().chain(approval).min())
    } else {
        (window, approval)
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

fn open_key_of_a_device(key: &Key, until: SystemTime) -> Result<OpenKeyOfADevice, SystemTimeError> {
    Ok(OpenKeyOfADevice {
        name: key.name.clone(),
        environment: key.environment.clone(),
        unix_time: unix_time_of(until)?,
    })
}

fn answer_when_the_times_are_read(answer: Result<Answer, SystemTimeError>) -> Answer {
    answer.unwrap_or_else(|cause| Answer::Refused {
        why: trouble(format!("키가 닫히는 때를 읽지 못했습니다: {cause}")),
    })
}

impl Desk {
    #[must_use]
    pub fn new(open: Option<Open>, way: Way) -> Self {
        Self {
            keys: OpenKeys {
                of_the_vault: open,
                of_devices: KeysOfDevices::default(),
                added_for_the_ask: Vec::new(),
                given_for_the_run: Vec::new(),
            },
            approval_of_the_opening: None,
            way,
            logins: LoginsOfDevices::default(),
            serves_a_run_with_its_own_keys: false,
        }
    }

    pub fn note_that_it_serves_a_run_with_its_own_keys(&mut self, serves: bool) {
        self.serves_a_run_with_its_own_keys = serves;
    }

    pub fn forget_the_approval_of_the_opening(&mut self) {
        self.approval_of_the_opening = None;
    }

    pub fn close_those_that_ended(&mut self, now: SystemTime) {
        self.keys.close_those_that_ended(now);
        self.logins.drop_those_that_ended(now);
    }

    pub fn drop_logins_of_another_connection(&mut self, places: &Places) {
        if self.logins.is_empty() {
            return;
        }
        let connection = connection::of_the_commands(places).ok().flatten();
        self.logins
            .drop_those_of_others_than(connection.as_ref().map(|held| held.device.as_str()));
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

    fn open_for(&mut self, asked: &Asked, parts: &Parts) -> Result<(), Why> {
        if self.keys.of_the_vault.is_some()
            || self.gives_without_a_person(&asked.run, (parts.clock)())
        {
            return Ok(());
        }
        let holds_nothing_of_a_device = self.keys.of_devices.is_empty()
            && self.logins.is_empty()
            && !self.serves_a_run_with_its_own_keys;
        if self.way == Way::ByACode && holds_nothing_of_a_device {
            return Err(Why::KeysNotOpen);
        }
        let names = self.keys.names_that_come_with_no_key(&asked.run.names);
        let (open, approval) = opened_by_a_presence(&names, parts)?;
        self.keys.of_the_vault = Some(open);
        self.approval_of_the_opening = approval;
        self.way = Way::ByAPresence;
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
        let approved_until = match (key.level, asked.run.act, asked.person) {
            (Level::Open, _, _) => None,
            (Level::Asked, Act::Stand, _) => {
                return Err(Why::AskedKeyAtAStandingAddress {
                    name: label_of(&key.name, key.environment.as_deref()),
                })
            }
            (Level::Asked, Act::Run, Person::IsNotAsked) => Some(
                open.end_of_the_approval_of(&key, now)
                    .ok_or(Why::KeysNotOpen)?,
            ),
            (Level::Asked, Act::Run, Person::MayBeAsked) => {
                Some(open.until_when_the_key_is_approved(&key, parts)?)
            }
        };
        Ok(UsedKey {
            by: open.way_of(key.level),
            key,
            window_until: Some(open.until),
            approved_until,
        })
    }

    fn used_keys(&mut self, asked: &Asked, parts: &Parts) -> Result<Vec<UsedKey>, Why> {
        if asked.run.act == Act::Run {
            if let Some(open) = &mut self.keys.of_the_vault {
                self.approval_of_the_opening
                    .take()
                    .into_iter()
                    .for_each(|approval| open.approvals.add(approval));
            }
        }
        let now = (parts.clock)();
        let chosen: Vec<Chosen> = self
            .keys
            .each_chosen(&asked.run.names, (asked.run.act, now))
            .into_iter()
            .collect::<Result<_, _>>()?;
        let used: Vec<UsedKey> = chosen
            .into_iter()
            .map(|Chosen { key, source }| match source {
                Source::ADevice { until } => Ok(UsedKey {
                    key,
                    by: By::Device,
                    window_until: None,
                    approved_until: Some(until),
                }),
                Source::ADeviceForTheRunAlone => Ok(UsedKey {
                    key,
                    by: By::Device,
                    window_until: None,
                    approved_until: None,
                }),
                Source::Added { until } => Ok(UsedKey {
                    key,
                    by: By::Added,
                    window_until: until,
                    approved_until: None,
                }),
                Source::TheVault | Source::TheVaultWithoutAnApproval => {
                    self.used_of_the_vault(key, (asked, now, parts))
                }
            })
            .collect::<Result<_, _>>()?;
        let now = (parts.clock)();
        let has_ended = |until: Option<SystemTime>| until.is_some_and(|until| now >= until);
        let one_closed_meanwhile = used.iter().any(|used| {
            has_ended(used.window_until)
                || (used.by == By::Device && has_ended(used.approved_until))
        });
        if one_closed_meanwhile {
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
            refused: None,
        };
        record::write_a_login(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))?;
        Ok(Answer::Login(login))
    }

    fn state(&self) -> Answer {
        self.told_when_open(|open| {
            open.unix_time_of_its_end()
                .map(|unix_time| Answer::OpenUntil { unix_time })
        })
    }

    fn state_of_keys(&self, now: SystemTime) -> Answer {
        self.told_when_open(|open| {
            Ok(Answer::KeysOpenUntil {
                unix_time: open.unix_time_of_its_end()?,
                asked_keys: open.asked_keys_of_a_code(now)?,
            })
        })
    }

    fn told_when_open(&self, tell: impl Fn(&Open) -> Result<Answer, SystemTimeError>) -> Answer {
        self.keys
            .of_the_vault
            .as_ref()
            .map_or(Answer::NotOpen, |open| {
                answer_when_the_times_are_read(tell(open))
            })
    }

    fn window(&self, now: SystemTime) -> Result<Option<Window>, SystemTimeError> {
        self.keys
            .of_the_vault
            .as_ref()
            .map(|open| {
                Ok(Window {
                    unix_time: open.unix_time_of_its_end()?,
                    asked_keys: open.asked_keys_of_a_code(now)?,
                })
            })
            .transpose()
    }

    fn state_of_each_key(&self, now: SystemTime) -> Result<Answer, SystemTimeError> {
        Ok(Answer::StateOfEachKey {
            window: self.window(now)?,
            keys_of_devices: self
                .keys
                .of_devices
                .each()
                .map(|held| open_key_of_a_device(&held.key, held.until))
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
        Ask::State => (desk.state(), None),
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
            let Some(given) = keys.iter().map(KeyOfADevice::as_a_key).collect() else {
                return (refusal_of_a_key_of_a_device(), None);
            };
            desk.keys.given_for_the_run = given;
            let answered = answer_to(*wrapped, desk, parts);
            desk.keys.given_for_the_run = Vec::new();
            answered
        }
    }
}
