use crate::added_keys::{self, Fields};
use crate::added_run::{self, Runner};
use crate::adding::{self, lines_of_the_keys, AddedKeysHere, Adder, Named};
use crate::agent;
use crate::asking::{self, AskerOfARun};
use crate::asking_a_device::{Asker, Fault};
use crate::asking_for_a_login::EndOfAnAsking;
use crate::client::{self, Stand, State, Surroundings};
use crate::command::{Act, ActOnTheConnection, Misuse};
use crate::connection;
use crate::enclave::HelperProgram;
use crate::enroll;
use crate::hold;
use crate::listing::Listing;
use crate::news::News;
use crate::offers::{Moment, Sent};
use crate::open_files;
use crate::parts::Parts;
use crate::places::{self, places, places_with, Places, PlacesOfAConnection};
use crate::protocol::{Names, Why};
use crate::question::NamedKey;
use crate::record;
use crate::request_for_a_login::{self, Received};
use crate::sender::{self, Sender};
use crate::signals::{self, Heard};
use crate::standing;
use crate::state::{
    self, local_time_now, local_time_of, words_of_each_open_key, WORDS_OF_CLOSED_KEYS,
    WORDS_OF_KEYS_OF_AN_OLDER_PROCESS,
};
use rustix::process::Pid;
use serde::Serialize;
use signal_hook::consts::{SIGINT, SIGTERM};
use signal_hook::iterator::Signals;
use std::env;
use std::fmt;
use std::fs;
use std::io::{self, Read, Write};
use std::os::unix::net::UnixListener;
use std::os::unix::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::mpsc::{self, Receiver, SendError};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime};
use zeroize::Zeroizing;

pub const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;
const STATUS_OF_CLOSED_KEYS: u8 = 3;
const TRIES_TO_HOLD_THE_SOCKET: u32 = 3;
const PAUSE_BETWEEN_LOOKS_AT_THE_RELAY: Duration = Duration::from_millis(100);

#[derive(Clone)]
pub struct Program {
    pub file: PathBuf,
    pub words_of_the_agent: Vec<String>,
    pub helper: HelperProgram,
}

#[derive(Debug)]
pub enum Failure {
    Misuse(Misuse),
    NoHome,
    Places(places::Failure),
    Enroll(enroll::Failure),
    Client(client::Failure),
    EnrollmentAsked(client::Failure, PathBuf),
    Asking(asking::Failure),
    AddedRun(added_run::Failure),
    Adding(adding::Failure),
    Agent(agent::Failure),
    Sender(sender::Failure),
    Hold(hold::Failure),
    KeysHeldByAnother,
    State(state::Failure),
    Standing(standing::Failure),
    SignalsNotHeard(io::Error),
    EndedByASignal(i32),
    Record(record::Failure),
    LinesNotPrinted(io::Error),
    RequestNotRead(io::Error),
    Connection(connection::Failure),
    AnswerNotWrittenAsJson(serde_json::Error),
    NoOriginOfAPage,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Misuse(cause) => write!(formatter, "{cause}"),
            Self::NoHome => formatter.write_str("HOME 이 없어 설정 폴더를 찾지 못했습니다."),
            Self::Places(cause) => write!(formatter, "{cause}."),
            Self::Enroll(cause) => write!(formatter, "등록하지 못했습니다. {cause}."),
            Self::Client(cause) => write!(formatter, "{cause}"),
            Self::Asking(cause) => write!(formatter, "{cause}"),
            Self::AddedRun(cause) => write!(formatter, "{cause}"),
            Self::Adding(cause) => write!(formatter, "{cause}."),
            Self::EnrollmentAsked(cause, vault) => write!(
                formatter,
                "{cause}\n이 vault 의 경로는 {} 입니다. 그 경로로 실행하세요.",
                vault.display()
            ),
            Self::Agent(cause) => write!(formatter, "{cause}."),
            Self::Sender(cause) => write!(formatter, "{cause}."),
            Self::Hold(cause) => write!(formatter, "키를 열지 못했습니다. {cause}."),
            Self::KeysHeldByAnother => formatter.write_str(
                "키를 열지 못했습니다. 다른 프로세스가 키를 쥐고 있습니다. vault key lock 으로 닫은 뒤 다시 실행하세요.",
            ),
            Self::State(cause) => write!(formatter, "{cause}."),
            Self::Standing(cause) => write!(formatter, "고정 주소를 열지 않았습니다. {cause}."),
            Self::SignalsNotHeard(cause) => write!(
                formatter,
                "고정 주소를 열지 않았습니다. 신호를 받을 준비를 하지 못했습니다: {cause}."
            ),
            Self::EndedByASignal(signal) => write!(formatter, "신호 {signal} 을 받아 끝냅니다."),
            Self::Record(cause) => write!(formatter, "{cause}."),
            Self::LinesNotPrinted(cause) => {
                write!(formatter, "표준 출력에 쓰지 못했습니다: {cause}.")
            }
            Self::RequestNotRead(cause) => {
                write!(formatter, "표준 입력의 요청을 읽지 못했습니다: {cause}.")
            }
            Self::Connection(cause) => write!(formatter, "{cause}."),
            Self::AnswerNotWrittenAsJson(cause) => {
                write!(formatter, "답을 만들지 못했습니다: {cause}.")
            }
            Self::NoOriginOfAPage => formatter.write_str("요청의 형식이 아닙니다."),
        }
    }
}

