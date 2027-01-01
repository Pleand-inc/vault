use crate::added_keys::OpenedAddedKey;
use crate::keys_of_a_device::{HandedKey, KeyForTheRun};
use crate::login_of_a_device::{HandedLogin, LoginToFill};
use crate::news::News;
use crate::place_in_the_line::PlaceInTheLine;
use crate::protocol::{Act, Answer, Ask, Names, OpenKey, OpenKeysOfTheVault, Why, Window};
use crate::relay;
use crate::standing::Standing;
use std::fmt;
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::iter;
use std::net::{AddrParseError, SocketAddr};
use std::os::unix::net::UnixStream;
use std::os::unix::process::ExitStatusExt;
use std::path::Path;
use std::process::{Command, ExitStatus};
use std::sync::mpsc::{self, SendError};
use std::thread;
use std::time::{Duration, Instant};
use zeroize::Zeroizing;

const PAUSE_BETWEEN_TRIES: Duration = Duration::from_millis(50);
const TRIES_TO_REACH_THE_AGENT: u32 = 100;
const TRIES_TO_BE_ANSWERED: u32 = 5;
const TIME_OF_AN_OLDER_PROCESS_TO_END: Duration = Duration::from_secs(10);
const TIME_TO_HEAR_OF_AN_END: Duration = Duration::from_secs(3);
const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_ABOVE_A_SIGNAL: i32 = 128;
pub const PAUSE_BEFORE_ASKING_AGAIN: Duration = Duration::from_secs(60);
const PAUSE_AFTER_THE_KEYS_CLOSED: Duration = Duration::from_secs(2);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(100);

#[derive(Debug)]
pub enum Failure {
    AgentNotStarted(io::Error),
    AgentNotReached(io::Error),
    NotAsked(io::Error),
    AskNotWritten(serde_json::Error),
    NoAnswer(io::Error),
    AnswerNotRead(serde_json::Error),
    Refused(Why),
    NotEnrolledAfterTheUpdate,
    AnotherAnswer(Answer),
    OlderProcessGoesOn,
    ProcessWithKeysOfDevicesGoesOn,
    AddressOfTheRunNotRead(AddrParseError),
    PortInUse { port: u16, cause: io::Error },
    RelayNotStarted(io::Error),
    OrderNotTaken(SendError<relay::Order>),
    RelayEnded(relay::Failure),
    ToldToEnd,
    NoCommand,
    CommandNotStarted(io::Error),
}

fn kind_of(answer: &Answer) -> &'static str {
    match answer {
        Answer::Opened => "opened",
        Answer::Run { .. } => "run",
        Answer::OpenUntil { .. } => "open-until",
        Answer::KeysOpenUntil { .. } => "keys-open-until",
        Answer::StateOfEachKey { .. } => "state-of-each-key",
        Answer::NeedsAPerson { .. } => "needs-a-person",
        Answer::LoginHeld => "login-held",
        Answer::LoginNotTaken => "login-not-taken",
        Answer::Login(_) => "login",
        Answer::NoLoginHeld => "no-login-held",
        Answer::NotOpen => "not-open",
        Answer::EndRecorded => "end-recorded",
        Answer::EndNotRecorded { .. } => "end-not-recorded",
        Answer::Closed => "closed",
        Answer::Unknown => "unknown",
        Answer::Refused { .. } => "refused",
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AgentNotStarted(cause) => {
                write!(formatter, "키를 쥐는 프로세스를 시작하지 못했습니다: {cause}")
            }
            Self::AgentNotReached(cause) => {
                write!(formatter, "키를 쥐는 프로세스에 닿지 못했습니다: {cause}")
            }
            Self::NotAsked(cause) => {
                write!(formatter, "키를 쥐는 프로세스에 요청을 보내지 못했습니다: {cause}")
            }
            Self::AskNotWritten(cause) => write!(formatter, "요청을 만들지 못했습니다: {cause}"),
            Self::NoAnswer(cause) => {
                write!(formatter, "키를 쥐는 프로세스의 답을 받지 못했습니다: {cause}")
            }
            Self::AnswerNotRead(cause) => {
                write!(formatter, "키를 쥐는 프로세스의 답을 읽지 못했습니다: {cause}")
            }
            Self::Refused(why) => write!(formatter, "{why}"),
            Self::NotEnrolledAfterTheUpdate => write!(
                formatter,
                "{}\n인증 앱에 등록한 Mac 이면 인증 앱의 새 코드로 키를 다시 여세요.",
                Why::NotEnrolled
            ),
            Self::AnotherAnswer(answer) => write!(
                formatter,
                "키를 쥐는 프로세스가 다른 답을 했습니다: {}",
                kind_of(answer)
            ),
            Self::OlderProcessGoesOn => formatter.write_str(
                "업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.",
            ),
            Self::ProcessWithKeysOfDevicesGoesOn => formatter.write_str(
                "다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.",
            ),
            Self::AddressOfTheRunNotRead(cause) => {
                write!(formatter, "키를 쥐는 프로세스가 준 주소를 읽지 못했습니다: {cause}")
            }
            Self::PortInUse { port, cause } => write!(
                formatter,
                "포트 {port} 를 열지 못했습니다: {cause}. 다른 프로그램이 쓰고 있으면 vault-key.json 의 standing.port 를 바꾸세요."
            ),
            Self::RelayNotStarted(cause) => write!(
                formatter,
                "고정 주소에서 받을 스레드를 시작하지 못했습니다: {cause}. 다시 실행하세요."
            ),
            Self::OrderNotTaken(_) | Self::RelayEnded(relay::Failure::ThreadStopped) => {
                formatter.write_str("고정 주소에서 받던 스레드가 멈췄습니다. 다시 실행하세요.")
            }
            Self::RelayEnded(failure) => write!(
                formatter,
                "고정 주소에서 더는 받지 못해 끝냅니다. {failure}. 다시 실행하세요."
            ),
            Self::ToldToEnd => formatter.write_str("신호를 받아 고정 주소를 내렸습니다."),
            Self::NoCommand => formatter.write_str(
                "실행할 명령이 없습니다. vault key run <이름> <주소 변수> <토큰 변수> -- <명령> 으로 쓰세요",
            ),
            Self::CommandNotStarted(cause) => write!(formatter, "명령을 시작하지 못했습니다: {cause}"),
        }
    }
}

