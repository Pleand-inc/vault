use super::Network;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;
use std::io;
use std::net::{IpAddr, SocketAddr, UdpSocket};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};
use vault_file::hexadecimal::hexadecimal_of;
use vault_file::sealed::{self, random_bytes};

const MAGIC: &str = "vault-share/1";
const LONGEST_PACKET: usize = 2048;
const BYTES_OF_A_NONCE: usize = 8;
pub const TIME_BETWEEN_LOOKS: Duration = Duration::from_millis(100);

#[derive(Debug)]
pub enum Failure {
    NoPort(io::Error),
    NoNonce(sealed::Failure),
    NotJson(serde_json::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoPort(cause) => {
                write!(formatter, "기기를 찾을 포트를 열지 못했어요 ({cause})")
            }
            Self::NoNonce(cause) => {
                write!(formatter, "무작위 값을 만들지 못했어요 ({cause:?})")
            }
            Self::NotJson(cause) => write!(formatter, "질문을 만들지 못했어요 ({cause})"),
        }
    }
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Kind {
    Query,
    Here,
}

#[derive(Deserialize, Serialize)]
struct Packet {
    magic: String,
    #[serde(rename = "type")]
    kind: Kind,
    #[serde(default)]
    nonce: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    name: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    port: Option<u16>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Peer {
    pub name: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub id: String,
    pub addr: IpAddr,
    pub port: u16,
}

fn next_packet(socket: &UdpSocket) -> io::Result<(Option<Packet>, SocketAddr)> {
    let mut bytes = [0_u8; LONGEST_PACKET];
    let (length, sender) = socket.recv_from(&mut bytes)?;
    let packet = bytes
        .get(..length)
        .and_then(|text| serde_json::from_slice(text).ok())
        .filter(|packet: &Packet| packet.magic == MAGIC);
    Ok((packet, sender))
}

struct Search {
    socket: UdpSocket,
    nonce: String,
    end: Instant,
}

impl Search {
    fn begin(network: &Network, wait: Duration) -> Result<Self, Failure> {
        let socket = UdpSocket::bind((network.own_address, 0)).map_err(Failure::NoPort)?;
        socket.set_broadcast(true).map_err(Failure::NoPort)?;
        let nonce = random_bytes::<BYTES_OF_A_NONCE>().map_err(Failure::NoNonce)?;
        let search = Self {
            socket,
            nonce: hexadecimal_of(&nonce),
            end: Instant::now() + wait,
        };
        search.ask(network)?;
        Ok(search)
    }

    fn ask(&self, network: &Network) -> Result<(), Failure> {
        let question = serde_json::to_vec(&Packet {
            magic: MAGIC.to_owned(),
            kind: Kind::Query,
            nonce: self.nonce.clone(),
            name: String::new(),
            id: String::new(),
            port: None,
        })
        .map_err(Failure::NotJson)?;
        for place in (network.places_to_ask)() {
            let _it_may_not_be_reached = self.socket.send_to(&question, place);
        }
        Ok(())
    }

    fn next_answer(&self) -> io::Result<Option<Peer>> {
        let (packet, sender) = next_packet(&self.socket)?;
        Ok(packet
            .filter(|packet| packet.kind == Kind::Here && packet.nonce == self.nonce)
            .and_then(|packet| {
                Some(Peer {
                    port: packet.port.filter(|port| *port > 0)?,
                    name: packet.name,
                    id: packet.id,
                    addr: sender.ip(),
                })
            }))
    }

    fn next_peer(&self) -> Option<Peer> {
        loop {
            let left = self
                .end
                .checked_duration_since(Instant::now())
                .filter(|left| !left.is_zero())?;
            let answered = self
                .socket
                .set_read_timeout(Some(left))
                .and_then(|()| self.next_answer());
            if let Ok(Some(peer)) = answered {
                return Some(peer);
            }
        }
    }
}

#[derive(Default)]
struct Found {
    peers: BTreeMap<(String, u16), Peer>,
}

impl Found {
    fn add(&mut self, peer: Peer) {
        let address = peer.addr;
        let known = self
            .peers
            .entry((peer.name.clone(), peer.port))
            .or_insert(peer);
        if known.addr.is_loopback() {
            known.addr = address;
        }
    }

    fn in_the_order_of_the_names(self) -> Vec<Peer> {
        self.peers.into_values().collect()
    }
}

pub fn discover(network: &Network, wanted: &str, wait: Duration) -> Result<Vec<Peer>, Failure> {
    let search = Search::begin(network, wait)?;
    let mut found = Found::default();
    while let Some(peer) = search.next_peer() {
        if !wanted.is_empty() && peer.id == wanted {
            return Ok(vec![peer]);
        }
        found.add(peer);
    }
    Ok(found.in_the_order_of_the_names())
}

pub struct Device {
    pub name: String,
    pub id: String,
}

pub struct Answers {
    pub socket: UdpSocket,
    pub device: Device,
    pub port: u16,
}

impl Answers {
    fn answer_one(&self) -> io::Result<()> {
        let (packet, sender) = next_packet(&self.socket)?;
        let Some(question) = packet.filter(|packet| packet.kind == Kind::Query) else {
            return Ok(());
        };
        let answer = serde_json::to_vec(&Packet {
            magic: MAGIC.to_owned(),
            kind: Kind::Here,
            nonce: question.nonce,
            name: self.device.name.clone(),
            id: self.device.id.clone(),
            port: Some(self.port),
        })?;
        self.socket.send_to(&answer, sender).map(|_length| ())
    }

    pub fn give_until(&self, stop: &Receiver<()>) {
        let mut wait = Duration::ZERO;
        while matches!(stop.recv_timeout(wait), Err(RecvTimeoutError::Timeout)) {
            wait = match self.answer_one() {
                Err(cause) if !says_that_nothing_came_yet(&cause) => TIME_BETWEEN_LOOKS,
                Ok(()) | Err(_) => Duration::ZERO,
            };
        }
    }
}

pub fn says_that_nothing_came_yet(cause: &io::Error) -> bool {
    matches!(
        cause.kind(),
        io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
    )
}

#[cfg(test)]
mod tests {
    use super::{Found, Peer};

    fn studio_at(address: &str) -> Peer {
        Peer {
            name: "studio".to_owned(),
            id: "id-a".to_owned(),
            addr: address.parse().unwrap(),
            port: 51234,
        }
    }

    #[test]
    fn of_two_addresses_of_a_device_the_first_one_in_the_network_is_kept() {
        for answered in [
            ["127.0.0.1", "192.0.2.7", "198.51.100.9"],
            ["192.0.2.7", "127.0.0.1", "198.51.100.9"],
        ] {
            let mut found = Found::default();
            for address in answered {
                found.add(studio_at(address));
            }

            assert_eq!(found.in_the_order_of_the_names(), [studio_at("192.0.2.7")]);
        }
    }
}