impl Failure {
    #[must_use]
    pub fn status(&self) -> u8 {
        match self {
            Self::Misuse(_)
            | Self::NoOriginOfAPage
            | Self::Enroll(enroll::Failure::NoTerminal(_)) => STATUS_OF_A_MISUSE,
            Self::Connection(cause) if cause.is_of_the_request() => STATUS_OF_A_MISUSE,
            Self::Adding(cause) if cause.is_a_misuse() => STATUS_OF_A_MISUSE,
            Self::AddedRun(added_run::Failure::Refused(refused))
                if refused.is_of_the_form_of_the_run() =>
            {
                STATUS_OF_A_MISUSE
            }
            Self::NoHome
            | Self::Places(_)
            | Self::Enroll(
                enroll::Failure::VaultNotRead(_)
                | enroll::Failure::Vault(_)
                | enroll::Failure::Presence(_),
            )
            | Self::Client(_)
            | Self::EnrollmentAsked(..)
            | Self::Asking(_)
            | Self::AddedRun(_)
            | Self::Adding(_)
            | Self::Agent(_)
            | Self::Sender(_)
            | Self::Hold(_)
            | Self::KeysHeldByAnother
            | Self::State(_)
            | Self::Standing(_)
            | Self::SignalsNotHeard(_)
            | Self::EndedByASignal(_)
            | Self::Record(_)
            | Self::LinesNotPrinted(_)
            | Self::RequestNotRead(_)
            | Self::Connection(_)
            | Self::AnswerNotWrittenAsJson(_) => STATUS_OF_A_FAILURE,
        }
    }
}

fn home_of_this_user() -> Result<PathBuf, Failure> {
    env::var_os("HOME")
        .map(PathBuf::from)
        .ok_or(Failure::NoHome)
}

fn places_of_this_user() -> Result<Places, Failure> {
    let home = home_of_this_user()?;
    let variable_of_the_vault_file = env::var("VAULT_FILE").ok();
    places(&home, variable_of_the_vault_file.as_deref()).map_err(Failure::Places)
}

type FirstSignal = JoinHandle<Option<i32>>;

struct SurroundingsOfThisMac {
    program: Program,
    lines: mpsc::Sender<Line>,
    first_signal: Option<FirstSignal>,
}

enum Line {
    OfTheOutput(String),
    OfTheErrors(String),
}

fn write_each_while_it_is_read(lines: Receiver<Line>) {
    let mut output_is_read = true;
    let mut errors_are_read = true;
    for line in lines {
        match line {
            Line::OfTheOutput(text) => {
                output_is_read = output_is_read && writeln!(io::stdout(), "{text}").is_ok();
            }
            Line::OfTheErrors(text) => {
                errors_are_read = errors_are_read && writeln!(io::stderr(), "{text}").is_ok();
            }
        }
    }
}