#[derive(Clone)]
pub struct Order {
    pub names: Names,
    pub variable_of_the_address: String,
    pub variable_of_the_token: String,
    pub command: Vec<String>,
    pub added_keys: Vec<OpenedAddedKey>,
}

pub struct Stand {
    pub names: Names,
    pub standing: Standing,
    pub added_keys: Vec<OpenedAddedKey>,
}

pub enum State {
    Closed,
    HeldForALoginAlone,
    HeldForARunAlone,
    HeldByAnOlderProcess,
    HeldByAProcessThatTakesNoKeys(Window),
    Open {
        window: Option<Window>,
        keys_with_their_own_ends: Option<Box<OpenKeysOfTheVault>>,
        keys_of_devices: Vec<OpenKey>,
    },
}

fn has_an_open_key_of_the_vault(
    window: Option<&Window>,
    keys_with_their_own_ends: Option<&OpenKeysOfTheVault>,
) -> bool {
    window.is_some() || keys_with_their_own_ends.is_some_and(|keys| !keys.are_none())
}

pub trait Surroundings: Sync {
    fn start_the_agent(&self) -> io::Result<()>;
    fn tell(&self, news: &News);
    fn wait(&self, pause: Duration, goes_on: &dyn Fn() -> bool);
    fn is_told_to_end(&self) -> bool;
}

enum Ended {
    Failed(Failure),
    RelayStopped,
    Signaled,
}

const fn nothing_ends_it() -> bool {
    true
}

fn is_a_pause(cause: &io::Error) -> bool {
    matches!(
        cause.kind(),
        io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
    )
}

fn connected(socket: &Path) -> io::Result<UnixStream> {
    let agent = UnixStream::connect(socket)?;
    agent.set_read_timeout(Some(PAUSE_BETWEEN_LOOKS))?;
    Ok(agent)
}

fn reached(
    socket: &Path,
    surroundings: &dyn Surroundings,
    goes_on: &dyn Fn() -> bool,
) -> Result<BufReader<UnixStream>, Failure> {
    if let Ok(agent) = connected(socket) {
        return Ok(BufReader::new(agent));
    }
    surroundings
        .start_the_agent()
        .map_err(Failure::AgentNotStarted)?;
    let mut last = connected(socket);
    for _ in 0..TRIES_TO_REACH_THE_AGENT {
        if last.is_ok() || !goes_on() {
            break;
        }
        thread::sleep(PAUSE_BETWEEN_TRIES);
        last = connected(socket);
    }
    last.map(BufReader::new).map_err(Failure::AgentNotReached)
}

