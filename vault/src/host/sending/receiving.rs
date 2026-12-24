use super::super::messages::Message;
use super::connection::{both_ends_of, Connection};
use super::discovery::{Answers, Device, TIME_BETWEEN_LOOKS};
use super::Network;
use std::fmt;
use std::io;
use std::net::{TcpListener, UdpSocket};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender, SyncSender};
use std::thread::{self, JoinHandle};
use std::time::Duration;

#[derive(Debug)]
pub enum Failure {
    NoPortForAConnection(io::Error),
    NoPortForTheQuestions(u16, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoPortForAConnection(cause) => {
                write!(formatter, "연결을 받을 포트를 열지 못했어요 ({cause})")
            }
            Self::NoPortForTheQuestions(port, cause) => write!(
                formatter,
                "발견 포트 {port} 를 열 수 없어요 (다른 창이 이미 받기 중?): {cause}"
            ),
        }
    }
}

pub struct Receiving {
    pub port: u16,
    taken: Receiver<Connection>,
    current: Option<Connection>,
    stops: [Sender<()>; 2],
    threads: [JoinHandle<()>; 2],
}

struct Door {
    listener: TcpListener,
    taken: Sender<Connection>,
    said: SyncSender<Message>,
}

impl Door {
    fn take_one(&self) -> io::Result<()> {
        let (stream, address) = self.listener.accept()?;
        let (connection, reading) = both_ends_of(stream, address)?;
        if self.taken.send(connection).is_err() {
            return Ok(());
        }
        let _nobody_may_read_on = self.said.send(Message {
            addr: Some(address.to_string()),
            ..Message::event("share-peer")
        });
        reading.give_what_comes(&self.said);
        Ok(())
    }

    fn take_until(&self, stop: &Receiver<()>) {
        let mut wait = Duration::ZERO;
        while matches!(stop.recv_timeout(wait), Err(RecvTimeoutError::Timeout)) {
            wait = if self.take_one().is_ok() {
                Duration::ZERO
            } else {
                TIME_BETWEEN_LOOKS
            };
        }
    }
}

fn port_for_a_connection(network: &Network) -> io::Result<(TcpListener, u16)> {
    let listener = TcpListener::bind((network.own_address, 0))?;
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    Ok((listener, port))
}

fn port_for_the_questions(network: &Network) -> io::Result<UdpSocket> {
    let socket = UdpSocket::bind((network.own_address, network.port_of_the_questions))?;
    socket.set_read_timeout(Some(TIME_BETWEEN_LOOKS))?;
    Ok(socket)
}

impl Receiving {
    pub fn start(
        network: &Network,
        device: Device,
        said: &SyncSender<Message>,
    ) -> Result<Self, Failure> {
        let (listener, port) =
            port_for_a_connection(network).map_err(Failure::NoPortForAConnection)?;
        let socket = port_for_the_questions(network).map_err(|cause| {
            Failure::NoPortForTheQuestions(network.port_of_the_questions, cause)
        })?;
        let answers = Answers {
            socket,
            device,
            port,
        };
        let (taken_by_the_door, taken) = mpsc::channel();
        let door = Door {
            listener,
            taken: taken_by_the_door,
            said: said.clone(),
        };
        let (stop_the_door, door_stops) = mpsc::channel();
        let (stop_the_answers, answers_stop) = mpsc::channel();
        Ok(Self {
            port,
            taken,
            current: None,
            stops: [stop_the_door, stop_the_answers],
            threads: [
                thread::spawn(move || door.take_until(&door_stops)),
                thread::spawn(move || answers.give_until(&answers_stop)),
            ],
        })
    }

    pub fn connection(&mut self) -> Option<&mut Connection> {
        if let Some(latest) = self.taken.try_iter().last() {
            self.current = Some(latest);
        }
        self.current.as_mut()
    }

    pub fn end_the_connection(&mut self) {
        if self
            .connection()
            .is_some_and(|connection| !connection.has_ended())
        {
            if let Some(connection) = self.current.take() {
                connection.end_and_wait();
            }
        }
    }

    pub fn stop(mut self) {
        drop(self.stops);
        if let Some(connection) = self.current.take() {
            connection.end_and_wait();
        }
        for connection in &self.taken {
            connection.end_and_wait();
        }
        for thread in self.threads {
            let _it_has_ended = thread.join();
        }
    }
}