fn start_an_agent_that_is_waited_for(program: &Program) -> io::Result<()> {
    let mut agent = Command::new(fs::canonicalize(&program.file)?)
        .args(&program.words_of_the_agent)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .process_group(0)
        .spawn()?;
    thread::spawn(move || agent.wait());
    Ok(())
}

impl Surroundings for SurroundingsOfThisMac {
    fn start_the_agent(&self) -> io::Result<()> {
        start_an_agent_that_is_waited_for(&self.program)
    }

    fn tell(&self, news: &News) {
        let text = news.to_string();
        let line = match news {
            News::Stands { .. } | News::LoginWaitsForItsTurn | News::LoginWaitsForAnApproval => {
                Line::OfTheOutput(text)
            }
            News::KeysClosedByTheUpdate
            | News::EndNotRecorded { .. }
            | News::WaitsForAnotherRun
            | News::WaitsForAnApproval { .. }
            | News::ServerNotReached { .. }
            | News::ConnectionEnded { .. }
            | News::RunNotRecorded { .. }
            | News::KeysClosed { .. }
            | News::AskingAgain { .. }
            | News::KeptKeysUsed { .. }
            | News::KeyHandedOver { .. }
            | News::KeptKeysNamed { .. }
            | News::AllowedKeysNotSeen
            | News::NotPassed { .. } => Line::OfTheErrors(text),
        };
        if let Err(SendError(Line::OfTheOutput(text) | Line::OfTheErrors(text))) =
            self.lines.send(line)
        {
            eprintln!("{text}");
        }
    }

    fn wait(&self, pause: Duration, goes_on: &dyn Fn() -> bool) {
        let until = Instant::now() + pause;
        loop {
            let left = until.saturating_duration_since(Instant::now());
            if left.is_zero() || !goes_on() {
                return;
            }
            thread::sleep(left.min(PAUSE_BETWEEN_LOOKS_AT_THE_RELAY));
        }
    }

    fn is_told_to_end(&self) -> bool {
        self.first_signal
            .as_ref()
            .is_some_and(JoinHandle::is_finished)
    }
}

fn with_its_news_written<Ended>(
    act: impl FnOnce(SurroundingsOfThisMac) -> Ended,
    program: &Program,
    first_signal: Option<FirstSignal>,
) -> Ended {
    let (lines, told) = mpsc::channel();
    let surroundings = SurroundingsOfThisMac {
        program: program.clone(),
        lines,
        first_signal,
    };
    thread::scope(|writing| {
        writing.spawn(move || write_each_while_it_is_read(told));
        act(surroundings)
    })
}

fn first_signal_to_end() -> io::Result<FirstSignal> {
    let mut signals = Signals::new([SIGINT, SIGTERM])?;
    thread::Builder::new().spawn(move || signals.forever().next())
}

fn signal_of(first_signal: Option<FirstSignal>) -> Option<i32> {
    first_signal.and_then(|signal| signal.join().ok().flatten())
}

fn parts_of(places: Places, program: &Program) -> Result<Parts, Failure> {
    Ok(Parts {
        places,
        enclave: Box::new(program.helper.clone()),
        sender: Sender::of_the_web().map_err(Failure::Sender)?,
        clock: Box::new(SystemTime::now),
    })
}

fn serve_as_the_agent(program: &Program) -> Result<u8, Failure> {
    let places = places_of_this_user()?;
    open_files::raise_the_limit();
    let Some(listener) = agent::listener_at(&places.socket).map_err(Failure::Agent)? else {
        return Ok(0);
    };
    agent::serve(&listener, &parts_of(places, program)?, &mut io::sink())
        .map(|()| 0)
        .map_err(Failure::Agent)
}

