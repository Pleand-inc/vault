use crate::build::{Build, Roots};
use crate::manifest::{self, Asset, Sum};
use crate::proxy::ProxyOfTheEnvironment;
use rustls::crypto::aws_lc_rs;
use std::fmt;
use std::fs::File;
use std::io::{self, Read, Write};
use std::time::{Duration, Instant};
use ureq::config::AutoHeaderValue;
use ureq::http::{HeaderMap, HeaderValue, Uri};
use ureq::tls::{Certificate, RootCerts, TlsConfig};
use ureq::{Agent, BodyReader, Proxy};

const LONGEST_CONNECTING: Duration = Duration::from_secs(10);
const LONGEST_WAIT_FOR_THE_HEAD: Duration = Duration::from_secs(20);
const SHORTEST_TIME: Duration = Duration::from_millis(1);
const PORT_OF_HTTPS: u16 = 443;
const BYTES_AT_ONCE: usize = 64 << 10;

pub type Header = (&'static str, String);

#[derive(Debug)]
pub enum Failure {
    NotAnAddress(String),
    NoAnswer(String),
    NotConnected(String, Box<ureq::Error>),
    BrokeOff(String, io::Error),
    TooLarge(String, usize),
    LargerThanSigned(String),
    NotStored(String, io::Error),
    AnotherFile(manifest::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotAnAddress(text) => {
                write!(formatter, "올바른 주소가 아닙니다: {text:?}")
            }
            Self::NoAnswer(host) => {
                write!(formatter, "{host} 에서 응답이 없습니다 (시간 초과)")
            }
            Self::NotConnected(host, cause) => {
                write!(formatter, "{host} 에 연결하지 못했습니다: {cause}")
            }
            Self::BrokeOff(name, cause) => {
                write!(formatter, "{name} 을 받다가 끊겼습니다: {cause}")
            }
            Self::TooLarge(name, limit) => {
                write!(formatter, "{name} 이 너무 큽니다 ({limit}바이트 초과)")
            }
            Self::LargerThanSigned(name) => write!(
                formatter,
                "{name} 을 받다가 끊겼습니다: {name} 이 서명된 매니페스트의 크기보다 큽니다"
            ),
            Self::NotStored(name, cause) => {
                write!(formatter, "{name} 을 쓰지 못했습니다 ({cause})")
            }
            Self::AnotherFile(cause) => cause.fmt(formatter),
        }
    }
}

pub struct Answer {
    pub status: u16,
    headers: HeaderMap<HeaderValue>,
    body: BodyReader<'static>,
}

impl Answer {
    #[must_use]
    pub fn header(&self, name: &str) -> &str {
        self.headers
            .get(name)
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default()
    }

    #[must_use]
    pub fn sends_elsewhere(&self) -> bool {
        (300..400).contains(&self.status)
    }

    pub fn bytes_of(self, name: &str, most: usize) -> Result<Vec<u8>, Failure> {
        let one_more = u64::try_from(most).map_or(u64::MAX, |most| most.saturating_add(1));
        let mut bytes = Vec::new();
        self.body
            .take(one_more)
            .read_to_end(&mut bytes)
            .map_err(|cause| Failure::BrokeOff(name.to_owned(), cause))?;
        if bytes.len() > most {
            return Err(Failure::TooLarge(name.to_owned(), most));
        }
        Ok(bytes)
    }

    pub fn store(mut self, asset: &Asset, file: &mut File) -> Result<(), Failure> {
        let name = || asset.name.clone();
        let mut part = vec![0; BYTES_AT_ONCE];
        let mut sum = Sum::default();
        loop {
            let length = self
                .body
                .read(&mut part)
                .map_err(|cause| Failure::BrokeOff(name(), cause))?;
            let received = part.get(..length).unwrap_or_default();
            if received.is_empty() {
                return asset.prove(sum).map_err(Failure::AnotherFile);
            }
            sum.add(received);
            if sum.size() > asset.size {
                return Err(Failure::LargerThanSigned(name()));
            }
            file.write_all(received)
                .map_err(|cause| Failure::NotStored(name(), cause))?;
        }
    }
}

pub struct Client {
    agent: Agent,
    proxy: ProxyOfTheEnvironment,
    end: Instant,
}

fn roots_for(roots: &Roots) -> RootCerts {
    match roots {
        Roots::OfTheComputer => RootCerts::PlatformVerifier,
        Roots::Given(certificates) => {
            let certificates: Vec<_> = certificates
                .iter()
                .map(|bytes| Certificate::from_der(bytes).to_owned())
                .collect();
            RootCerts::new_with_certs(&certificates)
        }
    }
}

impl Client {
    #[must_use]
    pub fn until(end: Instant, build: &Build, proxy: ProxyOfTheEnvironment) -> Self {
        let tls = TlsConfig::builder()
            .unversioned_rustls_crypto_provider(aws_lc_rs::default_provider().into())
            .root_certs(roots_for(&build.roots))
            .build();
        let agent = Agent::config_builder()
            .tls_config(tls)
            .https_only(true)
            .http_status_as_error(false)
            .max_redirects(0)
            .user_agent(format!("vault/{}", build.version))
            .accept(AutoHeaderValue::None)
            .timeout_connect(Some(LONGEST_CONNECTING))
            .timeout_recv_response(Some(LONGEST_WAIT_FOR_THE_HEAD))
            .build()
            .new_agent();
        Self { agent, proxy, end }
    }

    fn time_left(&self) -> Duration {
        self.end
            .saturating_duration_since(Instant::now())
            .max(SHORTEST_TIME)
    }

    pub fn get(&self, address: &str, headers: &[Header]) -> Result<Answer, Failure> {
        let no_address = || Failure::NotAnAddress(address.to_owned());
        let uri: Uri = address.parse().ok().ok_or_else(no_address)?;
        let place = uri.authority().ok_or_else(no_address)?;
        let not_connected =
            |cause| Failure::NotConnected(place.as_str().to_owned(), Box::new(cause));
        let port = place.port_u16().unwrap_or(PORT_OF_HTTPS).to_string();
        let proxy = self
            .proxy
            .for_the_host(place.host(), &port)
            .map(Proxy::new)
            .transpose()
            .map_err(not_connected)?;
        let request = headers
            .iter()
            .fold(self.agent.get(address), |request, (name, value)| {
                request.header(*name, value)
            })
            .config()
            .proxy(proxy)
            .timeout_global(Some(self.time_left()))
            .build();
        match request.call() {
            Ok(response) => {
                let (head, body) = response.into_parts();
                Ok(Answer {
                    status: head.status.as_u16(),
                    headers: head.headers,
                    body: body.into_reader(),
                })
            }
            Err(ureq::Error::Timeout(_)) => Err(Failure::NoAnswer(place.as_str().to_owned())),
            Err(cause) => Err(not_connected(cause)),
        }
    }
}
