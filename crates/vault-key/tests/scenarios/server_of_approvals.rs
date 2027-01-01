#![cfg(test)]

use crate::asking_device::{asking_device, public_key_that_checks_signatures, AskingDevice};
use crate::offers_at_the_server::OfferAtTheServer;
use crate::permissions_that_are_kept::Permission;
use crate::process_of_the_keys::when;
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
use std::mem;
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{self, Sender};
use std::thread;
use std::time::{Duration, Instant, SystemTime};
use vault_key::http::{length_in, read_head, values_of, write_head};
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
    #[serde(default)]
    pub takes_opens_for: bool,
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
    pub added_at: SystemTime,
    pub asked_by: AskingDevice,
}

#[derive(Debug)]
pub struct Recorded {
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Recorded {
    pub fn header(&self, name: &str) -> String {
        values_of(&self.headers, name).join(",")
    }
}

#[derive(Clone)]
pub struct Reply {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub parts: Vec<Vec<u8>>,
    pub pause: Duration,
}

impl Reply {
    pub fn of(status: u16, body: &str) -> Self {
        Self {
            status,
            headers: Vec::new(),
            parts: vec![body.as_bytes().to_vec()],
            pause: Duration::ZERO,
        }
    }
}

pub struct Done {
    pub reply: Option<Reply>,
    pub after: Duration,
    pub keeps_the_connection: bool,
}

type Does = Box<dyn FnMut(&mut Kept, &Recorded, &str) -> Option<Done> + Send>;

pub struct Received {
    pub request: Recorded,
    pub at: Instant,
    pub status: Option<u16>,
}

impl Received {
    pub fn line(&self) -> String {
        format!("{} {}", self.request.method, self.request.target)
    }
}

pub struct Kept {
    pub approvals: Vec<Approval>,
    pub received: Vec<Received>,
    pub device_is_ended: bool,
    pub does: Does,
    pub is_behind_by: Duration,
    clock: Box<dyn Fn() -> SystemTime + Send>,
    pub refused_at: Option<SystemTime>,
    pub device: AskingDevice,
    pub allowed: Vec<Permission>,
    pub offers: Vec<OfferAtTheServer>,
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
pub struct Asked {
    pub question: String,
}

pub fn bytes_opened(key: &[u8], sealed: &[u8], associated_data: &[u8]) -> Option<Vec<u8>> {
    let (iv, ciphertext) = sealed.split_at(BYTES_OF_AN_IV);
    let mut bytes = ciphertext.to_vec();
    let key = LessSafeKey::new(UnboundKey::new(&AES_256_GCM, key).unwrap());
    let nonce = Nonce::try_assume_unique_for_key(iv).unwrap();
    let opened = key
        .open_in_place(nonce, Aad::from(associated_data), &mut bytes)
        .ok()?;
    Some(opened.to_vec())
}

pub fn bytes_sealed(key: &[u8], plaintext: &[u8], associated_data: &[u8]) -> Vec<u8> {
    let iv = random_bytes::<BYTES_OF_AN_IV>().unwrap();
    let mut bytes = plaintext.to_vec();
    LessSafeKey::new(UnboundKey::new(&AES_256_GCM, key).unwrap())
        .seal_in_place_append_tag(
            Nonce::assume_unique_for_key(iv),
            Aad::from(associated_data),
            &mut bytes,
        )
        .unwrap();
    [iv.as_slice(), &bytes].concat()
}

pub fn new_pair() -> (SecretKey, Vec<u8>) {
    let own = SecretKey::from_slice(&random_bytes::<32>().unwrap()).unwrap();
    let public_key = own.public_key().to_sec1_bytes().to_vec();
    (own, public_key)
}

pub fn key_agreed_with(
    public_key: &[u8],
    own: &SecretKey,
    (salt, name): (&[u8], &str),
) -> [u8; 32] {
    let agreed = own.diffie_hellman(&PublicKey::from_sec1_bytes(public_key).unwrap());
    let mut key = [0_u8; 32];
    Hkdf::<Sha256>::new(Some(salt), agreed.raw_secret_bytes().as_slice())
        .expand(name.as_bytes(), &mut key)
        .unwrap();
    key
}

impl AskingDevice {
    pub fn bytes_of_the_key_of_the_questions(&self) -> Vec<u8> {
        URL_SAFE_NO_PAD.decode(&self.key_of_the_questions).unwrap()
    }

    pub fn opened(&self, question: &[u8]) -> Option<Vec<u8>> {
        let asked_by = [NAME_OF_A_QUESTION, &self.person, &self.device].join("\n");
        bytes_opened(
            &self.bytes_of_the_key_of_the_questions(),
            &question[1..],
            asked_by.as_bytes(),
        )
    }

