use crate::http::{self, length_in, read_head_of_an_answer, values_of, BodyInChunks};
use crate::policy::Outgoing;
use rustls::pki_types::{CertificateDer, InvalidDnsNameError, ServerName};
use rustls::{ClientConfig, ClientConnection, RootCertStore, StreamOwned};
use std::fmt;
use std::io::{self, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::num::ParseIntError;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, SendError, TryRecvError};
use std::thread;
use std::time::Duration;

pub const PORT_OF_HTTPS: u16 = 443;
const PAUSE_BETWEEN_LOOKS_AT_THE_STOP: Duration = Duration::from_millis(20);

#[derive(Debug)]
pub enum Failure {
    NoProtocolVersions(rustls::Error),
    RootNotTaken(rustls::Error),
    PortNotANumber(ParseIntError),
    NotConnected(io::Error),
    ConnectingNotStarted(io::Error),
    ConnectingStopped,
    GivenUp,
    NotKept(io::Error),
    NotTold(SendError<TcpStream>),
    NotAName(InvalidDnsNameError),
    NoSession(rustls::Error),
    NotSent(http::Failure),
    NoAnswer(http::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoProtocolVersions(cause) => {
                write!(formatter, "TLS 버전을 고르지 못했습니다: {cause}")
            }
            Self::RootNotTaken(cause) => {
                write!(formatter, "루트 인증서를 쓰지 못했습니다: {cause}")
            }
            Self::PortNotANumber(cause) => {
                write!(formatter, "키 주소의 포트가 숫자가 아닙니다: {cause}")
            }
            Self::NotConnected(cause) => write!(formatter, "서비스에 연결하지 못했습니다: {cause}"),
            Self::ConnectingNotStarted(cause) => {
                write!(
                    formatter,
                    "서비스에 연결할 스레드를 시작하지 못했습니다: {cause}"
                )
            }
            Self::ConnectingStopped => formatter.write_str("서비스에 연결하던 스레드가 멈췄습니다"),
            Self::GivenUp => formatter.write_str("키가 닫혀 서비스에 연결하기를 그만두었습니다"),
            Self::NotKept(cause) => {
                write!(
                    formatter,
                    "서비스와의 연결을 끊을 수 있게 두지 못했습니다: {cause}"
                )
            }
            Self::NotTold(_) => {
                formatter.write_str("실행이 끝나 서비스와의 연결을 열지 않았습니다")
            }
            Self::NotAName(cause) => {
                write!(formatter, "키 주소의 호스트가 이름이 아닙니다: {cause}")
            }
            Self::NoSession(cause) => write!(formatter, "TLS 연결을 열지 못했습니다: {cause}"),
            Self::NotSent(cause) => write!(formatter, "서비스에 요청을 보내지 못했습니다: {cause}"),
            Self::NoAnswer(cause) => write!(formatter, "서비스의 응답을 읽지 못했습니다: {cause}"),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Length {
    NoBody,
    Known(u64),
    UntilTheEnd,
}

pub struct Answer {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub length: Length,
    pub body: Box<dyn Read + Send>,
}

#[derive(Clone)]
pub struct Sender {
    config: ClientConfig,
}

fn config_with(roots: RootCertStore) -> Result<ClientConfig, Failure> {
    let provider = rustls::crypto::aws_lc_rs::default_provider();
    Ok(ClientConfig::builder_with_provider(provider.into())
        .with_safe_default_protocol_versions()
        .map_err(Failure::NoProtocolVersions)?
        .with_root_certificates(roots)
        .with_no_client_auth())
}

fn name_and_port_of(host: &str) -> Result<(String, Option<u16>), Failure> {
    let (name, port) = match host.rsplit_once(':') {
        Some((name, port)) if !port.contains(']') => {
            (name, Some(port.parse().map_err(Failure::PortNotANumber)?))
        }
        Some(_) | None => (host, None),
    };
    let without_brackets = name.trim_start_matches('[').trim_end_matches(']');
    Ok((without_brackets.to_owned(), port))
}

pub fn addresses_of((host, port_of_the_scheme): (&str, u16)) -> Result<Vec<SocketAddr>, Failure> {
    let (name, port) = name_and_port_of(host)?;
    (name.as_str(), port.unwrap_or(port_of_the_scheme))
        .to_socket_addrs()
        .map(Iterator::collect)
        .map_err(Failure::NotConnected)
}

fn is_told_to_stop(stop: &Receiver<()>) -> bool {
    match stop.try_recv() {
        Ok(()) | Err(TryRecvError::Disconnected) => true,
        Err(TryRecvError::Empty) => false,
    }
}

pub fn connection_to(
    host: &str,
    stop: &Receiver<()>,
    connections: &mpsc::Sender<TcpStream>,
) -> Result<TcpStream, Failure> {
    let (name, port) = name_and_port_of(host)?;
    let port = port.unwrap_or(PORT_OF_HTTPS);
    let (made, connection) = mpsc::channel();
    thread::Builder::new()
        .spawn(move || made.send(TcpStream::connect((name.as_str(), port))))
        .map_err(Failure::ConnectingNotStarted)?;
    let connection = loop {
        match connection.recv_timeout(PAUSE_BETWEEN_LOOKS_AT_THE_STOP) {
            Ok(connected) => break connected.map_err(Failure::NotConnected)?,
            Err(RecvTimeoutError::Timeout) if is_told_to_stop(stop) => {
                return Err(Failure::GivenUp)
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return Err(Failure::ConnectingStopped),
        }
    };
    let to_cut = connection.try_clone().map_err(Failure::NotKept)?;
    connections.send(to_cut).map_err(Failure::NotTold)?;
    Ok(connection)
}

fn has_no_body(method: &str, status: u16) -> bool {
    method.eq_ignore_ascii_case("HEAD") || matches!(status, 100..=199 | 204 | 304)
}

fn is_in_chunks(headers: &[(String, String)]) -> bool {
    values_of(headers, "transfer-encoding")
        .iter()
        .any(|encoding| encoding.to_ascii_lowercase().contains("chunked"))
}

fn write_the_request(stream: &mut impl Write, outgoing: &Outgoing) -> Result<(), http::Failure> {
    let mut headers = vec![(String::from("host"), outgoing.host.clone())];
    headers.extend(outgoing.headers.iter().cloned());
    headers.push((
        String::from("content-length"),
        outgoing.body.len().to_string(),
    ));
    headers.push((String::from("connection"), String::from("close")));
    let first_line = format!("{} {} HTTP/1.1", outgoing.method, outgoing.target);
    http::write_head(stream, &first_line, &headers)?;
    stream
        .write_all(&outgoing.body)
        .map_err(http::Failure::NotWritten)?;
    stream.flush().map_err(http::Failure::NotWritten)
}

fn answer_from(
    mut reader: BufReader<impl Read + Send + 'static>,
    method: &str,
) -> Result<Answer, http::Failure> {
    let mut head = read_head_of_an_answer(&mut reader)?;
    while matches!(head.status, 100 | 102..=199) {
        head = read_head_of_an_answer(&mut reader)?;
    }
    let length = length_in(&head.headers)?;
    let (length, body): (Length, Box<dyn Read + Send>) = if has_no_body(method, head.status) {
        (Length::NoBody, Box::new(io::empty()))
    } else if is_in_chunks(&head.headers) {
        (Length::UntilTheEnd, Box::new(BodyInChunks::new(reader)))
    } else if let Some(length) = length {
        (Length::Known(length), Box::new(reader.take(length)))
    } else {
        (Length::UntilTheEnd, Box::new(reader))
    };
    Ok(Answer {
        status: head.status,
        headers: head.headers,
        length,
        body,
    })
}

fn answer_on(
    mut stream: impl Read + Write + Send + 'static,
    outgoing: &Outgoing,
) -> Result<Answer, Failure> {
    write_the_request(&mut stream, outgoing).map_err(Failure::NotSent)?;
    answer_from(BufReader::new(stream), &outgoing.method).map_err(Failure::NoAnswer)
}

pub fn send_in_the_clear(outgoing: &Outgoing, connection: TcpStream) -> Result<Answer, Failure> {
    answer_on(connection, outgoing)
}

impl Sender {
    pub fn of_the_web() -> Result<Self, Failure> {
        let roots = RootCertStore::from_iter(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
        Ok(Self {
            config: config_with(roots)?,
        })
    }

    pub fn with_roots(certificates: Vec<CertificateDer<'static>>) -> Result<Self, Failure> {
        let mut roots = RootCertStore::empty();
        for certificate in certificates {
            roots.add(certificate).map_err(Failure::RootNotTaken)?;
        }
        Ok(Self {
            config: config_with(roots)?,
        })
    }

    pub fn send(&self, outgoing: &Outgoing, connection: TcpStream) -> Result<Answer, Failure> {
        let (name, _port) = name_and_port_of(&outgoing.host)?;
        let server = ServerName::try_from(name).map_err(Failure::NotAName)?;
        let session = ClientConnection::new(self.config.clone().into(), server)
            .map_err(Failure::NoSession)?;
        answer_on(StreamOwned::new(session, connection), outgoing)
    }
}
