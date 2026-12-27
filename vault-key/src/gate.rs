use crate::http::{self, read_head, write_an_answer_of_its_own, write_head};
use crate::keys::Key;
use crate::parts::Parts;
use crate::policy::{self, Forward, Outgoing, Refusal, Run};
use crate::sender::{self, Answer, Length};
use crate::sigv4;
use std::fmt;
use std::io::{self, BufReader, Read, Write};
use std::net::TcpStream;
use std::sync::mpsc::{Receiver, SendError, Sender, TryRecvError};
use std::time::SystemTime;

const STATUS_WITHOUT_THE_SERVICE: u16 = 502;
const STATUS_OF_A_BAD_REQUEST: u16 = 400;
const STATUS_OF_A_FULL_KEY: u16 = 429;
const HEADERS_THAT_THE_GATE_WRITES: [&str; 4] = [
    "connection",
    "content-length",
    "keep-alive",
    "transfer-encoding",
];

#[derive(Debug)]
pub enum Failure {
    ConnectionNotSet(io::Error),
    NotARequest(http::Failure),
    BodyNotRead(io::Error),
    BodyCutShort,
    NotSigned(sigv4::Failure),
    NotSentOn(sender::Failure),
    AnswerNotWritten(http::Failure),
    BodyNotCopied(io::Error),
    KeyNotTold(SendError<Change>),
    RequestNotCounted(SendError<()>),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ConnectionNotSet(cause) => {
                write!(formatter, "연결을 준비하지 못했습니다: {cause}")
            }
            Self::NotARequest(cause) => write!(formatter, "요청을 읽지 못했습니다: {cause}"),
            Self::BodyNotRead(cause) => write!(formatter, "요청의 본문을 읽지 못했습니다: {cause}"),
            Self::BodyCutShort => formatter.write_str("요청의 본문이 다 오기 전에 끊겼습니다"),
            Self::NotSigned(cause) => write!(formatter, "요청에 서명하지 못했습니다: {cause}"),
            Self::NotSentOn(cause) => write!(formatter, "{cause}"),
            Self::AnswerNotWritten(cause) => {
                write!(formatter, "응답을 돌려주지 못했습니다: {cause}")
            }
            Self::BodyNotCopied(cause) => {
                write!(formatter, "응답의 본문을 돌려주지 못했습니다: {cause}")
            }
            Self::KeyNotTold(cause) => {
                write!(
                    formatter,
                    "답을 받은 키를 실행에 알리지 못했습니다: {cause}"
                )
            }
            Self::RequestNotCounted(cause) => {
                write!(formatter, "요청을 실행의 수에 넣지 못했습니다: {cause}")
            }
        }
    }
}

pub struct Change {
    pub full: Vec<usize>,
    pub answered: usize,
}

impl Change {
    #[must_use]
    pub fn current_after(&self, current: usize) -> usize {
        if self.full.contains(&current) {
            self.answered
        } else {
            current
        }
    }
}

pub struct Served {
    pub run: Run,
    pub until: Option<SystemTime>,
    pub approved_until: Option<SystemTime>,
    pub requests_sent_on: Sender<()>,
    pub changes_of_the_current: Sender<Change>,
    pub stop: Receiver<()>,
    pub connections_to_the_service: Sender<TcpStream>,
}

enum Tried {
    Answered { change: Change, answer: Answer },
    Full(Answer),
    Closed,
}

#[must_use]
pub fn is_told_to_stop(stop: &Receiver<()>) -> bool {
    match stop.try_recv() {
        Ok(()) | Err(TryRecvError::Disconnected) => true,
        Err(TryRecvError::Empty) => false,
    }
}

fn is_closed(served: &Served, parts: &Parts) -> bool {
    has_passed(served.until, parts) || is_told_to_stop(&served.stop)
}

fn has_an_approval_that_ended(served: &Served, parts: &Parts) -> bool {
    has_passed(served.approved_until, parts)
}

fn has_passed(until: Option<SystemTime>, parts: &Parts) -> bool {
    until.is_some_and(|until| (parts.clock)() >= until)
}

fn refuse(connection: &mut TcpStream, refusal: Refusal) -> Result<(), Failure> {
    write_an_answer_of_its_own(connection, refusal.status(), refusal.text())
        .map_err(Failure::AnswerNotWritten)
}

fn say_that_the_service_gave_no_answer(
    connection: &mut TcpStream,
    failure: Failure,
) -> Result<(), Failure> {
    let text = format!("서비스의 응답을 받지 못했습니다. {failure}\n");
    write_an_answer_of_its_own(connection, STATUS_WITHOUT_THE_SERVICE, &text)
        .map_err(Failure::AnswerNotWritten)?;
    Err(failure)
}

fn body_of(reader: &mut impl Read, length: u64) -> Result<Vec<u8>, Failure> {
    let mut body = Vec::new();
    reader
        .take(length)
        .read_to_end(&mut body)
        .map_err(Failure::BodyNotRead)?;
    if u64::try_from(body.len()).ok() == Some(length) {
        Ok(body)
    } else {
        Err(Failure::BodyCutShort)
    }
}

