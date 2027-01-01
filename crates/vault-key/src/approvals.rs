use crate::connection::Connection;
use crate::enclave::{self, HelperProgram};
use crate::open::unix_time_of;
use crate::policy::Outgoing;
use crate::sender::{addresses_of, send_in_the_clear, Length, Sender, PORT_OF_HTTPS};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::net::TcpStream;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

const PATH_OF_THE_APPROVALS: &str = "/api/approvals";
const PATH_OF_THE_ASKING_DEVICES: &str = "/api/asking-devices";
const ALLOWED_KEYS: &str = "allowed-keys";
const OFFERED_KEYS: &str = "offered-keys";
const TIME_FOR_AN_ANSWER: Duration = Duration::from_secs(10);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(20);
const MOST_BYTES_OF_AN_ANSWER: u64 = 128 * 1024;
const MOST_SECONDS_BETWEEN_TWO_CLOCKS: u64 = 60;
const PORT_OF_HTTP: u16 = 80;
const FOUND: u16 = 200;
const ADDED: u16 = 201;
const TAKEN_BACK: u16 = 204;
const NOT_RECOGNIZED: u16 = 401;
const NOT_AS_IT_STANDS: u16 = 409;
const TOO_OFTEN: u16 = 429;
const FIRST_OF_THE_FAULTS_OF_A_SERVER: u16 = 500;
const REASON_OF_ANOTHER_STATE: &str = "another-state";

pub enum AnswerToAQuestion {
    Added { id: String },
    AnotherWaits { id: String },
    TooOften,
    DeviceNotRecognized,
    ScreenLocked,
    Nothing,
    OfNoUse,
}

pub enum StateOfAnApproval {
    Waits,
    Given { answer: String },
    Refused,
    Ended,
    DeviceNotRecognized,
    ScreenLocked,
}

pub enum AnswerToAWithdrawal {
    Something,
    ScreenLocked,
    Nothing,
}

pub enum AnswerToALook<Found> {
    Found(Found),
    OfNoUse,
    ServerAway,
}

pub enum AnswerToAnOffer {
    Stands,
    Ended,
    OfNoUse,
    ServerAway,
}

pub enum AnswerToATakingBack {
    TakenBack,
    OfNoUse,
    ServerAway,
}

pub enum EndOfALook {
    DeviceNotRecognized,
    ScreenLocked,
}

#[derive(Clone)]
struct Request {
    method: &'static str,
    target: String,
    body: Vec<u8>,
}

#[derive(Clone)]
pub struct SigningDevice {
    server: String,
    person: String,
    device: String,
    key_that_signs: String,
    helper: HelperProgram,
    sender: Sender,
}

pub struct Approvals {
    device: SigningDevice,
    seconds_ahead: i64,
}

struct Answered {
    status: u16,
    body: Vec<u8>,
}

enum Exchanged {
    Answered(Answered),
    DeviceNotRecognized,
}

enum NotExchanged {
    ScreenLocked,
    Nothing,
}

#[derive(Serialize)]
struct Asked {
    question: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Offered {
    sealed_key: String,
}

#[derive(Deserialize)]
struct Identified {
    id: String,
}

#[derive(Deserialize)]
struct CodeOfARefusal {
    code: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum ReasonOfARefusal {
    InTheError { error: CodeOfARefusal },
    Alone { reason: String },
}

impl ReasonOfARefusal {
    fn word(&self) -> &str {
        match self {
            Self::InTheError { error } => &error.code,
            Self::Alone { reason } => reason,
        }
    }
}

#[derive(Deserialize)]
struct RefusedForAReason {
    #[serde(flatten)]
    reason: ReasonOfARefusal,
    id: String,
}

#[derive(Deserialize)]
struct TimeOfTheServer {
    time: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "kebab-case")]
enum State {
    Waits,
    Given,
    Refused,
    Ended,
}

#[derive(Deserialize)]
struct Told {
    state: State,
    answer: Option<String>,
}

fn is_an_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
}

fn read_as<Kind: DeserializeOwned>(answered: &Answered) -> Option<Kind> {
    serde_json::from_slice(&answered.body).ok()
}

fn is_of_a_server_that_is_away(answered: &Answered) -> bool {
    matches!(
        answered.status,
        TOO_OFTEN | FIRST_OF_THE_FAULTS_OF_A_SERVER..
    )
}

fn answer_to_a_look<Found: DeserializeOwned>(answered: &Answered) -> AnswerToALook<Found> {
    if answered.status != FOUND {
        return AnswerToALook::OfNoUse;
    }
    read_as(answered).map_or(AnswerToALook::OfNoUse, AnswerToALook::Found)
}