fn listener_in_place_of_an_older_process(
    socket: &Path,
    surroundings: &SurroundingsOfThisMac,
) -> Result<UnixListener, Failure> {
    for _ in 0..TRIES_TO_HOLD_THE_SOCKET {
        if let Some(listener) = agent::listener_at(socket).map_err(Failure::Agent)? {
            return Ok(listener);
        }
        if !client::end_an_older_process_at(socket, surroundings).map_err(Failure::Client)? {
            break;
        }
    }
    Err(Failure::KeysHeldByAnother)
}

fn hold_the_keys(vault_file: PathBuf, program: &Program) -> Result<u8, Failure> {
    let places = places_with(vault_file, &home_of_this_user()?);
    open_files::raise_the_limit();
    let key = hold::key_on(&io::stdin()).map_err(Failure::Hold)?;
    let parts = parts_of(places, program)?;
    let open = hold::opened_by(&key, &parts).map_err(Failure::Hold)?;
    let listener = with_its_news_written(
        |surroundings| listener_in_place_of_an_older_process(&parts.places.socket, &surroundings),
        program,
        None,
    )?;
    hold::say_that_the_keys_are_open_and_close_the_output().map_err(Failure::Hold)?;
    agent::hold(&listener, open, &parts)
        .map(|()| 0)
        .map_err(Failure::Agent)
}

fn tell_the_state(places: &Places) -> Result<u8, Failure> {
    let state = client::state(&places.socket).map_err(Failure::Client)?;
    let now = local_time_now().map_err(Failure::State)?;
    let words = match state {
        State::Closed | State::HeldForALoginAlone | State::HeldForARunAlone => {
            println!("{WORDS_OF_CLOSED_KEYS}");
            return Ok(STATUS_OF_CLOSED_KEYS);
        }
        State::HeldByAProcessThatTakesNoKeys(window)
            if connection::of_each_account(places)
                .map_err(Failure::Connection)?
                .is_empty() =>
        {
            words_of_each_open_key((Some(&window), None, &[]), now, &local_time_of)
        }
        State::HeldByAnOlderProcess | State::HeldByAProcessThatTakesNoKeys(_) => {
            println!("{WORDS_OF_KEYS_OF_AN_OLDER_PROCESS}");
            return Ok(STATUS_OF_CLOSED_KEYS);
        }
        State::Open {
            window,
            keys_with_their_own_ends,
            keys_of_devices,
        } => words_of_each_open_key(
            (
                window.as_ref(),
                keys_with_their_own_ends.as_deref(),
                &keys_of_devices,
            ),
            now,
            &local_time_of,
        ),
    };
    for line in words.map_err(Failure::State)? {
        println!("{line}");
    }
    Ok(0)
}

fn print_the_record(count: usize, record_file: &Path) -> Result<u8, Failure> {
    let lines = record::last_lines(record_file, count).map_err(Failure::Record)?;
    if lines.is_empty() {
        eprintln!("기록된 실행이 없습니다.");
    }
    io::stdout()
        .write_all(&lines)
        .map(|()| 0)
        .map_err(Failure::LinesNotPrinted)
}

fn print_as_json(answer: &impl Serialize) -> Result<(), Failure> {
    let text = serde_json::to_string(answer)
        .map(Zeroizing::new)
        .map_err(Failure::AnswerNotWrittenAsJson)?;
    writeln!(io::stdout(), "{}", *text).map_err(Failure::LinesNotPrinted)
}

fn request_on_the_input() -> Result<Vec<u8>, Failure> {
    let mut request = Vec::new();
    io::stdin()
        .read_to_end(&mut request)
        .map_err(Failure::RequestNotRead)?;
    Ok(request)
}

fn request_about_an_account() -> Result<(PlacesOfAConnection, Vec<u8>), Failure> {
    let request = request_on_the_input()?;
    let places = connection::places_that_are_asked_for(&places_of_this_user()?, &request)
        .map_err(Failure::Connection)?;
    Ok((places, request))
}

fn tell_the_connection() -> Result<u8, Failure> {
    let (places, _) = request_about_an_account()?;
    let status = connection::status(&places).map_err(Failure::Connection)?;
    print_as_json(&status).map(|()| 0)
}

