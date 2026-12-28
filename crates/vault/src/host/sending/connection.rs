use super::super::messages::Message;
use super::discovery::{says_that_nothing_came_yet, TIME_BETWEEN_LOOKS};
use super::frames::{self, framed, next_content};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use socket2::{SockRef, TcpKeepalive};
use std::convert::Infallible;
use std::fmt;
use std::io::{self, Read, Write};
use std::net::{Shutdown, SocketAddr, TcpStream, ToSocketAddrs};
use std::sync::mpsc::{self, Receiver, Sender, SyncSender, TryRecvError};
use std::thread;
use std::time::Duration;

const LONGEST_WAIT_FOR_A_CONNECTION: Duration = Duration::from_secs(5);
const TIME_BETWEEN_QUESTIONS: Duration = Duration::from_secs(15);
const QUESTIONS_WITHOUT_AN_ANSWER: u32 = 9;

#[derive(Debug)]
pub enum Failure {
    NoAddress(String),
    NotConnected(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoAddress(address) => {
                write!(formatter, "{address} 의 IPv4 주소를 찾지 못했어요")
            }
            Self::NotConnected(cause) => {
                write!(formatter, "상대 기기에 연결하지 못했어요 ({cause})")
            }
        }
    }
}

pub struct Connection {
    pub address: SocketAddr,
    stream: TcpStream,
    told_to_end: Sender<()>,
    open: Receiver<Infallible>,
}

pub struct Reading {
    stream: TcpStream,
    told_to_end: Receiver<()>,
    open: Sender<Infallible>,
    prepared: io::Result<()>,
}

fn prepare(stream: &TcpStream) -> io::Result<()> {
    stream.set_nonblocking(false)?;
    stream.set_nodelay(true)?;
    stream.set_read_timeout(Some(TIME_BETWEEN_LOOKS))?;
    SockRef::from(stream).set_tcp_keepalive(
        &TcpKeepalive::new()
            .with_time(TIME_BETWEEN_QUESTIONS)
            .with_interval(TIME_BETWEEN_QUESTIONS)
            .with_retries(QUESTIONS_WITHOUT_AN_ANSWER),
    )
}

pub fn both_ends_of(stream: TcpStream, address: SocketAddr) -> io::Result<(Connection, Reading)> {
    let prepared = prepare(&stream);
    let (tell_to_end, told_to_end) = mpsc::channel();
    let (keep_open, open) = mpsc::channel();
    let reading = Reading {
        stream: stream.try_clone()?,
        told_to_end,
        open: keep_open,
        prepared,
    };
    let connection = Connection {
        address,
        stream,
        told_to_end: tell_to_end,
        open,
    };
    Ok((connection, reading))
}

struct UntilTheStreamIsShut {
    stream: TcpStream,
}

impl Read for UntilTheStreamIsShut {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        loop {
            match self.stream.peek(&mut [0]) {
                Ok(_) => return self.stream.read(buffer),
                Err(cause) if says_that_nothing_came_yet(&cause) => {}
                Err(cause) => return Err(cause),
            }
        }
    }
}

fn give_each_content(
    input: &mut UntilTheStreamIsShut,
    said: &SyncSender<Message>,
) -> Result<(), frames::Failure> {
    while let Some(content) = next_content(input)? {
        let event = Message {
            data: STANDARD.encode(content),
            ..Message::event("share-data")
        };
        if said.send(event).is_err() {
            break;
        }
    }
    Ok(())
}

impl Reading {
    pub fn give_what_comes(self, said: &SyncSender<Message>) {
        let mut input = UntilTheStreamIsShut {
            stream: self.stream,
        };
        let ended = self
            .prepared
            .map_err(frames::Failure::Broken)
            .and_then(|()| give_each_content(&mut input, said));
        let was_told = self.told_to_end.try_recv().is_ok();
        let _it_may_have_ended_already = input.stream.shutdown(Shutdown::Both);
        drop(input);
        drop(self.open);
        let _nobody_may_read_on = said.send(Message {
            explanation: ended
                .err()
                .filter(|_| !was_told)
                .map(|cause| cause.to_string()),
            ..Message::event("share-closed")
        });
    }
}

impl Connection {
    pub fn to(place: (&str, u16), said: &SyncSender<Message>) -> Result<Self, Failure> {
        let address = place
            .to_socket_addrs()
            .map_err(Failure::NotConnected)?
            .find(SocketAddr::is_ipv4)
            .ok_or_else(|| Failure::NoAddress(place.0.to_owned()))?;
        let stream = TcpStream::connect_timeout(&address, LONGEST_WAIT_FOR_A_CONNECTION)
            .map_err(Failure::NotConnected)?;
        let (connection, reading) = both_ends_of(stream, address).map_err(Failure::NotConnected)?;
        let said = said.clone();
        thread::spawn(move || reading.give_what_comes(&said));
        Ok(connection)
    }

    pub fn has_ended(&self) -> bool {
        matches!(self.open.try_recv(), Err(TryRecvError::Disconnected))
    }

    pub fn send(&mut self, content: &[u8]) -> Result<(), frames::Failure> {
        let frame = framed(content)?;
        self.stream
            .write_all(&frame)
            .map_err(frames::Failure::Broken)
    }

    pub fn end_and_wait(self) {
        let _it_may_have_ended_already = self.told_to_end.send(());
        let _it_may_have_ended_already = self.stream.shutdown(Shutdown::Both);
        let _it_has_ended = self.open.recv();
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::{both_ends_of, Connection};
    use socket2::SockRef;
    use std::net::{Ipv4Addr, TcpListener};
    use std::sync::mpsc;
    use std::time::Duration;

    #[test]
    fn each_side_asks_a_silent_one_nine_times_with_fifteen_seconds_between() {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        let (said, _messages) = mpsc::sync_channel(1);
        let made = Connection::to(("127.0.0.1", port), &said).unwrap();
        let (stream, address) = listener.accept().unwrap();
        let (taken, _reading) = both_ends_of(stream, address).unwrap();

        for connection in [made, taken] {
            let socket = SockRef::from(&connection.stream);
            assert!(socket.keepalive().unwrap());
            assert_eq!(
                socket.tcp_keepalive_time().unwrap(),
                Duration::from_secs(15)
            );
            assert_eq!(
                socket.tcp_keepalive_interval().unwrap(),
                Duration::from_secs(15)
            );
            assert_eq!(socket.tcp_keepalive_retries().unwrap(), 9);
        }
    }
}
