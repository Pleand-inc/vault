mod connection;
mod device;
mod discovery;
mod frames;
mod receiving;

pub use discovery::Peer;

use super::messages::Message;
use super::request::Request;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use connection::Connection;
use device::{addresses_in_the_network, name_of_this_device, places_to_ask};
use discovery::Device;
use receiving::Receiving;
use std::mem;
use std::net::{Ipv4Addr, SocketAddrV4};
use std::sync::mpsc::SyncSender;
use std::time::Duration;

const PORT_OF_THE_QUESTIONS: u16 = 47133;
const USUAL_WAIT: Duration = Duration::from_millis(1500);
const LONGEST_WAIT_IN_MILLISECONDS: i64 = 10_000;

pub struct Network {
    pub own_address: Ipv4Addr,
    pub port_of_the_questions: u16,
    pub places_to_ask: Box<dyn Fn() -> Vec<SocketAddrV4>>,
}

impl Network {
    pub fn of_this_device() -> Self {
        Self {
            own_address: Ipv4Addr::UNSPECIFIED,
            port_of_the_questions: PORT_OF_THE_QUESTIONS,
            places_to_ask: Box::new(|| places_to_ask(PORT_OF_THE_QUESTIONS)),
        }
    }
}

enum State {
    Idle,
    Receives(Receiving),
    Sends(Connection),
}

pub struct Sending {
    network: Network,
    said: SyncSender<Message>,
    state: State,
}

fn time_to_wait(milliseconds: i64) -> Duration {
    match milliseconds {
        1..=LONGEST_WAIT_IN_MILLISECONDS => Duration::from_millis(milliseconds.unsigned_abs()),
        _ => USUAL_WAIT,
    }
}

impl Sending {
    pub fn over(network: Network, said: SyncSender<Message>) -> Self {
        Self {
            network,
            said,
            state: State::Idle,
        }
    }

    fn is_busy(&mut self) -> bool {
        if matches!(&self.state, State::Sends(connection) if connection.has_ended()) {
            self.state = State::Idle;
        }
        !matches!(self.state, State::Idle)
    }

    pub fn listen(&mut self, request: Request) -> Message {
        if self.is_busy() {
            return Message::failure("busy", "이미 받는 중이거나 연결되어 있어요");
        }
        let name = if request.name.is_empty() {
            name_of_this_device()
        } else {
            request.name
        };
        let device = Device {
            name: name.clone(),
            id: request.id_of_a_device,
        };
        match Receiving::start(&self.network, device, &self.said) {
            Ok(receiving) => {
                let port = receiving.port;
                self.state = State::Receives(receiving);
                Message {
                    name: Some(name),
                    port: Some(port),
                    addrs: addresses_in_the_network(),
                    ..Message::success()
                }
            }
            Err(cause) => Message::failure("listen", cause.to_string()),
        }
    }

    pub fn discover(&self, request: &Request) -> Message {
        let wait = time_to_wait(request.milliseconds_to_wait);
        match discovery::discover(&self.network, &request.id_of_a_device, wait) {
            Ok(peers) => Message {
                peers: Some(peers),
                ..Message::success()
            },
            Err(cause) => Message::failure("discover", cause.to_string()),
        }
    }

    pub fn connect(&mut self, request: &Request) -> Message {
        if self.is_busy() {
            return Message::failure("busy", "이미 연결되어 있거나 받는 중이에요");
        }
        let port = u16::try_from(request.port).unwrap_or_default();
        if request.address.is_empty() || port == 0 {
            return Message::failure("bad-request", "상대 기기의 주소와 포트가 요청에 없어요");
        }
        match Connection::to((&request.address, port), &self.said) {
            Ok(connection) => {
                let address = connection.address.to_string();
                self.state = State::Sends(connection);
                Message {
                    addr: Some(address),
                    ..Message::success()
                }
            }
            Err(cause) => Message::failure("connect", cause.to_string()),
        }
    }

    fn connection(&mut self) -> Option<&mut Connection> {
        match &mut self.state {
            State::Idle => None,
            State::Receives(receiving) => receiving.connection(),
            State::Sends(connection) => Some(connection),
        }
        .filter(|connection| !connection.has_ended())
    }

    pub fn send(&mut self, request: &Request) -> Message {
        let Some(connection) = self.connection() else {
            return Message::failure("not-connected", "연결된 기기가 없어요");
        };
        let Ok(bytes) = STANDARD.decode(&request.data) else {
            return Message::failure("bad-request", "보낼 내용의 형식이 달라요");
        };
        match connection.send(&bytes) {
            Ok(()) => Message::success(),
            Err(cause) => Message::failure("io", cause.to_string()),
        }
    }

    pub fn disconnect(&mut self) -> Message {
        match mem::replace(&mut self.state, State::Idle) {
            State::Idle => {}
            State::Receives(mut receiving) => {
                receiving.end_the_connection();
                self.state = State::Receives(receiving);
            }
            State::Sends(connection) => connection.end_and_wait(),
        }
        Message::success()
    }

    pub fn close(&mut self) -> Message {
        match mem::replace(&mut self.state, State::Idle) {
            State::Idle => {}
            State::Receives(receiving) => receiving.stop(),
            State::Sends(connection) => connection.end_and_wait(),
        }
        Message::success()
    }
}

#[cfg(test)]
mod tests {
    use super::time_to_wait;
    use std::time::Duration;

    #[test]
    fn a_time_that_is_out_of_its_range_counts_as_the_usual_one() {
        for milliseconds in [i64::MIN, -1, 0, 10_001, 20_000, i64::MAX] {
            assert_eq!(time_to_wait(milliseconds), Duration::from_millis(1500));
        }
        assert_eq!(time_to_wait(1), Duration::from_millis(1));
        assert_eq!(time_to_wait(10_000), Duration::from_secs(10));
    }
}