fn make_the_keys_of_a_connection(program: &Program) -> Result<u8, Failure> {
    let (places, _) = request_about_an_account()?;
    let keys = connection::new_keys(&places, &program.helper).map_err(Failure::Connection)?;
    print_as_json(&keys).map(|()| 0)
}

fn connect_this_mac(program: &Program) -> Result<u8, Failure> {
    let (places, request) = request_about_an_account()?;
    connection::connect(&places, &program.helper, &request)
        .map(|()| 0)
        .map_err(Failure::Connection)
}

fn keep_the_settings_of_the_owners() -> Result<u8, Failure> {
    let (places, request) = request_about_an_account()?;
    connection::keep_the_settings(&places, &request)
        .map(|()| 0)
        .map_err(Failure::Connection)
}

fn forget_the_connection() -> Result<u8, Failure> {
    let (places, request) = request_about_an_account()?;
    connection::forget(&places, &request)
        .map(|()| 0)
        .map_err(Failure::Connection)
}

fn failure_of_a_run(failure: client::Failure, program: &Program) -> Failure {
    let asks_for_an_enrollment = matches!(
        &failure,
        client::Failure::NotEnrolledAfterTheUpdate
            | client::Failure::Refused(Why::NotEnrolled | Why::PresenceStale)
    );
    if asks_for_an_enrollment {
        let file = fs::canonicalize(&program.file).unwrap_or_else(|_gone| program.file.clone());
        Failure::EnrollmentAsked(failure, file)
    } else {
        Failure::Client(failure)
    }
}

fn asker_of_this_mac(program: &Program) -> Result<Asker, Failure> {
    Ok(Asker {
        places: places_of_this_user()?,
        helper: program.helper.clone(),
        sender: Sender::of_the_web().map_err(Failure::Sender)?,
        clock: Box::new(SystemTime::now),
    })
}

fn runner_of_this_mac(program: &Program) -> Result<Runner, Failure> {
    Ok(Runner {
        asker: AskerOfARun {
            asker: asker_of_this_mac(program)?,
            hear_signals: Box::new(signals::hear),
        },
        parts: parts_of(places_of_this_user()?, program)?,
    })
}

fn failure_of_an_added_run(failure: added_run::Failure, program: &Program) -> Failure {
    match failure {
        added_run::Failure::Asking(asking::Failure::Client(failure)) => {
            failure_of_a_run(failure, program)
        }
        added_run::Failure::Asking(
            failure @ (asking::Failure::Ended(_) | asking::Failure::Fault(_)),
        ) => Failure::Asking(failure),
        failure @ (added_run::Failure::Refused(_)
        | added_run::Failure::NoKeyBesideAddedKeys { .. }) => Failure::AddedRun(failure),
    }
}

fn stand(names: Names, program: &Program) -> Result<u8, Failure> {
    open_files::raise_the_limit();
    let runner = runner_of_this_mac(program)?;
    if let Some(refused) = runner.refused_for_the_form_of_a_standing_address(&names) {
        return Err(failure_of_an_added_run(refused, program));
    }
    let standing =
        standing::standing_in(&runner.parts.places.settings_file).map_err(Failure::Standing)?;
    let order = Stand {
        names,
        standing,
        added_keys: Vec::new(),
    };
    let first_signal = first_signal_to_end().map_err(Failure::SignalsNotHeard)?;
    let (failure, first_signal) = with_its_news_written(
        |surroundings| {
            let failure = runner.stand(order, &surroundings);
            (failure, surroundings.first_signal)
        },
        program,
        Some(first_signal),
    );
    let was_told_to_end = matches!(
        failure,
        added_run::Failure::Asking(asking::Failure::Client(client::Failure::ToldToEnd))
    );
    let signal = if was_told_to_end {
        signal_of(first_signal)
    } else {
        None
    };
    Err(signal.map_or_else(
        || failure_of_an_added_run(failure, program),
        Failure::EndedByASignal,
    ))
}

fn first_word_of_the_command_line_of(process: Pid) -> Option<String> {
    let line = fs::read(format!("/proc/{}/cmdline", process.as_raw_nonzero())).ok()?;
    let word = line.split(|byte| *byte == 0).next()?;
    String::from_utf8(word.to_vec())
        .ok()
        .filter(|word| !word.is_empty())
}

