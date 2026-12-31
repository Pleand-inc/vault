use crate::desk::{answer_to, Desk};
use crate::open::Open;
use crate::open_files::{self, Spare};
use crate::parts::Parts;
use crate::protocol::{Answer, Ask, STARTS_OF_THE_REQUESTS_TO_TAKE};
use crate::serving::{
    refusal_for_want_of_open_files, serve_a_run, write_an_answer, Program, RunOfAProgram,
    MOST_BYTES_OF_AN_ASK, PAUSE_BETWEEN_LOOKS, TROUBLE_OF_A_THREAD_THAT_STOPPED,
};
use std::fmt;
use std::fs::{self, DirBuilder, File, Permissions};
use std::io::{self, BufRead, BufReader, Write};
use std::os::unix::fs::{DirBuilderExt, PermissionsExt};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::Path;
use std::sync::mpsc::{self, Sender};
use std::thread::{self, ScopedJoinHandle};
use std::time::{Duration, Instant};
use zeroize::Zeroizing;

const TIME_TO_ASK: Duration = Duration::from_secs(5);
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o700;
const MOST_BYTES_OF_A_REQUEST_TO_TAKE: usize = 4 * MOST_BYTES_OF_AN_ASK;

#[derive(Debug)]
pub enum Failure {
    FolderNotMade(io::Error),
    FolderNotLocked(io::Error),
    SocketNotCleared(io::Error),
    SocketNotBound(io::Error),
    SocketNotSet(io::Error),
    NotAccepted(io::Error),
    LogNotWritten(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FolderNotMade(cause) => {
                write!(formatter, "소켓의 폴더를 만들지 못했습니다: {cause}")
            }
            Self::FolderNotLocked(cause) => {
                write!(formatter, "소켓의 폴더를 잠그지 못했습니다: {cause}")
            }
            Self::SocketNotCleared(cause) => {
                write!(formatter, "남은 소켓 파일을 지우지 못했습니다: {cause}")
            }
            Self::SocketNotBound(cause) => write!(formatter, "소켓을 열지 못했습니다: {cause}"),
            Self::SocketNotSet(cause) => write!(formatter, "소켓을 준비하지 못했습니다: {cause}"),
            Self::NotAccepted(cause) => write!(formatter, "연결을 받지 못했습니다: {cause}"),
            Self::LogNotWritten(cause) => write!(formatter, "기록을 쓰지 못했습니다: {cause}"),
        }
    }
}

enum Next {
    GoOn,
    Start(Box<RunOfAProgram>),
    Close,
}

fn folder_that_one_process_changes_at_a_time(folder: &Path) -> Result<File, Failure> {
    DirBuilder::new()
        .recursive(true)
        .mode(MODE_OF_ITS_OWNER_ALONE)
        .create(folder)
        .map_err(Failure::FolderNotMade)?;
    fs::set_permissions(folder, Permissions::from_mode(MODE_OF_ITS_OWNER_ALONE))
        .map_err(Failure::FolderNotMade)?;
    let locked = File::open(folder).map_err(Failure::FolderNotLocked)?;
    locked.lock().map_err(Failure::FolderNotLocked)?;
    Ok(locked)
}

pub fn listener_at(socket: &Path) -> Result<Option<UnixListener>, Failure> {
    let _locked_until_it_is_bound = socket
        .parent()
        .map(folder_that_one_process_changes_at_a_time)
        .transpose()?;
    if UnixStream::connect(socket).is_ok() {
        return Ok(None);
    }
    match fs::remove_file(socket) {
        Ok(()) => {}
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => {}
        Err(cause) => return Err(Failure::SocketNotCleared(cause)),
    }
    UnixListener::bind(socket)
        .map(Some)
        .map_err(Failure::SocketNotBound)
}

struct Agent {
    listener: UnixListener,
    desk: Desk,
    stops: Vec<Sender<()>>,
    waits_for_its_first_ask: bool,
}

fn most_bytes_of(line: &[u8]) -> usize {
    if STARTS_OF_THE_REQUESTS_TO_TAKE
        .iter()
        .any(|start| line.starts_with(start))
    {
        MOST_BYTES_OF_A_REQUEST_TO_TAKE
    } else {
        MOST_BYTES_OF_AN_ASK
    }
}

fn says_that_the_program_left(cause: &io::Error) -> bool {
    cause.kind() == io::ErrorKind::InvalidInput
}

fn line_of_an_ask(
    lines: &mut BufReader<UnixStream>,
    until: Instant,
) -> io::Result<Zeroizing<Vec<u8>>> {
    let mut line = Zeroizing::new(Vec::new());
    loop {
        let left = until.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(io::Error::new(
                io::ErrorKind::TimedOut,
                "프로그램의 요청이 제때 오지 않았습니다",
            ));
        }
        match lines.get_ref().set_read_timeout(Some(left)) {
            Ok(()) => {}
            Err(cause) if says_that_the_program_left(&cause) => {
                return Ok(Zeroizing::new(Vec::new()))
            }
            Err(cause) => return Err(cause),
        }
        let first = lines
            .fill_buf()?
            .split_inclusive(|byte| *byte == b'\n')
            .next()
            .unwrap_or_default();
        let taken = first.len();
        line.extend_from_slice(first);
        lines.consume(taken);
        if line.len() > most_bytes_of(&line) {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "프로그램의 요청이 너무 깁니다",
            ));
        }
        if taken == 0 || line.last() == Some(&b'\n') {
            return Ok(line);
        }
    }
}

