#![cfg(test)]

use crate::connected_mac::{asking_device, public_key_that_checks_signatures};
use crate::support::{when, Recorded, Reply};
use aws_lc_rs::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM};
use aws_lc_rs::digest::{digest, SHA256};
use aws_lc_rs::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_FIXED};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use hkdf::Hkdf;
use p256::{PublicKey, SecretKey};
use serde::Deserialize;
use sha2::Sha256;
use std::io::{BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{self, Sender};
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::http::{length_in, read_head, write_head};
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::question::NamedKey;
use vault_key::sealed::random_bytes;

const TIME_OF_AN_APPROVAL: Duration = Duration::from_secs(600);
const MOST_SECONDS_BETWEEN_TWO_CLOCKS: u64 = 300;
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(2);
const NAME_OF_A_QUESTION: &str = "pleand-vault/approval/question/v1";
const NAME_OF_AN_ANSWER: &str = "pleand-vault/approval/answer/v1";
const BYTES_OF_AN_IV: usize = 12;

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Question {
    pub nonce: String,
    pub asked_at: String,
    pub program: String,
    pub key_minutes: u64,
    pub asked_minutes: u64,
    pub keys: Vec<NamedKey>,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QuestionOfALogin {
    pub nonce: String,
    pub asked_at: String,
    pub kind: String,
    pub page: String,
    pub minutes: u64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum StateOfAnApproval {
    Waits,
    Given(Vec<u8>),
    Refused,
    Ended,
}

#[derive(Clone, Debug)]
pub struct Approval {
    pub id: String,
    pub question: Vec<u8>,
    pub state: StateOfAnApproval,
    pub is_withdrawn: bool,
    pub answered_with: Option<Vec<u8>>,
    added_at: SystemTime,
}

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

enum Done {
    Answered(Reply, Duration),
    Held,
    Cut,
}

pub struct Received {
    pub request: Recorded,
    pub at: Instant,
    pub status: Option<u16>,
}

impl Received {
    pub fn line(&self) -> String {
        format!("{} {}", self.request.method, self.request.target)
    }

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

pub struct Kept {
    pub approvals: Vec<Approval>,
    pub received: Vec<Received>,
    pub device_is_ended: bool,
    pub does: Box<dyn FnMut(&Recorded) -> Doing + Send>,
    pub is_behind_by: Duration,
    clock: Box<dyn Fn() -> SystemTime + Send>,
    refused_at: Option<SystemTime>,
}

type Work = Box<dyn FnOnce(&mut Kept) + Send>;

pub struct ServerOfTheTests {
    pub port: u16,
    works: Sender<Work>,
}

struct Waiting {
    connection: TcpStream,
    reply: Option<Reply>,
    until: Instant,
}

#[derive(Deserialize)]
struct Asked {
    question: String,
}

fn bytes_opened(key: &[u8], sealed: &[u8], associated_data: &[u8]) -> Option<Vec<u8>> {
    let (iv, ciphertext) = sealed.split_at(BYTES_OF_AN_IV);
    let mut bytes = ciphertext.to_vec();
    let key = LessSafeKey::new(UnboundKey::new(&AES_256_GCM, key).unwrap());
    let nonce = Nonce::try_assume_unique_for_key(iv).unwrap();
    let opened = key
        .open_in_place(nonce, Aad::from(associated_data), &mut bytes)
        .ok()?;
    Some(opened.to_vec())
}

fn bytes_sealed(key: &[u8], plaintext: &[u8]) -> Vec<u8> {
    let iv = random_bytes::<BYTES_OF_AN_IV>().unwrap();
    let mut bytes = plaintext.to_vec();
    LessSafeKey::new(UnboundKey::new(&AES_256_GCM, key).unwrap())
        .seal_in_place_append_tag(Nonce::assume_unique_for_key(iv), Aad::from(b""), &mut bytes)
        .unwrap();
    [iv.as_slice(), &bytes].concat()
}

fn key_of_the_questions() -> Vec<u8> {
    URL_SAFE_NO_PAD
        .decode(asking_device().key_of_the_questions)
        .unwrap()
}

pub fn opened_for_the_device(question: &[u8], device: &str) -> Option<Vec<u8>> {
    let asked_by = [NAME_OF_A_QUESTION, &asking_device().person, device].join("\n");
    bytes_opened(&key_of_the_questions(), &question[1..], asked_by.as_bytes())
}

fn plaintext_in(bytes: &[u8]) -> Vec<u8> {
    assert_eq!(bytes[0], 1);
    opened_for_the_device(bytes, &asking_device().device).unwrap()
}

pub fn question_in(bytes: &[u8]) -> Question {
    serde_json::from_slice(&plaintext_in(bytes)).unwrap()
}

impl Approval {
    pub fn question(&self) -> Question {
        question_in(&self.question)
    }

    pub fn plaintext(&self) -> Vec<u8> {
        plaintext_in(&self.question)
    }

    pub fn question_of_a_login(&self) -> QuestionOfALogin {
        serde_json::from_slice(&self.plaintext()).unwrap()
    }

    pub fn names(&self) -> Vec<String> {
        if let Ok(of_a_login) = serde_json::from_slice::<QuestionOfALogin>(&self.plaintext()) {
            return vec![of_a_login.page];
        }
        self.question()
            .keys
            .into_iter()
            .map(|key| key.name)
            .collect()
    }

    pub fn answer_that_holds(&self, plaintext: &str) -> Vec<u8> {
        let ephemeral = SecretKey::from_slice(&random_bytes::<32>().unwrap()).unwrap();
        let own = STANDARD
            .decode(asking_device().encryption_public_key)
            .unwrap();
        let agreed = ephemeral.diffie_hellman(&PublicKey::from_sec1_bytes(&own).unwrap());
        let name = [
            NAME_OF_AN_ANSWER,
            &self.id,
            &URL_SAFE_NO_PAD.encode(digest(&SHA256, &self.question)),
        ]
        .join("\n");
        let mut key = [0_u8; 32];
        Hkdf::<Sha256>::new(
            Some(&key_of_the_questions()),
            agreed.raw_secret_bytes().as_slice(),
        )
        .expand(name.as_bytes(), &mut key)
        .unwrap();
        let peer = ephemeral.public_key().to_sec1_bytes();
        [
            &[1],
            peer.as_ref(),
            &bytes_sealed(&key, plaintext.as_bytes()),
        ]
        .concat()
    }

    fn waits_at(&self, now: SystemTime) -> bool {
        self.state == StateOfAnApproval::Waits && !self.has_ended_at(now)
    }

    fn has_ended_at(&self, now: SystemTime) -> bool {
        now.duration_since(self.added_at)
            .is_ok_and(|passed| passed >= TIME_OF_AN_APPROVAL)
    }
}

pub fn answer_from_a_vault(question: &Question, vault: &[KeyOfADevice]) -> String {
    let of = |asked: &NamedKey| -> Vec<&KeyOfADevice> {
        vault
            .iter()
            .filter(|key| key.name == asked.name && key.environment == asked.environment)
            .collect()
    };
    let not_given: Vec<String> = question
        .keys
        .iter()
        .filter_map(|asked| {
            let reason = match of(asked).len() {
                0 => "no-key",
                1 => return None,
                _more => "two-keys",
            };
            let environment = serde_json::to_string(&asked.environment).unwrap();
            Some(format!(
                r#"{{"name":"{}","environment":{environment},"reason":"{reason}"}}"#,
                asked.name
            ))
        })
        .collect();
    if !not_given.is_empty() {
        return format!(r#"{{"notGiven":[{}]}}"#, not_given.join(","));
    }
    let keys: Vec<&KeyOfADevice> = question.keys.iter().flat_map(of).collect();
    format!(r#"{{"keys":{}}}"#, serde_json::to_string(&keys).unwrap())
}

fn is_signed_by_the_asking_device(request: &Recorded, address: &str) -> bool {
    let text = [
        address,
        &request.method,
        &request.target,
        &request.header("vault-time"),
        &URL_SAFE_NO_PAD.encode(digest(&SHA256, &request.body)),
    ]
    .join("\n");
    let signature = URL_SAFE_NO_PAD
        .decode(request.header("vault-signature"))
        .unwrap();
    let device = asking_device();
    request.header("vault-person") == device.person
        && request.header("vault-device") == device.device
        && UnparsedPublicKey::new(
            &ECDSA_P256_SHA256_FIXED,
            public_key_that_checks_signatures(),
        )
        .verify(text.as_bytes(), &signature)
        .is_ok()
}

fn seconds_of(moment: SystemTime) -> u64 {
    moment
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

impl Kept {
    pub fn now(&self) -> SystemTime {
        (self.clock)() - self.is_behind_by
    }

    pub fn waiting(&mut self) -> Option<&mut Approval> {
        let now = self.now();
        self.approvals
            .iter_mut()
            .find(|approval| approval.waits_at(now))
    }

    pub fn refuse(&mut self) {
        self.waiting().unwrap().state = StateOfAnApproval::Refused;
        self.refused_at = Some(self.now());
    }

    pub fn forget_the_refusal(&mut self) {
        self.refused_at = None;
    }

    pub fn answer_with(&mut self, plaintext: &str) {
        let approval = self.waiting().unwrap();
        let answer = approval.answer_that_holds(plaintext);
        approval.answered_with = Some(answer.clone());
        approval.state = StateOfAnApproval::Given(answer);
    }

    pub fn lines(&self, method: &str) -> Vec<String> {
        self.received
            .iter()
            .filter(|received| received.request.method == method)
            .map(Received::line)
            .collect()
    }

    fn asked(&mut self, body: &[u8]) -> Reply {
        let asked: Asked = serde_json::from_slice(body).unwrap();
        let question = URL_SAFE_NO_PAD.decode(asked.question).unwrap();
        assert!((1..=4096).contains(&question.len()));
        let now = self.now();
        let is_soon_after_a_refusal = self.refused_at.is_some_and(|refused_at| {
            now.duration_since(refused_at)
                .is_ok_and(|passed| passed < TIME_OF_AN_APPROVAL)
        });
        if let Some(waiting) = self.waiting() {
            let id = waiting.id.clone();
            return Reply::of(409, &format!(r#"{{"reason":"another-state","id":"{id}"}}"#));
        }
        if self
            .approvals
            .iter()
            .any(|approval| approval.question == question)
        {
            return Reply::of(409, r#"{"reason":"another-state"}"#);
        }
        if is_soon_after_a_refusal {
            return Reply::of(429, r#"{"reason":"asked-too-often"}"#);
        }
        let id = format!("0b9f6d51-2f0c-4f43-9a53-{:012}", self.approvals.len());
        self.approvals.push(Approval {
            id: id.clone(),
            question,
            state: StateOfAnApproval::Waits,
            is_withdrawn: false,
            answered_with: None,
            added_at: now,
        });
        Reply::of(
            201,
            &format!(r#"{{"id":"{id}","endsAt":"2100-01-01T00:00:00Z"}}"#),
        )
    }

    fn told_of(&self, id: &str) -> Reply {
        let now = self.now();
        let Some(approval) = self.approvals.iter().find(|approval| approval.id == id) else {
            return Reply::of(404, r#"{"reason":"not-found"}"#);
        };
        let (state, answer) = match &approval.state {
            StateOfAnApproval::Refused => ("refused", String::from("null")),
            StateOfAnApproval::Waits if !approval.has_ended_at(now) => {
                ("waits", String::from("null"))
            }
            StateOfAnApproval::Given(answer) if !approval.has_ended_at(now) => {
                ("given", format!(r#""{}""#, URL_SAFE_NO_PAD.encode(answer)))
            }
            StateOfAnApproval::Waits | StateOfAnApproval::Given(_) | StateOfAnApproval::Ended => {
                ("ended", String::from("null"))
            }
        };
        Reply::of(200, &format!(r#"{{"state":"{state}","answer":{answer}}}"#))
    }

    fn withdrawn(&mut self, id: &str) -> Reply {
        for approval in &mut self.approvals {
            if approval.id == id {
                approval.is_withdrawn = true;
                approval.state = StateOfAnApproval::Ended;
            }
        }
        Reply::of(200, "")
    }

    fn reply_to(&mut self, request: &Recorded, address: &str) -> Reply {
        let now = seconds_of(self.now());
        let time: u64 = request.header("vault-time").parse().unwrap();
        if self.device_is_ended
            || time.abs_diff(now) > MOST_SECONDS_BETWEEN_TWO_CLOCKS
            || !is_signed_by_the_asking_device(request, address)
        {
            return Reply::of(
                401,
                &format!(r#"{{"reason":"not-recognized","time":{now}}}"#),
            );
        }
        let id = request.target.strip_prefix("/api/approvals/");
        match (request.method.as_str(), id) {
            ("POST", None) if request.target == "/api/approvals" => self.asked(&request.body),
            ("GET", Some(id)) => self.told_of(id),
            ("DELETE", Some(id)) => self.withdrawn(id),
            _another_request => Reply::of(404, r#"{"reason":"not-found"}"#),
        }
    }

    fn done(&mut self, request: Recorded, address: &str) -> Done {
        let done = match (self.does)(&request) {
            Doing::NotReached => return Done::Cut,
            Doing::AsAlways => Done::Answered(self.reply_to(&request, address), Duration::ZERO),
            Doing::Instead(reply) => Done::Answered(reply, Duration::ZERO),
            Doing::InsteadAfter(after, reply) => Done::Answered(reply, after),
            Doing::AnsweredAfter(after) => Done::Answered(self.reply_to(&request, address), after),
            Doing::Held => Done::Held,
            Doing::DoneAndHeld => {
                self.reply_to(&request, address);
                Done::Held
            }
            Doing::DoneAndCut => {
                self.reply_to(&request, address);
                Done::Cut
            }
        };
        self.received.push(Received {
            request,
            at: Instant::now(),
            status: match &done {
                Done::Answered(reply, _) => Some(reply.status),
                Done::Held | Done::Cut => None,
            },
        });
        done
    }
}

fn request_of(connection: &TcpStream) -> Option<Recorded> {
    let mut reader = BufReader::new(connection.try_clone().unwrap());
    let head = read_head(&mut reader).ok()?;
    let length = length_in(&head.headers).unwrap().unwrap_or(0);
    let mut body = Vec::new();
    reader.take(length).read_to_end(&mut body).ok()?;
    Some(Recorded {
        method: head.method,
        target: head.target,
        headers: head.headers,
        body,
    })
}

fn write_the_reply(connection: &mut TcpStream, reply: &Reply) {
    let body = reply.parts.concat();
    let mut headers = reply.headers.clone();
    headers.push((String::from("connection"), String::from("close")));
    headers.push((String::from("content-length"), body.len().to_string()));
    let first_line = format!("HTTP/1.1 {} OK", reply.status);
    if write_head(connection, &first_line, &headers).is_ok() {
        connection.write_all(&body).unwrap_or_default();
    }
}

fn serve(listener: &TcpListener, kept: &mut Kept, works: &mpsc::Receiver<Work>) {
    let address = format!("http://{}", listener.local_addr().unwrap());
    let mut waiting: Vec<Waiting> = Vec::new();
    loop {
        match works.recv_timeout(PAUSE_BETWEEN_LOOKS) {
            Ok(work) => work(kept),
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(mpsc::RecvTimeoutError::Disconnected) => return,
        }
        while let Ok((connection, _)) = listener.accept() {
            connection.set_nonblocking(false).unwrap();
            connection
                .set_read_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            if let Some(request) = request_of(&connection) {
                let (reply, after) = match kept.done(request, &address) {
                    Done::Answered(reply, after) => (Some(reply), after),
                    Done::Held => (None, Duration::ZERO),
                    Done::Cut => continue,
                };
                waiting.push(Waiting {
                    connection,
                    reply,
                    until: Instant::now() + after,
                });
            }
        }
        waiting.retain_mut(|waiting| {
            let is_due = Instant::now() >= waiting.until;
            match &waiting.reply {
                Some(reply) if is_due => {
                    write_the_reply(&mut waiting.connection, reply);
                    false
                }
                Some(_) | None => true,
            }
        });
    }
}

impl ServerOfTheTests {
    pub fn with_the_clock(clock: impl Fn() -> SystemTime + Send + 'static) -> Self {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        listener.set_nonblocking(true).unwrap();
        let port = listener.local_addr().unwrap().port();
        let (works, to_do) = mpsc::channel();
        thread::spawn(move || {
            let mut kept = Kept {
                approvals: Vec::new(),
                received: Vec::new(),
                device_is_ended: false,
                does: Box::new(|_request| Doing::AsAlways),
                is_behind_by: Duration::ZERO,
                clock: Box::new(clock),
                refused_at: None,
            };
            serve(&listener, &mut kept, &to_do);
        });
        Self { port, works }
    }

    pub fn address(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }

    pub fn with<Found: Send + 'static>(
        &self,
        work: impl FnOnce(&mut Kept) -> Found + Send + 'static,
    ) -> Found {
        let (found, finding) = mpsc::channel();
        self.works
            .send(Box::new(move |kept| found.send(work(kept)).unwrap()))
            .unwrap();
        finding.recv().unwrap()
    }

    pub fn does(&self, does: impl FnMut(&Recorded) -> Doing + Send + 'static) {
        self.with(move |kept| kept.does = Box::new(does));
    }

    pub fn names_that_wait(&self) -> Vec<String> {
        self.with(|kept| {
            kept.waiting()
                .map_or_else(Vec::new, |approval| approval.names())
        })
    }

    pub fn until_an_approval_of(&self, names: &[&str]) {
        when(|| self.names_that_wait() == names);
    }

    pub fn answer_from_the(&self, vault: Vec<KeyOfADevice>) {
        self.with(move |kept| {
            let question = kept.waiting().unwrap().question();
            kept.answer_with(&answer_from_a_vault(&question, &vault));
        });
    }

    pub fn requests(&self) -> Vec<String> {
        self.with(|kept| kept.received.iter().map(Received::line).collect())
    }

    pub fn count_of(&self, method: &'static str) -> usize {
        self.with(move |kept| kept.lines(method).len())
    }

    pub fn names_of_each_question(&self) -> Vec<Vec<String>> {
        self.with(|kept| kept.approvals.iter().map(Approval::names).collect())
    }
}