    pub fn plaintext_in(&self, question: &[u8]) -> Vec<u8> {
        assert_eq!(question[0], 1);
        self.opened(question).unwrap()
    }
}

impl Approval {
    pub fn question(&self) -> Question {
        serde_json::from_slice(&self.plaintext()).unwrap()
    }

    pub fn plaintext(&self) -> Vec<u8> {
        self.asked_by.plaintext_in(&self.question)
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
        let (ephemeral, peer) = new_pair();
        let asking = STANDARD
            .decode(&self.asked_by.encryption_public_key)
            .unwrap();
        let name = [
            NAME_OF_AN_ANSWER,
            &self.id,
            &URL_SAFE_NO_PAD.encode(digest(&SHA256, &self.question)),
        ]
        .join("\n");
        let salt = self.asked_by.bytes_of_the_key_of_the_questions();
        let key = key_agreed_with(&asking, &ephemeral, (&salt, &name));
        [
            &[1],
            peer.as_slice(),
            &bytes_sealed(&key, plaintext.as_bytes(), b""),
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

fn is_signed_by(device: &AskingDevice, request: &Recorded, address: &str) -> bool {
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
            asked_by: self.device.clone(),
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

    pub fn reply_to(&mut self, request: &Recorded, address: &str) -> Reply {
        let now = seconds_of(self.now());
        let time: u64 = request.header("vault-time").parse().unwrap();
        if self.device_is_ended
            || time.abs_diff(now) > MOST_SECONDS_BETWEEN_TWO_CLOCKS
            || !is_signed_by(&self.device, request, address)
        {
            return Reply::of(
                401,
                &format!(r#"{{"reason":"not-recognized","time":{now}}}"#),
            );
        }
        let reply = self
            .reply_about_the_permissions(request)
            .or_else(|| self.reply_about_the_offers(request));
        if let Some(reply) = reply {
            return reply;
        }
        let id = request.target.strip_prefix("/api/approvals/");
        match (request.method.as_str(), id) {
            ("POST", None) if request.target == "/api/approvals" => self.asked(&request.body),
            ("GET", Some(id)) => self.told_of(id),
            ("DELETE", Some(id)) => self.withdrawn(id),
            _another_request => Reply::of(404, r#"{"reason":"not-found"}"#),
        }
    }

    fn done(&mut self, request: Recorded, address: &str) -> Option<Done> {
        let mut does = mem::replace(&mut self.does, answers_as_always());
        let done = does(self, &request, address);
        self.does = does;
        let done = done?;
        self.received.push(Received {
            request,
            at: Instant::now(),
            status: done.reply.as_ref().map(|reply| reply.status),
        });
        Some(done)
    }
}

fn answers_as_always() -> Does {
    Box::new(|kept, request, address| {
        Some(Done {
            reply: Some(kept.reply_to(request, address)),
            after: Duration::ZERO,
            keeps_the_connection: true,
        })
    })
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
    let length = reply.parts.iter().map(Vec::len).sum::<usize>();
    let mut headers = reply.headers.clone();
    headers.push((String::from("connection"), String::from("close")));
    if length_in(&headers).unwrap().is_none() {
        headers.push((String::from("content-length"), length.to_string()));
    }
    let first_line = format!("HTTP/1.1 {} OK", reply.status);
    if write_head(connection, &first_line, &headers).is_ok() {
        for part in &reply.parts {
            connection.write_all(part).unwrap_or_default();
            thread::sleep(reply.pause);
        }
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
                let done = kept.done(request, &address);
                waiting.extend(
                    done.filter(|done| done.keeps_the_connection)
                        .map(|done| Waiting {
                            connection,
                            reply: done.reply,
                            until: Instant::now() + done.after,
                        }),
                );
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
        Self::for_the(asking_device(), clock)
    }

    pub fn for_the(device: AskingDevice, clock: impl Fn() -> SystemTime + Send + 'static) -> Self {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        listener.set_nonblocking(true).unwrap();
        let port = listener.local_addr().unwrap().port();
        let (works, to_do) = mpsc::channel();
        thread::spawn(move || {
            let mut kept = Kept {
                approvals: Vec::new(),
                received: Vec::new(),
                device_is_ended: false,
                does: answers_as_always(),
                is_behind_by: Duration::ZERO,
                clock: Box::new(clock),
                refused_at: None,
                device,
                allowed: Vec::new(),
                offers: Vec::new(),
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
}
