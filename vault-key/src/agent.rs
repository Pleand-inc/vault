use crate::keys::{label_of, Key, Level};
use crate::open_files::{self, Spare};
use crate::opening::{opened_by_a_presence, Approval, Open};
use crate::parts::Parts;
use crate::protocol::{Act, Answer, Ask, Names, Why};
use crate::record::{self, By, FirstLine, KeyOfALine, Refusal};
use crate::serving::{
    new_id, refusal_for_want_of_open_files, serve_a_run, trouble, write_an_answer, Granted,
    KeysOfARun, Program, RunOfAProgram, StandingAt, MOST_BYTES_OF_AN_ASK, PAUSE_BETWEEN_LOOKS,
    TROUBLE_OF_A_THREAD_THAT_STOPPED,
};
use std::fmt;
use std::fs::{self, DirBuilder, File, Permissions};
use std::io::{self, BufRead, BufReader, Write};
use std::iter;
use std::os::unix::fs::{DirBuilderExt, PermissionsExt};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::Path;
use std::sync::mpsc::{self, Sender};
use std::thread::{self, ScopedJoinHandle};
use std::time::{Duration, Instant, SystemTime, SystemTimeError};

const TIME_TO_ASK: Duration = Duration::from_secs(5);
const MODE_OF_ITS_OWNER_ALONE: u32 = 0o700;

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

enum Way {
    ByAPresence,
    ByAGivenKey,
}

struct Asked {
    act: Act,
    names: Names,
    program: Option<String>,
    standing: Option<StandingAt>,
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

fn waits_for_its_first_ask(way: &Way) -> bool {
    match way {
        Way::ByAPresence => true,
        Way::ByAGivenKey => false,
    }
}

fn open_keys_now(open: Option<Open>, parts: &Parts) -> Option<Open> {
    open.filter(|open| (parts.clock)() < open.until)
}

struct Desk {
    listener: UnixListener,
    open: Option<Open>,
    approval_of_the_opening: Option<Approval>,
    stops: Vec<Sender<()>>,
    waits_for_its_first_ask: bool,
    way: Way,
}

fn why_of_the_record(failure: &record::Failure) -> Why {
    Why::NotRecorded {
        message: failure.to_string(),
    }
}

fn check_the_record(parts: &Parts) -> Result<(), Why> {
    record::check_that_it_can_be_written(&parts.places.record_file)
        .map_err(|failure| why_of_the_record(&failure))
}

fn file_name_of(program: &str) -> Option<String> {
    Path::new(program)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
}

impl Asked {
    fn line_with(&self, id: String, now: SystemTime) -> Result<FirstLine, Why> {
        Ok(FirstLine {
            id,
            time: record::utc_of(now).map_err(|failure| why_of_the_record(&failure))?,
            act: self.act,
            environment: self.names.environment.clone(),
            keys: record::keys_of_a_refusal(&self.names),
            refused: None,
            program: self.program.as_deref().and_then(file_name_of),
        })
    }

    fn write_its_refusal(&self, why: &Why, parts: &Parts) -> Result<(), Why> {
        let line = FirstLine {
            refused: Some(Refusal::from(why)),
            ..self.line_with(new_id()?, (parts.clock)())?
        };
        record::write_a_first_line(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))
    }

    fn refused(&self, why: Why, parts: &Parts) -> Why {
        match self.write_its_refusal(&why, parts) {
            Ok(()) => why,
            Err(why_it_is_not_recorded) => why_it_is_not_recorded,
        }
    }
}

impl Desk {
    fn open_for(&mut self, asked: &Asked, parts: &Parts) -> Result<(), Why> {
        if self.open.is_some() {
            return Ok(());
        }
        match self.way {
            Way::ByAGivenKey => Err(Why::KeysNotOpen),
            Way::ByAPresence => {
                let (open, approval) = opened_by_a_presence(&asked.names, parts)?;
                self.open = Some(open);
                self.approval_of_the_opening = approval;
                Ok(())
            }
        }
    }

    fn opened(&mut self, asked: &Asked, parts: &Parts) -> Result<(), Why> {
        check_the_record(parts)?;
        self.open_for(asked, parts)
            .map_err(|why| asked.refused(why, parts))
    }

    fn keys_for(&mut self, asked: &Asked, parts: &Parts) -> Result<KeysOfARun, Why> {
        let open = self.open.as_mut().ok_or(Why::KeysNotOpen)?;
        if asked.act == Act::Run {
            if let Some(approval) = self.approval_of_the_opening.take() {
                open.approvals.add(approval);
            }
        }
        let (first, then) = open.keys_named(&asked.names)?;
        let mut approved_until: Option<SystemTime> = None;
        for key in iter::once(&first)
            .chain(&then)
            .filter(|key| key.level == Level::Asked)
        {
            if asked.act == Act::Stand {
                return Err(Why::AskedKeyAtAStandingAddress {
                    name: label_of(&key.name, key.environment.as_deref()),
                });
            }
            let until = open.until_when_the_key_is_approved(key, parts)?;
            approved_until = Some(approved_until.map_or(until, |before| before.min(until)));
        }
        if (parts.clock)() >= open.until {
            return Err(Why::KeysNotOpen);
        }
        Ok(KeysOfARun {
            first,
            then,
            until: open.until,
            approved_until,
        })
    }

