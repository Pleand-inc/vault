use crate::escapes::hex_of;
use crate::gate::{self, Change, Served};
use crate::keys::Key;
use crate::open_files::{self, Spare};
use crate::parts::Parts;
use crate::policy::Run;
use crate::protocol::{Answer, Ask, Why};
use crate::record::{self, EndLine};
use crate::sealed::random_bytes;
use std::io::{self, BufRead, BufReader, Write};
use std::net::{Shutdown, SocketAddr, TcpListener, TcpStream};
use std::os::unix::net::UnixStream;
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread::{self, ScopedJoinHandle};
use std::time::{Duration, SystemTime};

pub const MOST_BYTES_OF_AN_ASK: usize = 64 * 1024;
pub const TROUBLE_OF_A_THREAD_THAT_STOPPED: &str = "답하던 스레드가 멈췄습니다";
pub const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const BYTES_OF_A_TOKEN: usize = 32;
const BYTES_OF_AN_ID: usize = 8;

pub struct StandingAt {
    pub port: u16,
    pub token: String,
}

pub struct KeysOfARun {
    pub first: Key,
    pub then: Vec<Key>,
    pub until: Option<SystemTime>,
    pub approved_until: Option<SystemTime>,
    pub holds_a_key_for_itself: bool,
}

pub struct Granted {
    pub id: String,
    pub holds_a_key_for_itself: bool,
    listener: TcpListener,
    address_of_the_listener: SocketAddr,
    run: Run,
    until: Option<SystemTime>,
    approved_until: Option<SystemTime>,
    ends_with_the_window: bool,
    changes_of_the_current: Sender<Change>,
    changes: Receiver<Change>,
    requests_sent_on: Sender<()>,
    requests: Receiver<()>,
}

pub struct Program {
    pub lines: BufReader<UnixStream>,
    pub heard: Vec<u8>,
}

pub struct RunOfAProgram {
    pub granted: Granted,
    pub program: Program,
    pub stop: Receiver<()>,
}

enum Heard {
    Nothing,
    End { status: Option<u8> },
    Gone,
}

struct Ending {
    status: Option<u8>,
    program_listens: bool,
}

#[must_use]
pub fn trouble(message: String) -> Why {
    Why::Trouble { message }
}

pub fn new_id() -> Result<String, Why> {
    random_bytes::<BYTES_OF_AN_ID>()
        .map(|id| hex_of(&id))
        .map_err(|failure| trouble(failure.to_string()))
}

fn token_and_host_of(
    standing: Option<&StandingAt>,
    address_of_the_listener: SocketAddr,
) -> Result<(String, String), Why> {
    match standing {
        None => {
            let token = random_bytes::<BYTES_OF_A_TOKEN>()
                .map_err(|failure| trouble(failure.to_string()))?;
            Ok((hex_of(&token), address_of_the_listener.to_string()))
        }
        Some(StandingAt { port, token }) => Ok((token.clone(), format!("127.0.0.1:{port}"))),
    }
}

pub fn write_an_answer(connection: &mut UnixStream, answer: &Answer) -> io::Result<()> {
    let mut line = serde_json::to_vec(answer).map_err(io::Error::other)?;
    line.push(b'\n');
    connection.write_all(&line)?;
    connection.flush()
}

impl Program {
    fn next_part_of_a_line(&mut self) -> io::Result<usize> {
        let first = self
            .lines
            .fill_buf()?
            .split_inclusive(|byte| *byte == b'\n')
            .next()
            .unwrap_or_default();
        let taken = first.len();
        self.heard.extend_from_slice(first);
        self.lines.consume(taken);
        Ok(taken)
    }

    fn answer(&mut self, answer: &Answer) -> io::Result<()> {
        write_an_answer(self.lines.get_mut(), answer)
    }

    fn listen(&mut self) -> Heard {
        match self.next_part_of_a_line() {
            Ok(0) => return Heard::Gone,
            Ok(_) => {}
            Err(cause) if cause.kind() == io::ErrorKind::WouldBlock => return Heard::Nothing,
            Err(_) => return Heard::Gone,
        }
        if self.heard.len() > MOST_BYTES_OF_AN_ASK {
            return Heard::Gone;
        }
        if self.heard.last() != Some(&b'\n') {
            return Heard::Nothing;
        }
        let ask = serde_json::from_slice::<Ask>(&self.heard);
        self.heard.clear();
        if let Ok(Ask::EndRun { status }) = ask {
            return Heard::End { status };
        }
        match self.answer(&Answer::Unknown) {
            Ok(()) => Heard::Nothing,
            Err(_) => Heard::Gone,
        }
    }
}