fn serve_a_program(connection: UnixStream, agent: &mut Agent, parts: &Parts) -> io::Result<Next> {
    connection.set_nonblocking(false)?;
    let mut lines = BufReader::new(connection);
    let mut until = Instant::now() + TIME_TO_ASK;
    loop {
        let line = line_of_an_ask(&mut lines, until)?;
        if line.is_empty() {
            return Ok(Next::GoOn);
        }
        agent.waits_for_its_first_ask = false;
        agent.desk.drop_logins_of_another_connection(&parts.places);
        let Ok(ask) = serde_json::from_slice::<Ask>(&line) else {
            write_an_answer(lines.get_mut(), &Answer::Unknown)?;
            continue;
        };
        let closes = matches!(ask, Ask::Close);
        let asked_at = Instant::now();
        let (answer, granted) = answer_to(ask, &mut agent.desk, parts);
        until += asked_at.elapsed();
        let answered = write_an_answer(lines.get_mut(), &answer);
        if let Some(granted) = granted {
            let (stop_sender, stop) = mpsc::channel();
            lines.get_ref().set_nonblocking(true)?;
            agent.stops.push(stop_sender);
            return Ok(Next::Start(Box::new(RunOfAProgram {
                granted,
                program: Program {
                    lines,
                    heard: Vec::new(),
                },
                stop,
            })));
        }
        answered?;
        if closes {
            return Ok(Next::Close);
        }
    }
}

fn write_the_troubles_of(
    runs: Vec<(ScopedJoinHandle<'_, Vec<String>>, bool)>,
    log: &mut dyn Write,
) -> Result<(), Failure> {
    for (run, _) in runs {
        let troubles = run
            .join()
            .unwrap_or_else(|_panic| vec![String::from(TROUBLE_OF_A_THREAD_THAT_STOPPED)]);
        for trouble in troubles {
            writeln!(log, "{trouble}").map_err(Failure::LogNotWritten)?;
        }
    }
    Ok(())
}

fn agent_at(
    listener: &UnixListener,
    desk: Desk,
    waits_for_its_first_ask: bool,
) -> Result<Agent, Failure> {
    let listener = listener.try_clone().map_err(Failure::SocketNotSet)?;
    listener
        .set_nonblocking(true)
        .map_err(Failure::SocketNotSet)?;
    Ok(Agent {
        listener,
        desk,
        stops: Vec::new(),
        waits_for_its_first_ask,
    })
}

pub fn serve(listener: &UnixListener, parts: &Parts, log: &mut dyn Write) -> Result<(), Failure> {
    let desk = Desk::new(None);
    serve_at(agent_at(listener, desk, true)?, parts, log)
}

pub fn hold(listener: &UnixListener, open: Open, parts: &Parts) -> Result<(), Failure> {
    let desk = Desk::new(Some(open));
    serve_at(agent_at(listener, desk, false)?, parts, &mut io::sink())
}

fn serve_at(mut agent: Agent, parts: &Parts, log: &mut dyn Write) -> Result<(), Failure> {
    let mut spare = Spare::new().map_err(Failure::SocketNotSet)?;
    thread::scope(|scope| {
        let mut runs: Vec<(ScopedJoinHandle<_>, bool)> = Vec::new();
        loop {
            let no_program_waits = match agent.listener.accept() {
                Ok((connection, _)) => {
                    agent
                        .desk
                        .note_that_it_serves_a_run_with_its_own_keys(runs.iter().any(
                            |(serving, holds_a_key_for_itself)| {
                                *holds_a_key_for_itself && !serving.is_finished()
                            },
                        ));
                    let served = serve_a_program(connection, &mut agent, parts);
                    agent.desk.forget_the_approval_of_the_opening();
                    match served {
                        Ok(Next::GoOn) => {}
                        Ok(Next::Start(run)) => {
                            let holds_a_key_for_itself = run.granted.holds_a_key_for_itself;
                            match thread::Builder::new()
                                .spawn_scoped(scope, move || serve_a_run(*run, parts))
                            {
                                Ok(serving) => runs.push((serving, holds_a_key_for_itself)),
                                Err(cause) => {
                                    writeln!(log, "{cause}").map_err(Failure::LogNotWritten)?;
                                }
                            }
                        }
                        Ok(Next::Close) => break,
                        Err(cause) => writeln!(log, "{cause}").map_err(Failure::LogNotWritten)?,
                    }
                    false
                }
                Err(cause) if cause.kind() == io::ErrorKind::WouldBlock => {
                    thread::sleep(PAUSE_BETWEEN_LOOKS);
                    true
                }
                Err(cause) if open_files::is_a_want_of_open_files(&cause) => {
                    let refused = refusal_for_want_of_open_files(
                        cause,
                        || agent.listener.accept().map(drop),
                        &mut spare,
                    );
                    writeln!(log, "{refused}").map_err(Failure::LogNotWritten)?;
                    false
                }
                Err(cause) => return Err(Failure::NotAccepted(cause)),
            };
            let (ended, still): (Vec<_>, Vec<_>) = runs
                .into_iter()
                .partition(|(serving, _)| serving.is_finished());
            runs = still;
            write_the_troubles_of(ended, log)?;
            agent.desk.close_those_that_ended((parts.clock)());
            let has_nothing_to_serve = agent.desk.holds_nothing() && runs.is_empty();
            if no_program_waits && !agent.waits_for_its_first_ask && has_nothing_to_serve {
                break;
            }
        }
        let stopped = agent
            .stops
            .iter()
            .filter(|stop| stop.send(()).is_ok())
            .count();
        write_the_troubles_of(runs, log)?;
        writeln!(log, "닫았습니다. 멈춘 실행: {stopped}").map_err(Failure::LogNotWritten)
    })
}