    fn key_of_a_line(&self, key: &Key) -> KeyOfALine {
        let by = match (&self.way, key.level) {
            (Way::ByAGivenKey, _) => By::Code,
            (Way::ByAPresence, Level::Asked) => By::Presence,
            (Way::ByAPresence, Level::Open) => By::Window,
        };
        KeyOfALine {
            name: key.name.clone(),
            level: Some(key.level),
            by: Some(by),
        }
    }

    fn let_through(&mut self, asked: &Asked, parts: &Parts) -> Result<(Granted, FirstLine), Why> {
        let keys = self.keys_for(asked, parts)?;
        let keys_of_the_line = iter::once(&keys.first)
            .chain(&keys.then)
            .map(|key| self.key_of_a_line(key))
            .collect();
        let granted = Granted::of(keys, asked.standing.as_ref())?;
        let line = FirstLine {
            keys: keys_of_the_line,
            ..asked.line_with(granted.id.clone(), (parts.clock)())?
        };
        Ok((granted, line))
    }

    fn granted(&mut self, asked: &Asked, parts: &Parts) -> Result<Granted, Why> {
        check_the_record(parts)?;
        let (granted, line) = self
            .let_through(asked, parts)
            .map_err(|why| asked.refused(why, parts))?;
        record::write_a_first_line(&parts.places.record_file, &line)
            .map_err(|failure| why_of_the_record(&failure))?;
        Ok(granted)
    }

    fn state(&self) -> Answer {
        self.told_when_open(|open| {
            open.unix_time_of_its_end()
                .map(|unix_time| Answer::OpenUntil { unix_time })
        })
    }

    fn state_of_keys(&self, now: SystemTime) -> Answer {
        self.told_when_open(|open| {
            Ok(Answer::KeysOpenUntil {
                unix_time: open.unix_time_of_its_end()?,
                asked_keys: open.asked_keys_of_a_code(now)?,
            })
        })
    }

    fn told_when_open(&self, tell: impl Fn(&Open) -> Result<Answer, SystemTimeError>) -> Answer {
        match self.open.as_ref().map(tell) {
            None => Answer::NotOpen,
            Some(Ok(answer)) => answer,
            Some(Err(cause)) => Answer::Refused {
                why: trouble(format!("키가 닫히는 때를 읽지 못했습니다: {cause}")),
            },
        }
    }
}

fn asked_by_an_older_program(act: Act, name: &str, then: &[String]) -> Asked {
    Asked {
        act,
        names: Names {
            name: name.to_owned(),
            then: then.to_vec(),
            environment: None,
        },
        program: None,
        standing: None,
    }
}

fn answer_to_an_opening(opened: Result<(), Why>) -> (Answer, Option<Granted>) {
    match opened {
        Ok(()) => (Answer::Opened, None),
        Err(why) => (Answer::Refused { why }, None),
    }
}

fn answer_to_a_run(granted: Result<Granted, Why>) -> (Answer, Option<Granted>) {
    match granted {
        Ok(granted) => (granted.answer(), Some(granted)),
        Err(why) => (Answer::Refused { why }, None),
    }
}