impl Granted {
    pub fn of(keys: KeysOfARun, standing: Option<&StandingAt>) -> Result<Self, Why> {
        let listener = TcpListener::bind(("127.0.0.1", 0))
            .map_err(|cause| trouble(format!("주소를 열지 못했습니다: {cause}")))?;
        listener
            .set_nonblocking(true)
            .map_err(|cause| trouble(format!("주소를 준비하지 못했습니다: {cause}")))?;
        let address_of_the_listener = listener
            .local_addr()
            .map_err(|cause| trouble(format!("주소를 읽지 못했습니다: {cause}")))?;
        let (token, host) = token_and_host_of(standing, address_of_the_listener)?;
        let run = Run {
            first: keys.first,
            then: keys.then,
            current: 0,
            token,
            address: host,
        };
        let (changes_of_the_current, changes) = mpsc::channel();
        let (requests_sent_on, requests) = mpsc::channel();
        Ok(Self {
            id: new_id()?,
            holds_a_key_for_itself: keys.holds_a_key_for_itself,
            listener,
            address_of_the_listener,
            run,
            until: keys.until,
            approved_until: keys.approved_until,
            ends_with_the_window: standing.is_some(),
            changes_of_the_current,
            changes,
            requests_sent_on,
            requests,
        })
    }

    #[must_use]
    pub fn that_goes_on_past_the_end_of_its_keys(mut self) -> Self {
        self.ends_with_the_window = false;
        self
    }

    #[must_use]
    pub fn address_of_its_listener(&self) -> SocketAddr {
        self.address_of_the_listener
    }

    #[must_use]
    pub fn answer(&self) -> Answer {
        Answer::Run {
            address: format!("http://{}", self.address_of_the_listener),
            token: self.run.token.clone(),
        }
    }

    fn has_ended_with_the_window(&self, parts: &Parts) -> bool {
        self.ends_with_the_window && self.until.is_some_and(|until| (parts.clock)() >= until)
    }

    fn served_with(
        &mut self,
        stop: Receiver<()>,
        connections_to_the_service: Sender<TcpStream>,
    ) -> Served {
        self.run.current = self
            .changes
            .try_iter()
            .fold(self.run.current, |current, change| {
                change.current_after(current)
            });
        Served {
            run: self.run.clone(),
            until: self.until,
            approved_until: self.approved_until,
            requests_sent_on: self.requests_sent_on.clone(),
            changes_of_the_current: self.changes_of_the_current.clone(),
            stop,
            connections_to_the_service,
        }
    }
}

struct Going<Answering> {
    answering: Answering,
    to_cut: TcpStream,
    stop: Sender<()>,
    connections_to_the_service: Receiver<TcpStream>,
}

enum Taken {
    Connection([TcpStream; 2]),
    Nothing,
    Refused(io::Error),
}

pub fn refusal_for_want_of_open_files(
    cause: io::Error,
    refuse: impl FnOnce() -> io::Result<()>,
    spare: &mut Spare,
) -> io::Error {
    match spare.refuse_one(refuse) {
        Ok(()) => cause,
        Err(failure_of_the_refusal) => failure_of_the_refusal,
    }
}

fn connection_with_its_other_end(listener: &TcpListener, spare: &mut Spare) -> io::Result<Taken> {
    match listener.accept() {
        Ok((connection, _)) => match connection.try_clone() {
            Ok(other_end) => Ok(Taken::Connection([other_end, connection])),
            Err(cause) => Ok(Taken::Refused(cause)),
        },
        Err(cause) if cause.kind() == io::ErrorKind::WouldBlock => Ok(Taken::Nothing),
        Err(cause) if open_files::is_a_want_of_open_files(&cause) => Ok(Taken::Refused(
            refusal_for_want_of_open_files(cause, || listener.accept().map(drop), spare),
        )),
        Err(cause) => Err(cause),
    }
}

fn spare_of_a_run(troubles: &mut Vec<String>) -> Spare {
    match Spare::new() {
        Ok(spare) => spare,
        Err(cause) => {
            troubles.push(cause.to_string());
            Spare::empty()
        }
    }
}

fn trouble_of_an_answer(answered: thread::Result<Result<(), gate::Failure>>) -> Option<String> {
    match answered {
        Ok(Ok(())) => None,
        Ok(Err(failure)) => Some(failure.to_string()),
        Err(_panic) => Some(String::from(TROUBLE_OF_A_THREAD_THAT_STOPPED)),
    }
}

fn trouble_of_cutting(connection: &TcpStream) -> Option<String> {
    match connection.shutdown(Shutdown::Both) {
        Ok(()) => None,
        Err(cause) if cause.kind() == io::ErrorKind::NotConnected => None,
        Err(cause) => Some(cause.to_string()),
    }
}