fn answer_to_an_offer(answered: &Answered) -> AnswerToAnOffer {
    let has_ended = || {
        read_as(answered)
            .is_some_and(|reason: ReasonOfARefusal| reason.word() == REASON_OF_ANOTHER_STATE)
    };
    match answered.status {
        FOUND | ADDED => AnswerToAnOffer::Stands,
        NOT_AS_IT_STANDS if has_ended() => AnswerToAnOffer::Ended,
        _another_status => AnswerToAnOffer::OfNoUse,
    }
}

fn left_until(until: Instant) -> Option<Duration> {
    until
        .checked_duration_since(Instant::now())
        .filter(|left| !left.is_zero())
}

fn connected(host: (&str, u16), until: Instant) -> Option<TcpStream> {
    addresses_of(host).ok()?.into_iter().find_map(|address| {
        let connection = TcpStream::connect_timeout(&address, left_until(until)?).ok()?;
        connection.set_read_timeout(left_until(until)).ok()?;
        connection.set_write_timeout(left_until(until)).ok()?;
        Some(connection)
    })
}

fn breaks_off(body: &[u8], length: &Length) -> bool {
    match length {
        Length::Known(length) => {
            u64::try_from(body.len()).is_ok_and(|read| read < MOST_BYTES_OF_AN_ANSWER.min(*length))
        }
        Length::UntilTheEnd | Length::NoBody => false,
    }
}

impl SigningDevice {
    #[must_use]
    pub fn of(connection: &Connection, helper: HelperProgram, sender: Sender) -> Self {
        Self {
            server: connection.server.clone(),
            person: connection.person.clone(),
            device: connection.device.clone(),
            key_that_signs: connection.keys.signature.key.clone(),
            helper,
            sender,
        }
    }

    fn signed(&self, request: Request, time: u64) -> Result<Outgoing, NotExchanged> {
        let (_scheme, host) = self.server.split_once("://").ok_or(NotExchanged::Nothing)?;
        let time = time.to_string();
        let text = [
            self.server.as_str(),
            request.method,
            &request.target,
            &time,
            &URL_SAFE_NO_PAD.encode(Sha256::digest(&request.body)),
        ]
        .join("\n");
        let signature = match self
            .helper
            .signature_of(text.as_bytes(), &self.key_that_signs)
        {
            Ok(signature) => signature,
            Err(enclave::Failure::ScreenLocked(_)) => return Err(NotExchanged::ScreenLocked),
            Err(_another_failure) => return Err(NotExchanged::Nothing),
        };
        let kind_of_the_body =
            (!request.body.is_empty()).then(|| ("content-type", String::from("application/json")));
        let headers = [
            ("vault-person", self.person.clone()),
            ("vault-device", self.device.clone()),
            ("vault-time", time),
            ("vault-signature", URL_SAFE_NO_PAD.encode(signature)),
        ];
        Ok(Outgoing {
            host: host.to_owned(),
            method: request.method.to_owned(),
            target: request.target,
            headers: headers
                .into_iter()
                .chain(kind_of_the_body)
                .map(|(name, value)| (name.to_owned(), value))
                .collect(),
            body: request.body,
        })
    }

    fn answered(&self, outgoing: &Outgoing, until: Instant) -> Option<Answered> {
        let is_sealed = self.server.starts_with("https://");
        let port = if is_sealed {
            PORT_OF_HTTPS
        } else {
            PORT_OF_HTTP
        };
        let connection = connected((&outgoing.host, port), until)?;
        left_until(until)?;
        let answer = if is_sealed {
            self.sender.send(outgoing, connection)
        } else {
            send_in_the_clear(outgoing, connection)
        }
        .ok()?;
        let mut body = Vec::new();
        let length = answer.length;
        answer
            .body
            .take(MOST_BYTES_OF_AN_ANSWER)
            .read_to_end(&mut body)
            .ok()?;
        if breaks_off(&body, &length) {
            return None;
        }
        Some(Answered {
            status: answer.status,
            body,
        })
    }
}

fn done_within<Done: Send + 'static>(
    work: impl FnOnce() -> Option<Done> + Send + 'static,
    (until, goes_on): (Instant, &dyn Fn() -> bool),
) -> Option<Done> {
    if !goes_on() {
        return None;
    }
    let (tells, told) = mpsc::channel();
    thread::Builder::new()
        .spawn(move || tells.send(work()))
        .ok()?;
    while goes_on() {
        let left = left_until(until)?;
        match told.recv_timeout(left.min(PAUSE_BETWEEN_LOOKS)) {
            Ok(done) => return done,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return None,
        }
    }
    None
}