fn answer_to(ask: Ask, desk: &mut Desk, parts: &Parts) -> (Answer, Option<Granted>) {
    desk.open = open_keys_now(desk.open.take(), parts);
    match ask {
        Ask::Open { name } => answer_to_an_opening(
            desk.opened(&asked_by_an_older_program(Act::Run, &name, &[]), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::Run { name } => answer_to_a_run(
            desk.granted(&asked_by_an_older_program(Act::Run, &name, &[]), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::RunOfKeys { name, then } => answer_to_a_run(
            desk.granted(&asked_by_an_older_program(Act::Run, &name, &then), parts)
                .map_err(Why::for_an_older_program),
        ),
        Ask::Stand {
            name,
            then,
            port,
            token,
        } => {
            let asked = Asked {
                standing: Some(StandingAt { port, token }),
                ..asked_by_an_older_program(Act::Stand, &name, &then)
            };
            answer_to_a_run(
                desk.granted(&asked, parts)
                    .map_err(Why::for_an_older_program),
            )
        }
        Ask::State => (desk.state(), None),
        Ask::OpenFor {
            act,
            names,
            program,
        } => {
            let asked = Asked {
                act,
                names,
                program,
                standing: None,
            };
            answer_to_an_opening(desk.opened(&asked, parts))
        }
        Ask::RunOfNames { names, program } => {
            let asked = Asked {
                act: Act::Run,
                names,
                program,
                standing: None,
            };
            answer_to_a_run(desk.granted(&asked, parts))
        }
        Ask::StandOfNames { names, port, token } => {
            let asked = Asked {
                act: Act::Stand,
                names,
                program: None,
                standing: Some(StandingAt { port, token }),
            };
            answer_to_a_run(desk.granted(&asked, parts))
        }
        Ask::EndRun { .. } => (Answer::Unknown, None),
        Ask::StateOfKeys => (desk.state_of_keys((parts.clock)()), None),
        Ask::Close => (Answer::Closed, None),
    }
}

fn line_of_an_ask(lines: &mut BufReader<UnixStream>, until: Instant) -> io::Result<Vec<u8>> {
    let mut line = Vec::new();
    loop {
        let left = until.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(io::Error::new(
                io::ErrorKind::TimedOut,
                "프로그램의 요청이 제때 오지 않았습니다",
            ));
        }
        lines.get_ref().set_read_timeout(Some(left))?;
        let first = lines
            .fill_buf()?
            .split_inclusive(|byte| *byte == b'\n')
            .next()
            .unwrap_or_default();
        let taken = first.len();
        line.extend_from_slice(first);
        lines.consume(taken);
        if line.len() > MOST_BYTES_OF_AN_ASK {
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

fn serve_a_program(connection: UnixStream, desk: &mut Desk, parts: &Parts) -> io::Result<Next> {
    connection.set_nonblocking(false)?;
    let mut lines = BufReader::new(connection);
    let mut until = Instant::now() + TIME_TO_ASK;
    desk.approval_of_the_opening = None;
    loop {
        let line = line_of_an_ask(&mut lines, until)?;
        if line.is_empty() {
            return Ok(Next::GoOn);
        }
        desk.waits_for_its_first_ask = false;
        let Ok(ask) = serde_json::from_slice::<Ask>(&line) else {
            write_an_answer(lines.get_mut(), &Answer::Unknown)?;
            continue;
        };
        let closes = matches!(ask, Ask::Close);
        let asked_at = Instant::now();
        let (answer, granted) = answer_to(ask, desk, parts);
        until += asked_at.elapsed();
        let answered = write_an_answer(lines.get_mut(), &answer);
        if let Some(granted) = granted {
            let (stop_sender, stop) = mpsc::channel();
            lines.get_ref().set_nonblocking(true)?;
            desk.stops.push(stop_sender);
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
    runs: Vec<ScopedJoinHandle<'_, Vec<String>>>,
    log: &mut dyn Write,
) -> Result<(), Failure> {
    for run in runs {
        let troubles = run
            .join()
            .unwrap_or_else(|_panic| vec![String::from(TROUBLE_OF_A_THREAD_THAT_STOPPED)]);
        for trouble in troubles {
            writeln!(log, "{trouble}").map_err(Failure::LogNotWritten)?;
        }
    }
    Ok(())
}

fn desk_at(listener: &UnixListener, open: Option<Open>, way: Way) -> Result<Desk, Failure> {
    let listener = listener.try_clone().map_err(Failure::SocketNotSet)?;
    listener
        .set_nonblocking(true)
        .map_err(Failure::SocketNotSet)?;
    Ok(Desk {
        listener,
        open,
        approval_of_the_opening: None,
        stops: Vec::new(),
        waits_for_its_first_ask: waits_for_its_first_ask(&way),
        way,
    })
}

pub fn serve(listener: &UnixListener, parts: &Parts, log: &mut dyn Write) -> Result<(), Failure> {
    serve_at(desk_at(listener, None, Way::ByAPresence)?, parts, log)
}

pub fn hold(listener: &UnixListener, open: Open, parts: &Parts) -> Result<(), Failure> {
    serve_at(
        desk_at(listener, Some(open), Way::ByAGivenKey)?,
        parts,
        &mut io::sink(),
    )
}

fn serve_at(mut desk: Desk, parts: &Parts, log: &mut dyn Write) -> Result<(), Failure> {
    let mut spare = Spare::new().map_err(Failure::SocketNotSet)?;
    thread::scope(|scope| {
        let mut runs = Vec::new();
        loop {
            let no_program_waits = match desk.listener.accept() {
                Ok((connection, _)) => {
                    match serve_a_program(connection, &mut desk, parts) {
                        Ok(Next::GoOn) => {}
                        Ok(Next::Start(run)) => {
                            match thread::Builder::new()
                                .spawn_scoped(scope, move || serve_a_run(*run, parts))
                            {
                                Ok(serving) => runs.push(serving),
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
                        || desk.listener.accept().map(drop),
                        &mut spare,
                    );
                    writeln!(log, "{refused}").map_err(Failure::LogNotWritten)?;
                    false
                }
                Err(cause) => return Err(Failure::NotAccepted(cause)),
            };
            let (ended, still): (Vec<_>, Vec<_>) =
                runs.into_iter().partition(ScopedJoinHandle::is_finished);
            runs = still;
            write_the_troubles_of(ended, log)?;
            desk.open = open_keys_now(desk.open.take(), parts);
            let has_nothing_to_serve = desk.open.is_none() && runs.is_empty();
            if no_program_waits && !desk.waits_for_its_first_ask && has_nothing_to_serve {
                break;
            }
        }
        let stopped = desk
            .stops
            .iter()
            .filter(|stop| stop.send(()).is_ok())
            .count();
        write_the_troubles_of(runs, log)?;
        writeln!(log, "닫았습니다. 멈춘 실행: {stopped}").map_err(Failure::LogNotWritten)
    })
}