fn answered_until_its_end(
    granted: &mut Granted,
    parts: &Parts,
    is_going_on: &mut dyn FnMut(&Granted) -> bool,
) -> Vec<String> {
    thread::scope(|connections| {
        let mut going = Vec::new();
        let mut troubles = Vec::new();
        let mut spare = spare_of_a_run(&mut troubles);
        let mut accepts = true;
        while accepts && is_going_on(granted) {
            match connection_with_its_other_end(&granted.listener, &mut spare) {
                Ok(Taken::Connection([to_cut, connection])) => {
                    let (stop_of_the_connection, stopped) = mpsc::channel();
                    let (connections_to_the_service, to_the_service) = mpsc::channel();
                    let served = granted.served_with(stopped, connections_to_the_service);
                    match thread::Builder::new().spawn_scoped(connections, move || {
                        gate::answer_a_connection(connection, &served, parts)
                    }) {
                        Ok(answering) => going.push(Going {
                            answering,
                            to_cut,
                            stop: stop_of_the_connection,
                            connections_to_the_service: to_the_service,
                        }),
                        Err(cause) => troubles.push(cause.to_string()),
                    }
                }
                Ok(Taken::Refused(cause)) => troubles.push(cause.to_string()),
                Ok(Taken::Nothing) => thread::sleep(PAUSE_BETWEEN_LOOKS),
                Err(cause) => {
                    troubles.push(cause.to_string());
                    accepts = false;
                }
            }
            let (ended, still): (Vec<_>, Vec<_>) = going
                .into_iter()
                .partition(|going| going.answering.is_finished());
            going = still;
            troubles.extend(
                ended
                    .into_iter()
                    .filter_map(|ended| trouble_of_an_answer(ended.answering.join())),
            );
        }
        troubles.extend(troubles_of_cutting_each(going));
        troubles
    })
}

#[must_use]
pub fn serve_a_run(run: RunOfAProgram, parts: &Parts) -> Vec<String> {
    let RunOfAProgram {
        mut granted,
        mut program,
        stop,
    } = run;
    let mut ending = Ending {
        status: None,
        program_listens: true,
    };
    let mut ended_at = None;
    let mut is_going_on = |granted: &Granted| {
        let goes_on = if gate::is_told_to_stop(&stop) || granted.has_ended_with_the_window(parts) {
            false
        } else {
            match program.listen() {
                Heard::Nothing => true,
                Heard::End { status } => {
                    ending.status = status;
                    false
                }
                Heard::Gone => {
                    ending.program_listens = false;
                    false
                }
            }
        };
        if !goes_on {
            ended_at = Some((parts.clock)());
        }
        goes_on
    };
    let mut troubles = answered_until_its_end(&mut granted, parts, &mut is_going_on);
    let Granted {
        id,
        listener,
        requests,
        ..
    } = granted;
    drop(listener);
    let recorded = record::utc_of(ended_at.unwrap_or_else(|| (parts.clock)())).and_then(|time| {
        let line = EndLine {
            id,
            time,
            requests: requests.try_iter().count(),
            status: ending.status,
        };
        record::write_an_end(&parts.places.record_file, &line)
    });
    let answer = match recorded {
        Ok(()) => Answer::EndRecorded,
        Err(failure) => {
            troubles.push(failure.to_string());
            Answer::EndNotRecorded {
                message: failure.to_string(),
            }
        }
    };
    if ending.program_listens {
        troubles.extend(program.answer(&answer).err().map(|cause| cause.to_string()));
    }
    troubles
}

fn troubles_of_cutting_each(
    going: Vec<Going<ScopedJoinHandle<'_, Result<(), gate::Failure>>>>,
) -> Vec<String> {
    let stopped: Vec<_> = going
        .into_iter()
        .map(|going| {
            drop(going.stop);
            (
                going.answering,
                going.to_cut,
                going.connections_to_the_service,
            )
        })
        .collect();
    let mut troubles: Vec<String> = stopped
        .iter()
        .filter_map(|(_, connection, _)| trouble_of_cutting(connection))
        .collect();
    while stopped
        .iter()
        .any(|(answering, _, _)| !answering.is_finished())
    {
        for (_, _, to_the_service) in &stopped {
            troubles.extend(
                to_the_service
                    .try_iter()
                    .filter_map(|connection| trouble_of_cutting(&connection)),
            );
        }
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
    troubles.extend(
        stopped
            .into_iter()
            .filter_map(|(answering, _, _)| trouble_of_an_answer(answering.join())),
    );
    troubles
}