fn give_back(connection: &mut TcpStream, mut answer: Answer) -> Result<(), Failure> {
    let mut headers: Vec<(String, String)> = answer
        .headers
        .iter()
        .filter(|(name, _)| {
            let is_the_length_of_no_body =
                answer.length == Length::NoBody && name == "content-length";
            is_the_length_of_no_body || !HEADERS_THAT_THE_GATE_WRITES.contains(&name.as_str())
        })
        .cloned()
        .collect();
    headers.push((String::from("connection"), String::from("close")));
    match answer.length {
        Length::NoBody => {}
        Length::Known(length) => {
            headers.push((String::from("content-length"), length.to_string()));
        }
        Length::UntilTheEnd => {
            headers.push((String::from("transfer-encoding"), String::from("chunked")));
        }
    }
    write_head(
        connection,
        &format!("HTTP/1.1 {} -", answer.status),
        &headers,
    )
    .map_err(Failure::AnswerNotWritten)?;
    match answer.length {
        Length::NoBody => connection.flush().map_err(Failure::BodyNotCopied),
        Length::Known(_) => {
            io::copy(&mut answer.body, connection).map_err(Failure::BodyNotCopied)?;
            connection.flush().map_err(Failure::BodyNotCopied)
        }
        Length::UntilTheEnd => {
            http::copy_in_chunks(&mut answer.body, connection).map_err(Failure::AnswerNotWritten)
        }
    }
}

fn tried_with_the_keys(
    forward: &Forward,
    served: &Served,
    parts: &Parts,
) -> Result<Tried, Failure> {
    let connected_with = |key: &Key| {
        let outgoing =
            policy::outgoing(forward, key, (parts.clock)()).map_err(Failure::NotSigned)?;
        let connection = sender::connection_to(
            &outgoing.host,
            &served.stop,
            &served.connections_to_the_service,
        )
        .map_err(Failure::NotSentOn)?;
        Ok((outgoing, connection))
    };
    let sent_on = |(outgoing, connection): (Outgoing, TcpStream)| {
        parts
            .sender
            .send(&outgoing, connection)
            .map_err(Failure::NotSentOn)
    };
    let (mut index, key) = served.run.current_key();
    let mut full = Vec::new();
    let connected = connected_with(key)?;
    served
        .requests_sent_on
        .send(())
        .map_err(Failure::RequestNotCounted)?;
    let mut answer = sent_on(connected)?;
    for (later, key) in served.run.keys_after(index) {
        if answer.status != STATUS_OF_A_FULL_KEY {
            break;
        }
        if is_closed(served, parts) {
            return Ok(Tried::Closed);
        }
        if has_an_approval_that_ended(served, parts) {
            return Ok(Tried::Full(answer));
        }
        full.push(index);
        answer = connected_with(key).and_then(sent_on)?;
        index = later;
    }
    if answer.status == STATUS_OF_A_FULL_KEY {
        Ok(Tried::Full(answer))
    } else {
        let change = Change {
            full,
            answered: index,
        };
        Ok(Tried::Answered { change, answer })
    }
}

fn tell_the_key_of_the_answer(served: &Served, change: Change) -> Result<(), Failure> {
    if change.full.is_empty() {
        return Ok(());
    }
    served
        .changes_of_the_current
        .send(change)
        .map_err(Failure::KeyNotTold)
}

pub fn answer_a_connection(
    mut connection: TcpStream,
    served: &Served,
    parts: &Parts,
) -> Result<(), Failure> {
    connection
        .set_nonblocking(false)
        .map_err(Failure::ConnectionNotSet)?;
    let mut reader = BufReader::new(connection.try_clone().map_err(Failure::ConnectionNotSet)?);
    let head = match read_head(&mut reader) {
        Ok(head) => head,
        Err(failure) => {
            write_an_answer_of_its_own(
                &mut connection,
                STATUS_OF_A_BAD_REQUEST,
                "HTTP 요청으로 읽지 못했습니다.\n",
            )
            .map_err(Failure::AnswerNotWritten)?;
            return Err(Failure::NotARequest(failure));
        }
    };
    if is_closed(served, parts) || has_an_approval_that_ended(served, parts) {
        return refuse(&mut connection, Refusal::KeysClosed);
    }
    let mut forward = match policy::judge(&head, &served.run) {
        Ok(forward) => forward,
        Err(refusal) => return refuse(&mut connection, refusal),
    };
    forward.body = body_of(&mut reader, forward.length)?;
    if has_an_approval_that_ended(served, parts) {
        return refuse(&mut connection, Refusal::KeysClosed);
    }
    match tried_with_the_keys(&forward, served, parts) {
        Ok(Tried::Answered { change, answer }) => {
            let told = tell_the_key_of_the_answer(served, change);
            give_back(&mut connection, answer)?;
            told
        }
        Ok(Tried::Full(answer)) => give_back(&mut connection, answer),
        Ok(Tried::Closed) => refuse(&mut connection, Refusal::KeysClosed),
        Err(failure) => say_that_the_service_gave_no_answer(&mut connection, failure),
    }
}