impl Approvals {
    #[must_use]
    pub fn of(device: SigningDevice) -> Self {
        Self {
            device,
            seconds_ahead: 0,
        }
    }

    fn time_to_sign(&self, clock: &dyn Fn() -> SystemTime) -> Option<u64> {
        unix_time_of(clock())
            .ok()?
            .checked_add_signed(self.seconds_ahead)
    }

    fn exchanged(
        &mut self,
        (request, until): (&Request, Option<Instant>),
        (clock, goes_on): (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<Exchanged, NotExchanged> {
        let end = || until.unwrap_or_else(|| Instant::now() + TIME_FOR_AN_ANSWER);
        let once = |approvals: &Self| {
            let time = approvals.time_to_sign(clock).ok_or(NotExchanged::Nothing)?;
            let (signing, sending) = (approvals.device.clone(), approvals.device.clone());
            let request = request.clone();
            let outgoing = done_within(
                move || Some(signing.signed(request, time)),
                (end(), goes_on),
            )
            .ok_or(NotExchanged::Nothing)??;
            let until = end();
            let answered =
                done_within(move || sending.answered(&outgoing, until), (until, goes_on))
                    .ok_or(NotExchanged::Nothing)?;
            Ok((answered, time))
        };
        let (answered, time) = once(self)?;
        if answered.status != NOT_RECOGNIZED {
            return Ok(Exchanged::Answered(answered));
        }
        let Some(TimeOfTheServer {
            time: of_the_server,
        }) = read_as(&answered)
        else {
            return Ok(Exchanged::Answered(answered));
        };
        if of_the_server.abs_diff(time) <= MOST_SECONDS_BETWEEN_TWO_CLOCKS {
            return Ok(Exchanged::DeviceNotRecognized);
        }
        let Some(seconds) = unix_time_of(clock())
            .ok()
            .and_then(|now| of_the_server.checked_signed_diff(now))
        else {
            return Ok(Exchanged::Answered(answered));
        };
        self.seconds_ahead = seconds;
        let (answered, _time) = once(self)?;
        if answered.status == NOT_RECOGNIZED {
            Ok(Exchanged::DeviceNotRecognized)
        } else {
            Ok(Exchanged::Answered(answered))
        }
    }

    pub fn ask(
        &mut self,
        question: &[u8],
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> AnswerToAQuestion {
        let asked = Asked {
            question: URL_SAFE_NO_PAD.encode(question),
        };
        let Ok(body) = serde_json::to_vec(&asked) else {
            return AnswerToAQuestion::Nothing;
        };
        let request = Request {
            method: "POST",
            target: String::from(PATH_OF_THE_APPROVALS),
            body,
        };
        let answered = match self.exchanged((&request, None), around) {
            Ok(Exchanged::Answered(answered)) => answered,
            Ok(Exchanged::DeviceNotRecognized) => return AnswerToAQuestion::DeviceNotRecognized,
            Err(NotExchanged::ScreenLocked) => return AnswerToAQuestion::ScreenLocked,
            Err(NotExchanged::Nothing) => return AnswerToAQuestion::Nothing,
        };
        match answered.status {
            ADDED => read_as(&answered)
                .filter(|Identified { id }| is_an_id(id))
                .map_or(AnswerToAQuestion::OfNoUse, |Identified { id }| {
                    AnswerToAQuestion::Added { id }
                }),
            NOT_AS_IT_STANDS => read_as(&answered)
                .filter(|RefusedForAReason { reason, id }| {
                    reason.word() == REASON_OF_ANOTHER_STATE && is_an_id(id)
                })
                .map_or(
                    AnswerToAQuestion::OfNoUse,
                    |RefusedForAReason { id, .. }| AnswerToAQuestion::AnotherWaits { id },
                ),
            TOO_OFTEN => AnswerToAQuestion::TooOften,
            _another_status => AnswerToAQuestion::OfNoUse,
        }
    }

    pub fn state_of(
        &mut self,
        id: &str,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> StateOfAnApproval {
        let answered = match self.exchanged((&request_for("GET", id), None), around) {
            Ok(Exchanged::Answered(answered)) => answered,
            Ok(Exchanged::DeviceNotRecognized) => return StateOfAnApproval::DeviceNotRecognized,
            Err(NotExchanged::ScreenLocked) => return StateOfAnApproval::ScreenLocked,
            Err(NotExchanged::Nothing) => return StateOfAnApproval::Waits,
        };
        if answered.status != FOUND {
            return StateOfAnApproval::Waits;
        }
        read_as(&answered).map_or(StateOfAnApproval::Waits, |told: Told| match told.state {
            State::Waits => StateOfAnApproval::Waits,
            State::Given => told.answer.map_or(StateOfAnApproval::Waits, |answer| {
                StateOfAnApproval::Given { answer }
            }),
            State::Refused => StateOfAnApproval::Refused,
            State::Ended => StateOfAnApproval::Ended,
        })
    }

    pub fn withdraw(
        &mut self,
        id: &str,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> AnswerToAWithdrawal {
        match self.exchanged((&request_for("DELETE", id), None), around) {
            Ok(Exchanged::Answered(_) | Exchanged::DeviceNotRecognized) => {
                AnswerToAWithdrawal::Something
            }
            Err(NotExchanged::ScreenLocked) => AnswerToAWithdrawal::ScreenLocked,
            Err(NotExchanged::Nothing) => AnswerToAWithdrawal::Nothing,
        }
    }

    fn answered_while_it_is_there(
        &mut self,
        request: &Request,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<Option<Answered>, EndOfALook> {
        match self.exchanged((request, None), around) {
            Ok(Exchanged::Answered(answered)) => {
                Ok(Some(answered).filter(|answered| !is_of_a_server_that_is_away(answered)))
            }
            Err(NotExchanged::Nothing) => Ok(None),
            Ok(Exchanged::DeviceNotRecognized) => Err(EndOfALook::DeviceNotRecognized),
            Err(NotExchanged::ScreenLocked) => Err(EndOfALook::ScreenLocked),
        }
    }

    fn looked_at<Found: DeserializeOwned>(
        &mut self,
        target: String,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<AnswerToALook<Found>, EndOfALook> {
        let request = Request {
            method: "GET",
            target,
            body: Vec::new(),
        };
        let answered = self.answered_while_it_is_there(&request, around)?;
        Ok(answered.map_or(AnswerToALook::ServerAway, |answered| {
            answer_to_a_look(&answered)
        }))
    }

    fn path_of_the(&self, kind: &str) -> String {
        format!("{PATH_OF_THE_ASKING_DEVICES}/{}/{kind}", self.device.device)
    }

    pub fn offer(
        &mut self,
        (id, sealed_key): (&str, &[u8]),
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<AnswerToAnOffer, EndOfALook> {
        let offered = Offered {
            sealed_key: URL_SAFE_NO_PAD.encode(sealed_key),
        };
        let Ok(body) = serde_json::to_vec(&offered) else {
            return Ok(AnswerToAnOffer::OfNoUse);
        };
        let request = Request {
            method: "PUT",
            target: format!("{}/{id}", self.path_of_the(OFFERED_KEYS)),
            body,
        };
        let answered = self.answered_while_it_is_there(&request, around)?;
        Ok(answered.map_or(AnswerToAnOffer::ServerAway, |answered| {
            answer_to_an_offer(&answered)
        }))
    }

    pub fn take_back_the_offer(
        &mut self,
        id: &str,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<AnswerToATakingBack, EndOfALook> {
        let request = Request {
            method: "DELETE",
            target: format!("{}/{id}", self.path_of_the(OFFERED_KEYS)),
            body: Vec::new(),
        };
        let answered = self.answered_while_it_is_there(&request, around)?;
        Ok(
            answered.map_or(AnswerToATakingBack::ServerAway, |answered| {
                if answered.status == TAKEN_BACK {
                    AnswerToATakingBack::TakenBack
                } else {
                    AnswerToATakingBack::OfNoUse
                }
            }),
        )
    }

    pub fn allowed_keys<Found: DeserializeOwned>(
        &mut self,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<AnswerToALook<Found>, EndOfALook> {
        self.looked_at(self.path_of_the(ALLOWED_KEYS), around)
    }

    pub fn allowed_key<Found: DeserializeOwned>(
        &mut self,
        id: &str,
        around: (&dyn Fn() -> SystemTime, &dyn Fn() -> bool),
    ) -> Result<AnswerToALook<Found>, EndOfALook> {
        if !is_an_id(id) {
            return Ok(AnswerToALook::OfNoUse);
        }
        self.looked_at(format!("{}/{id}", self.path_of_the(ALLOWED_KEYS)), around)
    }

    pub fn remove_within(&mut self, time: Duration, (id, clock): (&str, &dyn Fn() -> SystemTime)) {
        let until = Some(Instant::now() + time);
        match self.exchanged((&request_for("DELETE", id), until), (clock, &|| true)) {
            Ok(Exchanged::Answered(_) | Exchanged::DeviceNotRecognized)
            | Err(NotExchanged::ScreenLocked | NotExchanged::Nothing) => {}
        }
    }
}

fn request_for(method: &'static str, id: &str) -> Request {
    Request {
        method,
        target: format!("{PATH_OF_THE_APPROVALS}/{id}"),
        body: Vec::new(),
    }
}