fn name_that_ps_gives_of(process: Pid) -> Option<String> {
    let named = Command::new("/bin/ps")
        .args(["-o", "comm=", "-p"])
        .arg(process.as_raw_nonzero().to_string())
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    let name = String::from_utf8(named.stdout).ok()?;
    Some(name.trim().to_owned()).filter(|name| !name.is_empty())
}

fn name_of_the_program_that_started_this_one() -> Option<String> {
    let parent = rustix::process::getppid()?;
    first_word_of_the_command_line_of(parent).or_else(|| name_that_ps_gives_of(parent))
}

fn added_keys_of_this_mac() -> Result<AddedKeysHere, Failure> {
    let places = places_of_this_user()?;
    Ok(AddedKeysHere {
        file: places.added_keys_file,
        record_file: places.record_file,
        now: SystemTime::now(),
        program: name_of_the_program_that_started_this_one(),
    })
}

fn tell_beside_the_line(sent: &Sent) {
    for news in &sent.news {
        eprintln!("{news}");
    }
}

fn add_a_key((fields, stays_here): (&Fields, bool), program: &Program) -> Result<u8, Failure> {
    let asker = asker_of_this_mac(program)?;
    let offer = if stays_here {
        None
    } else {
        asker.new_offer_of(fields)
    };
    let adder = Adder {
        keys: added_keys_of_this_mac()?,
        helper: program.helper.clone(),
        offer: offer.clone(),
    };
    let written = adder
        .add_from(fields, &io::stdin())
        .map_err(Failure::Adding)?;
    let moment = Moment::OfAnAdd(NamedKey {
        name: fields.name.clone(),
        environment: fields.environment.clone(),
    });
    let sent = asker.send_the_offers(&moment);
    tell_beside_the_line(&sent);
    println!("{}", written.line((offer.as_ref(), &sent)));
    Ok(0)
}

fn taken_back_with(named: &Named, program: &Program) -> Result<Sent, Failure> {
    let moment = Moment::OfARemoval(NamedKey {
        name: named.name.clone(),
        environment: named.environment.clone(),
    });
    Ok(asker_of_this_mac(program)?.send_the_offers(&moment))
}

fn remove_a_key<NotFound>(
    named: &Named,
    find: impl FnOnce() -> Result<Program, NotFound>,
) -> Result<u8, Failure> {
    let removed = added_keys_of_this_mac()?
        .remove(named)
        .map_err(Failure::Adding)?;
    let program = removed.offer.as_ref().and_then(|_offer| find().ok());
    let sent = program
        .and_then(|program| taken_back_with(named, &program).ok())
        .unwrap_or_default();
    tell_beside_the_line(&sent);
    println!("{}", removed.line(&sent));
    Ok(0)
}

fn listing_of_this_mac<NotFound>(
    places: &Places,
    find: impl FnOnce() -> Result<Program, NotFound>,
) -> Listing {
    let may_be_connected =
        connection::of_each_account(places).map_or(true, |accounts| !accounts.is_empty());
    let program = may_be_connected.then(find).and_then(Result::ok);
    let asker = program.and_then(|program| asker_of_this_mac(&program).ok());
    asker.map_or_else(
        || Listing {
            lines: lines_of_the_keys(
                &added_keys::of_the_form_in(&places.added_keys_file),
                Vec::new(),
                SystemTime::now(),
            ),
            beside_the_lines: Vec::new(),
        },
        |asker| asker.listing_of_the_keys(),
    )
}

fn print_the_keys<NotFound>(
    find: impl FnOnce() -> Result<Program, NotFound>,
) -> Result<u8, Failure> {
    let listing = listing_of_this_mac(&places_of_this_user()?, find);
    for line in listing.beside_the_lines {
        eprintln!("{line}");
    }
    for line in listing.lines {
        writeln!(io::stdout(), "{line}").map_err(Failure::LinesNotPrinted)?;
    }
    Ok(0)
}

