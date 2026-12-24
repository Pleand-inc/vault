use crate::http::{self, write_an_answer_with_headers};
use crate::open_files::{self, Spare};
use std::fmt;
use std::io::{self, Read};
use std::net::{Shutdown, SocketAddr, TcpListener, TcpStream};
use std::sync::mpsc::{Receiver, TryRecvError};
use std::thread::{self, ScopedJoinHandle};
use std::time::{Duration, Instant};

const STATUS_WITHOUT_A_RUN: u16 = 503;
const SECONDS_BEFORE_SENDING_AGAIN: &str = "1";
const TEXT_WITHOUT_A_RUN: &str =
    "키가 닫혀 있습니다. vault-key stand 의 인증 창에서 인증하면 다시 받습니다.\n";
const TEXT_OF_A_RUN_NOT_REACHED: &str =
    "키를 쥐는 프로세스에 닿지 못했습니다. 잠시 뒤에 다시 보내면 받습니다.\n";
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);
const TIME_TO_REACH_THE_RUN: Duration = Duration::from_secs(1);
const TIME_TO_LET_A_REFUSED_PROGRAM_END: Duration = Duration::from_secs(1);
const BYTES_OF_ONE_READ: usize = 16 * 1024;

#[derive(Debug)]
pub enum Failure {
    NotSet(io::Error),
    NotAccepted(io::Error),
    NoMoreConnections(io::Error),
    RunNotReached(io::Error),
    NotRefused(http::Failure),
    NotPassed(io::Error),
    NotCut(io::Error),
    ThreadNotStarted(io::Error),
    ThreadStopped,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotSet(cause) => {
                write!(formatter, "고정 주소의 연결을 준비하지 못했습니다: {cause}")
            }
            Self::NotAccepted(cause) => {
                write!(formatter, "고정 주소에서 연결을 받지 못했습니다: {cause}")
            }
            Self::NoMoreConnections(cause) => {
                write!(formatter, "고정 주소가 더는 연결을 받지 못합니다: {cause}")
            }
            Self::RunNotReached(cause) => {
                write!(
                    formatter,
                    "키를 쥐는 프로세스의 주소에 닿지 못해 503 을 보냅니다: {cause}"
                )
            }
            Self::NotRefused(cause) => {
                write!(formatter, "고정 주소가 503 을 보내지 못했습니다: {cause}")
            }
            Self::NotPassed(cause) => {
                write!(formatter, "고정 주소가 연결을 넘기지 못했습니다: {cause}")
            }
            Self::NotCut(cause) => write!(formatter, "고정 주소가 연결을 끊지 못했습니다: {cause}"),
            Self::ThreadNotStarted(cause) => {
                write!(
                    formatter,
                    "고정 주소가 연결을 맡을 스레드를 시작하지 못해 그 연결을 끊습니다: {cause}"
                )
            }
            Self::ThreadStopped => {
                formatter.write_str("고정 주소의 연결을 맡은 스레드가 멈췄습니다")
            }
        }
    }
}

#[derive(Debug)]
pub enum Order {
    PassTo(SocketAddr),
    StopPassing,
}

type Answer = Box<dyn FnOnce() -> Result<(), Failure> + Send>;

struct Going<Answering> {
    answering: Answering,
    to_cut: Vec<TcpStream>,
}

fn is_an_end_of_the_other_side(cause: &io::Error) -> bool {
    matches!(
        cause.kind(),
        io::ErrorKind::BrokenPipe
            | io::ErrorKind::ConnectionAborted
            | io::ErrorKind::ConnectionReset
            | io::ErrorKind::NotConnected
            | io::ErrorKind::UnexpectedEof
    )
}

fn cut(connection: &TcpStream) -> Result<(), Failure> {
    match connection.shutdown(Shutdown::Both) {
        Ok(()) => Ok(()),
        Err(cause) if is_an_end_of_the_other_side(&cause) => Ok(()),
        Err(cause) => Err(Failure::NotCut(cause)),
    }
}