fn answer_while(
    (ask, turn_until_it_asked): (&Ask, Option<File>),
    agent: &mut BufReader<UnixStream>,
    goes_on: &mut dyn FnMut() -> bool,
) -> Result<Answer, Failure> {
    let mut line = Zeroizing::new(serde_json::to_vec(ask).map_err(Failure::AskNotWritten)?);
    line.push(b'\n');
    let asked = agent.get_mut().write_all(&line);
    drop(turn_until_it_asked);
    let mut answer = Zeroizing::new(Vec::new());
    loop {
        match agent.read_until(b'\n', &mut answer) {
            Ok(_) if answer.is_empty() => {
                asked.map_err(Failure::NotAsked)?;
                return Err(Failure::NoAnswer(io::Error::from(
                    io::ErrorKind::UnexpectedEof,
                )));
            }
            Ok(_) => return serde_json::from_slice(&answer).map_err(Failure::AnswerNotRead),
            Err(cause) if is_a_pause(&cause) && goes_on() => {}
            Err(cause) => return Err(Failure::NoAnswer(cause)),
        }
    }
}

fn answer_to(
    ask: &Ask,
    agent: &mut BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<Answer, Failure> {
    answer_while((ask, None), agent, &mut || goes_on())
}

fn first_answer_to(
    ask: &Ask,
    at_the_agent: (&Path, &mut BufReader<UnixStream>),
    goes_on: &dyn Fn() -> bool,
) -> Result<Answer, Failure> {
    first_answer_in_a_turn((ask, None), at_the_agent, goes_on)
}

fn first_answer_in_a_turn(
    ask_and_turn: (&Ask, Option<File>),
    (socket, agent): (&Path, &mut BufReader<UnixStream>),
    goes_on: &dyn Fn() -> bool,
) -> Result<Answer, Failure> {
    let mut place = PlaceInTheLine::taken_now_at(socket);
    let mut was_passed_over = false;
    let answered = answer_while(ask_and_turn, agent, &mut || {
        if was_passed_over || !goes_on() {
            return false;
        }
        was_passed_over = place.was_passed_over();
        true
    });
    match answered {
        Err(Failure::NoAnswer(cause)) if was_passed_over && is_a_pause(&cause) => Err(
            Failure::NoAnswer(io::Error::from(io::ErrorKind::UnexpectedEof)),
        ),
        answered => answered,
    }
}

fn until_a_process_answers<Told>(
    ask: &dyn Fn() -> Result<Told, Failure>,
    goes_on: &dyn Fn() -> bool,
) -> Result<Told, Failure> {
    let mut told = ask();
    for _ in 1..TRIES_TO_BE_ANSWERED {
        if !matches!(told, Err(Failure::NoAnswer(_) | Failure::NotAsked(_))) || !goes_on() {
            break;
        }
        told = ask();
    }
    told
}

fn with_the_added_keys(ask: Ask, added_keys: &[OpenedAddedKey]) -> Ask {
    if added_keys.is_empty() {
        return ask;
    }
    Ask::WithAddedKeys {
        keys: added_keys.to_vec(),
        wrapped: Box::new(ask),
    }
}

fn with_each_key_of((order, keys_of_the_run): (&Order, &[KeyForTheRun]), ask: Ask) -> Ask {
    let ask = with_the_added_keys(ask, &order.added_keys);
    if keys_of_the_run.is_empty() {
        return ask;
    }
    Ask::WithKeysOfTheRun {
        keys: keys_of_the_run.to_vec(),
        wrapped: Box::new(ask),
    }
}

fn names_that_come_with_no_key((order, keys_of_the_run): (&Order, &[KeyForTheRun])) -> Vec<String> {
    let environment = order.names.environment.as_deref();
    let is_added = |name: &str| {
        order
            .added_keys
            .iter()
            .any(|added| added.is_named(name, environment))
    };
    let is_of_the_run = |name: &str| {
        keys_of_the_run
            .iter()
            .map(|of_the_run| &of_the_run.key)
            .any(|key| key.name == name && key.environment.as_deref() == environment)
    };
    iter::once(&order.names.name)
        .chain(&order.names.then)
        .filter(|name| !is_added(name) && !is_of_the_run(name))
        .cloned()
        .collect()
}

pub(crate) fn status_of(status: ExitStatus) -> u8 {
    let code = status
        .code()
        .or_else(|| status.signal().map(|signal| STATUS_ABOVE_A_SIGNAL + signal));
    code.and_then(|code| u8::try_from(code).ok())
        .unwrap_or(STATUS_OF_A_FAILURE)
}

fn until_it_has_ended(
    mut waiting_at_the_older_process: UnixStream,
    has_time: &dyn Fn() -> bool,
) -> Result<(), Failure> {
    let mut byte = [0_u8; 1];
    loop {
        match waiting_at_the_older_process.read(&mut byte) {
            Err(cause) if is_a_pause(&cause) && has_time() => {}
            Err(cause) if is_a_pause(&cause) => return Err(Failure::OlderProcessGoesOn),
            Ok(_) | Err(_) => return Ok(()),
        }
    }
}

fn failure_of_another(answer: Answer) -> Failure {
    if let Answer::Refused { why } = answer {
        return Failure::Refused(why);
    }
    Failure::AnotherAnswer(answer)
}

fn end_the_older_process(
    socket: &Path,
    mut agent: BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<(), Failure> {
    let deadline = Instant::now() + TIME_OF_AN_OLDER_PROCESS_TO_END;
    let has_time = || Instant::now() < deadline && goes_on();
    let Ok(waiting) = connected(socket) else {
        return Ok(());
    };
    match answer_to(&Ask::Close, &mut agent, &has_time) {
        Err(Failure::NoAnswer(cause)) if is_a_pause(&cause) => {
            return Err(Failure::OlderProcessGoesOn)
        }
        Err(Failure::NoAnswer(_) | Failure::NotAsked(_)) => return Ok(()),
        Ok(_) | Err(Failure::AnswerNotRead(_)) => {}
        Err(failure) => return Err(failure),
    }
    drop(agent);
    until_it_has_ended(waiting, &has_time)
}

pub fn end_an_older_process_at(
    socket: &Path,
    surroundings: &dyn Surroundings,
) -> Result<bool, Failure> {
    let Ok(agent) = connected(socket) else {
        return Ok(true);
    };
    let mut agent = BufReader::new(agent);
    match state_first_told_by((socket, &mut agent), &nothing_ends_it) {
        Ok(State::HeldByAnOlderProcess) => {
            end_the_older_process(socket, agent, &nothing_ends_it)?;
            surroundings.tell(&News::KeysClosedByTheUpdate);
            Ok(true)
        }
        Ok(State::Open {
            window,
            keys_with_their_own_ends,
            ..
        }) if has_an_open_key_of_the_vault(
            window.as_ref(),
            keys_with_their_own_ends.as_deref(),
        ) =>
        {
            Ok(false)
        }
        Ok(State::Open { .. } | State::HeldForALoginAlone | State::HeldForARunAlone) => {
            match end_the_older_process(socket, agent, &nothing_ends_it) {
                Ok(()) => Ok(true),
                Err(Failure::OlderProcessGoesOn) => Err(Failure::ProcessWithKeysOfDevicesGoesOn),
                Err(failure) => Err(failure),
            }
        }
        Ok(State::HeldByAProcessThatTakesNoKeys(_) | State::Closed) => Ok(false),
        Err(Failure::NoAnswer(_) | Failure::NotAsked(_)) => Ok(true),
        Err(failure) => Err(failure),
    }
}

fn hands_keys_over(ask: &Ask) -> bool {
    let asked = if let Ask::WithKeysOfTheRun { wrapped, .. } = ask {
        wrapped
    } else {
        ask
    };
    matches!(asked, Ask::TakeKeys { .. })
}

fn opened(
    socket: &Path,
    (ask, mut turn_until_it_asked): (&Ask, Option<File>),
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<BufReader<UnixStream>, Failure> {
    let mut has_ended_an_older_process = false;
    let mut last = Failure::OlderProcessGoesOn;
    for _ in 0..TRIES_TO_BE_ANSWERED {
        let mut agent = reached(socket, surroundings, goes_on)?;
        let ask_and_turn = (ask, turn_until_it_asked.take());
        match first_answer_in_a_turn(ask_and_turn, (socket, &mut agent), goes_on) {
            Ok(Answer::Opened) => return Ok(agent),
            Ok(Answer::Unknown) => {
                end_the_older_process(socket, agent, goes_on)?;
                surroundings.tell(&News::KeysClosedByTheUpdate);
                has_ended_an_older_process = true;
            }
            Ok(Answer::Refused {
                why: Why::NotEnrolled,
            }) if has_ended_an_older_process => return Err(Failure::NotEnrolledAfterTheUpdate),
            Ok(Answer::Refused {
                why: Why::Trouble { .. },
            }) if hands_keys_over(ask) && !has_ended_an_older_process => {
                end_the_older_process(socket, agent, goes_on)?;
                surroundings.tell(&News::KeysClosedByTheUpdate);
                has_ended_an_older_process = true;
            }
            Ok(Answer::Refused { why }) => return Err(Failure::Refused(why)),
            Ok(
                answer @ (Answer::Run { .. }
                | Answer::OpenUntil { .. }
                | Answer::KeysOpenUntil { .. }
                | Answer::StateOfEachKey { .. }
                | Answer::NeedsAPerson { .. }
                | Answer::LoginHeld
                | Answer::LoginNotTaken
                | Answer::Login(_)
                | Answer::NoLoginHeld
                | Answer::NotOpen
                | Answer::EndRecorded
                | Answer::EndNotRecorded { .. }
                | Answer::Closed),
            ) => return Err(Failure::AnotherAnswer(answer)),
            Err(failure @ (Failure::NoAnswer(_) | Failure::NotAsked(_))) if goes_on() => {
                last = failure;
            }
            Err(failure) => return Err(failure),
        }
    }
    Err(last)
}

fn address_and_token(
    ask: &Ask,
    agent: &mut BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<(String, String), Failure> {
    let answer = answer_to(ask, agent, goes_on)?;
    if let Answer::Run { address, token } = answer {
        return Ok((address, token));
    }
    Err(failure_of_another(answer))
}

fn tell_the_end(
    status: Option<u8>,
    agent: &mut BufReader<UnixStream>,
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) {
    if let Ok(Answer::EndNotRecorded { message }) =
        answer_to(&Ask::EndRun { status }, agent, goes_on)
    {
        surroundings.tell(&News::EndNotRecorded { message });
    }
}

fn standing_run(
    socket: &Path,
    order: &Stand,
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<(BufReader<UnixStream>, SocketAddr), Failure> {
    let opening = with_the_added_keys(
        Ask::OpenFor {
            act: Act::Stand,
            names: order.names.clone(),
            program: None,
        },
        &order.added_keys,
    );
    let mut agent = opened(socket, (&opening, None), (surroundings, goes_on))?;
    let standing = with_the_added_keys(
        Ask::StandOfNames {
            names: order.names.clone(),
            port: order.standing.port,
            token: order.standing.token.clone(),
        },
        &order.added_keys,
    );
    let (address, _token_of_the_settings) = address_and_token(&standing, &mut agent, goes_on)?;
    let run = address
        .trim_start_matches("http://")
        .parse()
        .map_err(Failure::AddressOfTheRunNotRead)?;
    Ok((agent, run))
}

fn keys_held_closed_are_closed(socket: &Path, goes_on: &dyn Fn() -> bool) -> Result<(), Failure> {
    match state_while(socket, goes_on)? {
        State::Open { .. }
        | State::HeldForALoginAlone
        | State::HeldForARunAlone
        | State::HeldByAProcessThatTakesNoKeys(_)
        | State::HeldByAnOlderProcess => Ok(()),
        State::Closed => lock_while(socket, goes_on),
    }
}

fn pause_before_asking_again(failure: &Failure) -> Duration {
    match failure {
        Failure::AgentNotReached(_)
        | Failure::NotAsked(_)
        | Failure::NoAnswer(_)
        | Failure::AnswerNotRead(_) => PAUSE_AFTER_THE_KEYS_CLOSED,
        Failure::Refused(_)
        | Failure::NotEnrolledAfterTheUpdate
        | Failure::AgentNotStarted(_)
        | Failure::AskNotWritten(_)
        | Failure::AnotherAnswer(_)
        | Failure::OlderProcessGoesOn
        | Failure::ProcessWithKeysOfDevicesGoesOn
        | Failure::AddressOfTheRunNotRead(_)
        | Failure::PortInUse { .. }
        | Failure::RelayNotStarted(_)
        | Failure::OrderNotTaken(_)
        | Failure::RelayEnded(_)
        | Failure::ToldToEnd
        | Failure::NoCommand
        | Failure::CommandNotStarted(_) => PAUSE_BEFORE_ASKING_AGAIN,
    }
}

fn cause_of_the_closing(
    agent: &mut BufReader<UnixStream>,
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Option<io::Error> {
    let mut line = Vec::new();
    loop {
        match agent.read_until(b'\n', &mut line) {
            Ok(0) => return None,
            Ok(_) => {
                if let Ok(Answer::EndNotRecorded { message }) = serde_json::from_slice(&line) {
                    surroundings.tell(&News::EndNotRecorded { message });
                }
                line.clear();
            }
            Err(cause) if is_a_pause(&cause) && goes_on() => {}
            Err(cause) if is_a_pause(&cause) => {
                let until = Instant::now() + TIME_TO_HEAR_OF_AN_END;
                let has_time = || Instant::now() < until;
                tell_the_end(None, agent, (surroundings, &has_time));
                return Some(cause);
            }
            Err(cause) => return Some(cause),
        }
    }
}

fn failure_of_the_relay(ended: thread::Result<Result<(), relay::Failure>>) -> relay::Failure {
    match ended.unwrap_or(Err(relay::Failure::ThreadStopped)) {
        Ok(()) => relay::Failure::ThreadStopped,
        Err(failure) => failure,
    }
}

pub fn stand(socket: &Path, order: &Stand, surroundings: &dyn Surroundings) -> Failure {
    let port = order.standing.port;
    let listener = match relay::bound(port) {
        Ok(listener) => listener,
        Err(cause) => return Failure::PortInUse { port, cause },
    };
    let (relay, orders) = mpsc::channel();
    let tell = |failure| surroundings.tell(&News::NotPassed { failure });
    let address = format!("http://127.0.0.1:{port}");
    let stands = || {
        surroundings.tell(&News::Stands {
            address: address.clone(),
        });
    };
    thread::scope(|relaying| {
        let relayed = match thread::Builder::new()
            .spawn_scoped(relaying, move || relay::serve(&listener, &orders, &tell))
        {
            Ok(relayed) => relayed,
            Err(cause) => return Failure::RelayNotStarted(cause),
        };
        let goes_on = || !relayed.is_finished() && !surroundings.is_told_to_end();
        let mut has_stood = false;
        let ended = loop {
            if surroundings.is_told_to_end() {
                break Ended::Signaled;
            }
            if relayed.is_finished() {
                break Ended::RelayStopped;
            }
            let asked = if has_stood {
                keys_held_closed_are_closed(socket, &goes_on)
            } else {
                Ok(())
            };
            let closed = asked
                .and_then(|()| standing_run(socket, order, (surroundings, &goes_on)))
                .and_then(|(agent, run)| {
                    relay
                        .send(relay::Order::PassTo(run))
                        .map_err(Failure::OrderNotTaken)?;
                    has_stood = true;
                    stands();
                    Ok(agent)
                })
                .and_then(|mut agent| {
                    let cause = cause_of_the_closing(&mut agent, (surroundings, &goes_on));
                    relay
                        .send(relay::Order::StopPassing)
                        .map_err(Failure::OrderNotTaken)?;
                    Ok(cause)
                });
            match closed {
                _ if !goes_on() => {}
                Err(Failure::OrderNotTaken(_)) => break Ended::RelayStopped,
                Ok(cause) => {
                    surroundings.tell(&News::KeysClosed { cause });
                    surroundings.wait(PAUSE_AFTER_THE_KEYS_CLOSED, &goes_on);
                }
                Err(failure) if !has_stood => break Ended::Failed(failure),
                Err(failure) => {
                    let after = pause_before_asking_again(&failure);
                    surroundings.tell(&News::AskingAgain { failure, after });
                    surroundings.wait(after, &goes_on);
                }
            }
        };
        drop(relay);
        let relay_ended = failure_of_the_relay(relayed.join());
        match ended {
            Ended::Failed(failure) => failure,
            Ended::RelayStopped => Failure::RelayEnded(relay_ended),
            Ended::Signaled => Failure::ToldToEnd,
        }
    })
}

pub struct GrantedRun {
    agent: BufReader<UnixStream>,
    address: String,
    token: String,
}

impl GrantedRun {
    pub fn served_in_this_process(connection: UnixStream, answer: Answer) -> Result<Self, Failure> {
        connection
            .set_read_timeout(Some(PAUSE_BETWEEN_LOOKS))
            .map_err(Failure::AgentNotReached)?;
        if let Answer::Run { address, token } = answer {
            return Ok(Self {
                agent: BufReader::new(connection),
                address,
                token,
            });
        }
        Err(failure_of_another(answer))
    }
}

pub enum Look {
    Granted(GrantedRun),
    NeedsAPerson { names: Vec<String> },
    OlderProcessEnded,
}

pub fn run_without_a_person(
    socket: &Path,
    (order, keys_of_the_run): (&Order, &[KeyForTheRun]),
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<Look, Failure> {
    let ask = with_each_key_of(
        (order, keys_of_the_run),
        Ask::RunWithoutAPerson {
            names: order.names.clone(),
            program: order.command.first().cloned(),
        },
    );
    let names = names_that_come_with_no_key((order, keys_of_the_run));
    let mut last = Failure::OlderProcessGoesOn;
    for _ in 0..TRIES_TO_BE_ANSWERED {
        let mut agent = match connected(socket) {
            Ok(agent) => BufReader::new(agent),
            Err(_) if names.is_empty() => reached(socket, surroundings, goes_on)?,
            Err(_) => return Ok(Look::NeedsAPerson { names }),
        };
        let answer = match first_answer_to(&ask, (socket, &mut agent), goes_on) {
            Ok(answer) => answer,
            Err(failure @ (Failure::NoAnswer(_) | Failure::NotAsked(_))) if goes_on() => {
                last = failure;
                continue;
            }
            Err(failure) => return Err(failure),
        };
        if answer == Answer::Unknown {
            end_the_older_process(socket, agent, goes_on)?;
            surroundings.tell(&News::KeysClosedByTheUpdate);
            return Ok(Look::OlderProcessEnded);
        }
        if let Answer::Run { address, token } = answer {
            return Ok(Look::Granted(GrantedRun {
                agent,
                address,
                token,
            }));
        }
        if let Answer::NeedsAPerson { names } = answer {
            return Ok(Look::NeedsAPerson { names });
        }
        return Err(failure_of_another(answer));
    }
    Err(last)
}

pub fn hand_over(
    socket: &Path,
    (keys, is_for_a_run_with_its_own_keys): (Vec<HandedKey>, bool),
    around: (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<(), Failure> {
    let taking = Ask::TakeKeys { keys };
    let ask = if is_for_a_run_with_its_own_keys {
        Ask::WithKeysOfTheRun {
            keys: Vec::new(),
            wrapped: Box::new(taking),
        }
    } else {
        taking
    };
    opened(socket, (&ask, None), around).map(drop)
}

fn tells_that_no_key_is_open(
    agent: &mut BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<bool, Failure> {
    match state_told_by(agent, goes_on)? {
        State::Closed | State::HeldForALoginAlone => Ok(true),
        State::Open { .. } | State::HeldForARunAlone | State::HeldByAProcessThatTakesNoKeys(_) => {
            Ok(false)
        }
        State::HeldByAnOlderProcess => {
            Ok(answer_to(&Ask::State, agent, goes_on)? == Answer::NotOpen)
        }
    }
}

type ProcessToAsk = Result<Option<BufReader<UnixStream>>, Failure>;

fn answer_of_a_process_that_takes_logins(
    ask: &Ask,
    (socket, process): (&Path, &dyn Fn() -> ProcessToAsk),
    goes_on: &dyn Fn() -> bool,
) -> Result<Option<Answer>, Failure> {
    let mut until = None;
    loop {
        let Some(mut agent) = process()? else {
            return Ok(None);
        };
        let answered = first_answer_to(ask, (socket, &mut agent), goes_on);
        let deadline =
            *until.get_or_insert_with(|| Instant::now() + TIME_OF_AN_OLDER_PROCESS_TO_END);
        let has_time = || Instant::now() < deadline && goes_on();
        let looked = match answered {
            Ok(Answer::Unknown) => tells_that_no_key_is_open(&mut agent, &has_time),
            Ok(answer) => return Ok(Some(answer)),
            Err(failure) => Err(failure),
        };
        drop(agent);
        let failure = match looked {
            Ok(false) => return Err(Failure::OlderProcessGoesOn),
            Ok(true) => Failure::OlderProcessGoesOn,
            Err(failure @ (Failure::NoAnswer(_) | Failure::NotAsked(_))) => failure,
            Err(failure) => return Err(failure),
        };
        if !has_time() {
            return Err(failure);
        }
        thread::sleep(PAUSE_BETWEEN_LOOKS);
    }
}

pub fn held_login(
    socket: &Path,
    page: &str,
    goes_on: &dyn Fn() -> bool,
) -> Result<Option<LoginToFill>, Failure> {
    let ask = Ask::GiveLogin {
        page: page.to_owned(),
    };
    let process = || Ok(connected(socket).ok().map(BufReader::new));
    match answer_of_a_process_that_takes_logins(&ask, (socket, &process), goes_on)? {
        None | Some(Answer::NoLoginHeld) => Ok(None),
        Some(Answer::Login(login)) => Ok(Some(login)),
        Some(answer) => Err(failure_of_another(answer)),
    }
}

pub fn hand_over_a_login(
    socket: &Path,
    handed: HandedLogin,
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<(), Failure> {
    let process = || reached(socket, surroundings, goes_on).map(Some);
    let ask = Ask::TakeLogin(handed);
    match answer_of_a_process_that_takes_logins(&ask, (socket, &process), goes_on)? {
        Some(Answer::LoginHeld) => Ok(()),
        Some(answer) => Err(failure_of_another(answer)),
        None => Err(Failure::NoAnswer(io::Error::from(
            io::ErrorKind::NotConnected,
        ))),
    }
}

pub fn run_at_the_mac(
    socket: &Path,
    (order, keys_of_the_run, turn_until_it_asked): (&Order, &[KeyForTheRun], Option<File>),
    (surroundings, goes_on): (&dyn Surroundings, &dyn Fn() -> bool),
) -> Result<GrantedRun, Failure> {
    let program = order.command.first().cloned();
    let opening = with_each_key_of(
        (order, keys_of_the_run),
        Ask::OpenFor {
            act: Act::Run,
            names: order.names.clone(),
            program: program.clone(),
        },
    );
    let mut agent = opened(
        socket,
        (&opening, turn_until_it_asked),
        (surroundings, goes_on),
    )?;
    let of_the_run = with_each_key_of(
        (order, keys_of_the_run),
        Ask::RunOfNames {
            names: order.names.clone(),
            program,
        },
    );
    let (address, token) = address_and_token(&of_the_run, &mut agent, goes_on)?;
    Ok(GrantedRun {
        agent,
        address,
        token,
    })
}

pub fn status_of_the_command(
    order: &Order,
    mut run: GrantedRun,
    surroundings: &dyn Surroundings,
) -> Result<u8, Failure> {
    let Some((program, arguments)) = order.command.split_first() else {
        return Err(Failure::NoCommand);
    };
    let ended = Command::new(program)
        .args(arguments)
        .env(&order.variable_of_the_address, run.address)
        .env(&order.variable_of_the_token, run.token)
        .status()
        .map(status_of);
    let status = match &ended {
        Ok(status) => *status,
        Err(_) => STATUS_OF_A_FAILURE,
    };
    tell_the_end(
        Some(status),
        &mut run.agent,
        (surroundings, &nothing_ends_it),
    );
    ended.map_err(Failure::CommandNotStarted)
}

fn lock_while(socket: &Path, goes_on: &dyn Fn() -> bool) -> Result<(), Failure> {
    let lock = || {
        let Ok(agent) = connected(socket) else {
            return Ok(());
        };
        let mut agent = BufReader::new(agent);
        let answer = first_answer_to(&Ask::Close, (socket, &mut agent), goes_on)?;
        if answer == Answer::Closed {
            Ok(())
        } else {
            Err(failure_of_another(answer))
        }
    };
    until_a_process_answers(&lock, goes_on)
}

pub fn lock(socket: &Path) -> Result<(), Failure> {
    lock_while(socket, &nothing_ends_it)
}

fn state_while(socket: &Path, goes_on: &dyn Fn() -> bool) -> Result<State, Failure> {
    let state = || {
        let Ok(agent) = connected(socket) else {
            return Ok(State::Closed);
        };
        state_first_told_by((socket, &mut BufReader::new(agent)), goes_on)
    };
    until_a_process_answers(&state, goes_on)
}

fn state_first_told_by(
    (socket, agent): (&Path, &mut BufReader<UnixStream>),
    goes_on: &dyn Fn() -> bool,
) -> Result<State, Failure> {
    let answer = first_answer_to(&Ask::StateOfEachKey, (socket, &mut *agent), goes_on)?;
    state_in(answer, agent, goes_on)
}

fn state_told_by(
    agent: &mut BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<State, Failure> {
    let answer = answer_to(&Ask::StateOfEachKey, agent, goes_on)?;
    state_in(answer, agent, goes_on)
}

fn state_in(
    answer: Answer,
    agent: &mut BufReader<UnixStream>,
    goes_on: &dyn Fn() -> bool,
) -> Result<State, Failure> {
    if let Answer::StateOfEachKey {
        window,
        keys_with_their_own_ends,
        keys_of_devices,
        holds_a_login,
        serves_a_run_with_its_own_keys,
    } = answer
    {
        let holds_a_key_of_the_vault =
            has_an_open_key_of_the_vault(window.as_ref(), keys_with_their_own_ends.as_deref());
        if holds_a_key_of_the_vault || !keys_of_devices.is_empty() {
            return Ok(State::Open {
                window,
                keys_with_their_own_ends,
                keys_of_devices,
            });
        }
        return Ok(match (serves_a_run_with_its_own_keys, holds_a_login) {
            (true, _) => State::HeldForARunAlone,
            (false, true) => State::HeldForALoginAlone,
            (false, false) => State::Closed,
        });
    }
    if answer != Answer::Unknown {
        return Err(failure_of_another(answer));
    }
    let answer = answer_to(&Ask::StateOfKeys, agent, goes_on)?;
    if let Answer::KeysOpenUntil {
        unix_time,
        asked_keys,
    } = answer
    {
        return Ok(State::HeldByAProcessThatTakesNoKeys(Window {
            unix_time,
            asked_keys,
        }));
    }
    match answer {
        Answer::NotOpen => Ok(State::Closed),
        Answer::Unknown => Ok(State::HeldByAnOlderProcess),
        answer @ (Answer::Opened
        | Answer::Run { .. }
        | Answer::OpenUntil { .. }
        | Answer::KeysOpenUntil { .. }
        | Answer::StateOfEachKey { .. }
        | Answer::NeedsAPerson { .. }
        | Answer::LoginHeld
        | Answer::LoginNotTaken
        | Answer::Login(_)
        | Answer::NoLoginHeld
        | Answer::EndRecorded
        | Answer::EndNotRecorded { .. }
        | Answer::Closed
        | Answer::Refused { .. }) => Err(failure_of_another(answer)),
    }
}

pub fn state(socket: &Path) -> Result<State, Failure> {
    state_while(socket, &nothing_ends_it)
}