fn end_of_an_asking(page: &str, heard: Heard, program: &Program) -> EndOfAnAsking {
    match asker_of_this_mac(program) {
        Ok(asker) => with_its_news_written(
            |surroundings| asker.ask_for_the_login_of(page, (&surroundings, heard)),
            program,
            None,
        ),
        Err(fault) => EndOfAnAsking::by_the_fault(&fault),
    }
}

fn ask_for_a_login(program: &Program) -> Result<u8, Failure> {
    let end = match request_for_a_login::receive(io::stdin()) {
        Ok(Received::Page(page, heard)) => end_of_an_asking(&page, heard, program),
        Ok(Received::NoOrigin) => return Err(Failure::NoOriginOfAPage),
        Ok(Received::EndedBeforeALine) => return Ok(STATUS_OF_A_FAILURE),
        Err(cause) => EndOfAnAsking::by_the_fault(&Fault::SignalsNotHeard(cause)),
    };
    for fault in &end.faults {
        eprintln!("{fault}");
    }
    if let Some(last_line) = &end.last_line {
        print_as_json(last_line)?;
    }
    Ok(if end.has_given_a_login() {
        0
    } else {
        STATUS_OF_A_FAILURE
    })
}

fn enroll_this_mac(program: &Program) -> Result<u8, Failure> {
    enroll::enroll(&places_of_this_user()?, &program.helper, &|prompt| {
        rpassword::prompt_password(prompt)
    })
    .map_err(Failure::Enroll)?;
    println!("등록했습니다. 이제 vault key run 이 Touch ID 나 Mac 비밀번호로 키를 엽니다.");
    Ok(0)
}

fn status_of_a_run(
    run: impl FnOnce(&Runner, &SurroundingsOfThisMac) -> Result<u8, added_run::Failure>,
    program: &Program,
) -> Result<u8, Failure> {
    let runner = runner_of_this_mac(program)?;
    with_its_news_written(|surroundings| run(&runner, &surroundings), program, None)
        .map_err(|failure| failure_of_an_added_run(failure, program))
}

fn lock_the_keys() -> Result<u8, Failure> {
    client::lock(&places_of_this_user()?.socket).map_err(Failure::Client)?;
    println!("키를 닫았습니다.");
    Ok(0)
}

pub fn status_when_a_needed_program_is_found<NotFound>(
    act: Act,
    find: impl FnOnce() -> Result<Program, NotFound>,
) -> Result<Result<u8, Failure>, NotFound> {
    Ok(match act {
        Act::List => print_the_keys(find),
        Act::Remove(named) => remove_a_key(&named, find),
        Act::Record { count } => {
            places_of_this_user().and_then(|places| print_the_record(count, &places.record_file))
        }
        Act::Lock => lock_the_keys(),
        Act::State => places_of_this_user().and_then(|places| tell_the_state(&places)),
        Act::AskingDevice(ActOnTheConnection::Status) => tell_the_connection(),
        Act::AskingDevice(ActOnTheConnection::Forget) => forget_the_connection(),
        Act::AskingDevice(ActOnTheConnection::Settings) => keep_the_settings_of_the_owners(),
        Act::AskingDevice(ActOnTheConnection::Keys) => make_the_keys_of_a_connection(&find()?),
        Act::AskingDevice(ActOnTheConnection::Connect) => connect_this_mac(&find()?),
        Act::AskForALogin => ask_for_a_login(&find()?),
        Act::Enroll => enroll_this_mac(&find()?),
        Act::Run(order) => status_of_a_run(
            |runner, surroundings| runner.run(order, surroundings),
            &find()?,
        ),
        Act::RunOfAValue(order) => status_of_a_run(
            |runner, surroundings| runner.run_of_a_value(&order, surroundings),
            &find()?,
        ),
        Act::Add { fields, stays_here } => add_a_key((&fields, stays_here), &find()?),
        Act::Stand(names) => stand(names, &find()?),
        Act::Agent => serve_as_the_agent(&find()?),
        Act::Hold { vault_file } => hold_the_keys(vault_file, &find()?),
    })
}