fn copied(from: &TcpStream, to: &TcpStream) -> Result<(), Failure> {
    let mut reader = from;
    let mut writer = to;
    match io::copy(&mut reader, &mut writer) {
        Ok(_) => Ok(()),
        Err(cause) if is_an_end_of_the_other_side(&cause) => Ok(()),
        Err(cause) => Err(Failure::NotPassed(cause)),
    }
}

fn sent_on(program: &TcpStream, run: &TcpStream) -> Result<(), Failure> {
    copied(program, run)?;
    match run.shutdown(Shutdown::Write) {
        Ok(()) => Ok(()),
        Err(cause) if is_an_end_of_the_other_side(&cause) => Ok(()),
        Err(cause) => Err(Failure::NotCut(cause)),
    }
}

fn passed_on(program: &TcpStream, run: &TcpStream) -> Result<(), Failure> {
    thread::scope(|directions| {
        let sent = match thread::Builder::new().spawn_scoped(directions, || sent_on(program, run)) {
            Ok(sent) => sent,
            Err(cause) => {
                return cut(program)
                    .and(cut(run))
                    .and(Err(Failure::ThreadNotStarted(cause)))
            }
        };
        let answered = copied(run, program);
        let cut_program = cut(program);
        let cut_run = cut(run);
        let sent = sent.join().unwrap_or(Err(Failure::ThreadStopped));
        answered.and(sent).and(cut_program).and(cut_run)
    })
}

fn rest_is_let_go(mut program: &TcpStream) -> Result<(), Failure> {
    let until = Instant::now() + TIME_TO_LET_A_REFUSED_PROGRAM_END;
    let mut bytes = [0_u8; BYTES_OF_ONE_READ];
    loop {
        let left = until.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Ok(());
        }
        program
            .set_read_timeout(Some(left))
            .map_err(Failure::NotSet)?;
        match program.read(&mut bytes) {
            Ok(0) => return Ok(()),
            Ok(_) => {}
            Err(cause)
                if matches!(
                    cause.kind(),
                    io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
                ) || is_an_end_of_the_other_side(&cause) =>
            {
                return Ok(())
            }
            Err(cause) => return Err(Failure::NotPassed(cause)),
        }
    }
}

fn refused(mut program: TcpStream, text: &str) -> Result<(), Failure> {
    let send_again_after = [(
        String::from("retry-after"),
        String::from(SECONDS_BEFORE_SENDING_AGAIN),
    )];
    match write_an_answer_with_headers(
        &mut program,
        (STATUS_WITHOUT_A_RUN, &send_again_after),
        text,
    ) {
        Ok(()) => {}
        Err(http::Failure::NotWritten(cause)) if is_an_end_of_the_other_side(&cause) => {
            return Ok(())
        }
        Err(failure) => return Err(Failure::NotRefused(failure)),
    }
    match program.shutdown(Shutdown::Write) {
        Ok(()) => rest_is_let_go(&program),
        Err(cause) if is_an_end_of_the_other_side(&cause) => Ok(()),
        Err(cause) => Err(Failure::NotCut(cause)),
    }
}

enum Next {
    Pass {
        program: TcpStream,
        run: TcpStream,
        to_cut: Vec<TcpStream>,
    },
    Refuse(TcpStream),
    RefuseWithoutTheRun {
        program: TcpStream,
        cause: io::Error,
    },
}

fn next_for(program: TcpStream, run: Option<SocketAddr>) -> Result<Next, Failure> {
    program.set_nonblocking(false).map_err(Failure::NotSet)?;
    let Some(run) = run else {
        return Ok(Next::Refuse(program));
    };
    let run = match TcpStream::connect_timeout(&run, TIME_TO_REACH_THE_RUN) {
        Ok(run) => run,
        Err(cause) => return Ok(Next::RefuseWithoutTheRun { program, cause }),
    };
    let to_cut = vec![
        program.try_clone().map_err(Failure::NotSet)?,
        run.try_clone().map_err(Failure::NotSet)?,
    ];
    Ok(Next::Pass {
        program,
        run,
        to_cut,
    })
}

fn answer_of(next: Next, tell: &(dyn Fn(Failure) + Sync)) -> (Answer, Vec<TcpStream>) {
    match next {
        Next::Pass {
            program,
            run,
            to_cut,
        } => (Box::new(move || passed_on(&program, &run)), to_cut),
        Next::Refuse(program) => (
            Box::new(move || refused(program, TEXT_WITHOUT_A_RUN)),
            Vec::new(),
        ),
        Next::RefuseWithoutTheRun { program, cause } => {
            tell(Failure::RunNotReached(cause));
            (
                Box::new(move || refused(program, TEXT_OF_A_RUN_NOT_REACHED)),
                Vec::new(),
            )
        }
    }
}

fn cut_each<Answering>(going: &[Going<Answering>], tell: &(dyn Fn(Failure) + Sync)) {
    for connection in going.iter().flat_map(|going| &going.to_cut) {
        if let Err(failure) = cut(connection) {
            tell(failure);
        }
    }
}

fn tell_the_ended(
    going: Vec<Going<ScopedJoinHandle<'_, Result<(), Failure>>>>,
    tell: &(dyn Fn(Failure) + Sync),
) {
    for ended in going {
        let answered = ended
            .answering
            .join()
            .unwrap_or(Err(Failure::ThreadStopped));
        if let Err(failure) = answered {
            tell(failure);
        }
    }
}

fn refuse_one_for_want_of_open_files(
    listener: &TcpListener,
    spare: &mut Spare,
    tell: &(dyn Fn(Failure) + Sync),
) {
    if let Err(cause) = spare.refuse_one(|| listener.accept().map(drop)) {
        tell(Failure::NotAccepted(cause));
    }
}

pub fn bound(port: u16) -> io::Result<TcpListener> {
    let listener = TcpListener::bind(("127.0.0.1", port))?;
    listener.set_nonblocking(true)?;
    Ok(listener)
}

pub fn serve(
    listener: &TcpListener,
    orders: &Receiver<Order>,
    tell: &(dyn Fn(Failure) + Sync),
) -> Result<(), Failure> {
    let mut spare = Spare::new().map_err(Failure::NotSet)?;
    thread::scope(|connections| {
        let mut run = None;
        let mut going = Vec::new();
        let ended = loop {
            let accepted = listener.accept();
            let mut is_told_to_end = false;
            loop {
                match orders.try_recv() {
                    Ok(Order::PassTo(address)) => run = Some(address),
                    Ok(Order::StopPassing) => {
                        run = None;
                        cut_each(&going, tell);
                    }
                    Err(TryRecvError::Empty) => break,
                    Err(TryRecvError::Disconnected) => {
                        is_told_to_end = true;
                        break;
                    }
                }
            }
            if is_told_to_end {
                break Ok(());
            }
            match accepted.map(|(program, _)| next_for(program, run)) {
                Ok(Ok(next)) => {
                    let (answer, to_cut) = answer_of(next, tell);
                    match thread::Builder::new().spawn_scoped(connections, answer) {
                        Ok(answering) => going.push(Going { answering, to_cut }),
                        Err(cause) => tell(Failure::ThreadNotStarted(cause)),
                    }
                }
                Ok(Err(failure)) => tell(failure),
                Err(cause) if cause.kind() == io::ErrorKind::WouldBlock => {
                    thread::sleep(PAUSE_BETWEEN_LOOKS);
                }
                Err(cause) if open_files::is_a_want_of_open_files(&cause) => {
                    tell(Failure::NotAccepted(cause));
                    refuse_one_for_want_of_open_files(listener, &mut spare, tell);
                }
                Err(cause) if open_files::is_a_listener_that_takes_nothing(&cause) => {
                    break Err(Failure::NoMoreConnections(cause));
                }
                Err(cause) => {
                    tell(Failure::NotAccepted(cause));
                    thread::sleep(PAUSE_BETWEEN_LOOKS);
                }
            }
            let (ended, still): (Vec<_>, Vec<_>) = going
                .into_iter()
                .partition(|going| going.answering.is_finished());
            going = still;
            tell_the_ended(ended, tell);
        };
        cut_each(&going, tell);
        tell_the_ended(going, tell);
        ended
    })
}
