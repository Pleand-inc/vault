use crate::client::Order;
use crate::keys::{is_an_environment, MOST_CHARACTERS_OF_AN_ENVIRONMENT};
use crate::protocol::Names;
use crate::record;
use std::fmt;

const THEN: &str = "--then";
const IN: &str = "--in";
const LAST: &str = "--last";
const SEPARATOR: &str = "--";
const LINES_OF_A_RECORD_WITHOUT_A_COUNT: usize = 20;

pub const USAGE: &str = "\
vault-key: 명령이 금고의 키를 값을 받지 않고 쓰게 합니다

  vault-key enroll
      이 Mac 을 금고에 등록합니다. 터미널에서 마스터 비밀번호를 한 번 묻습니다.
      마스터 비밀번호가 없는 금고에서는 복구 키를 묻습니다.
  vault-key run <이름> [--in <환경>] [--then <이름> …] <주소 변수> <토큰 변수> -- <명령>
      명령을 시작하고, 두 환경 변수에 이 실행의 주소와 토큰을 넣습니다.
      --in 이 없으면 환경이 없는 키를 쓰고, 있으면 적은 이름마다 그 환경의 키를 씁니다.
      서비스가 429 로 답하면 같은 요청을 --then 의 다음 키로 다시 보냅니다.
      쓸 때마다 묻는 키는 키가 열려 있어도 인증을 따로 묻습니다.
  vault-key stand <이름> [--in <환경>] [--then <이름> …]
      vault-key.json 의 standing 에 적은 포트와 토큰으로 고정 주소를 엽니다.
      키가 닫히면 인증을 다시 묻습니다. Ctrl-C 로 끝냅니다.
      쓸 때마다 묻는 키는 받지 않습니다.
  vault-key record [--last <줄 수>]
      실행의 기록에서 마지막 20줄, 또는 적은 수만큼의 줄을 보여 줍니다.
  vault-key lock
      열린 키를 바로 닫습니다.
  vault-key hold
      표준 입력의 금고 키 한 줄로 키를 열어 쥡니다. 인증을 묻지 않습니다.
  vault-key state
      키가 열려 있는지, 언제 닫히는지 알려 줍니다. 인증을 묻지 않습니다.
";

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NoAct,
    UnknownAct(String),
    RunWithoutItsParts,
    StandWithoutItsParts,
    ThenWithoutAName,
    InWithoutAnEnvironment,
    InTwice,
    NotAnEnvironment(String),
    RecordWithAnotherWord,
    WordsAfterTheAct(String),
    AskingDeviceWithAnotherWord,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::WordsAfterTheAct(act) => {
                write!(formatter, "{act} 뒤에는 아무것도 적지 않습니다")
            }
            Self::NoAct => formatter.write_str("할 일을 적지 않았습니다"),
            Self::UnknownAct(act) => write!(formatter, "{act} 는 vault-key 의 명령이 아닙니다"),
            Self::RunWithoutItsParts => formatter
                .write_str("run 에는 이름, 주소 변수, 토큰 변수와 -- 뒤의 명령이 있어야 합니다"),
            Self::StandWithoutItsParts => write!(
                formatter,
                "stand 에는 이름을 적고, 그 뒤에는 {THEN} 과 이름, {IN} 과 환경만 적습니다"
            ),
            Self::ThenWithoutAName => {
                write!(formatter, "{THEN} 뒤에는 키의 이름이 있어야 합니다")
            }
            Self::InWithoutAnEnvironment => {
                write!(formatter, "{IN} 뒤에는 환경이 있어야 합니다")
            }
            Self::InTwice => write!(formatter, "{IN} 은 한 번만 적습니다"),
            Self::NotAnEnvironment(word) => write!(
                formatter,
                "{word} 는 환경이 될 수 없습니다. {IN} 뒤에는 영어 소문자, 숫자, 하이픈(-)으로 1자에서 {MOST_CHARACTERS_OF_AN_ENVIRONMENT}자까지 적습니다"
            ),
            Self::RecordWithAnotherWord => write!(
                formatter,
                "record 뒤에는 {LAST} 와 1 에서 {} 사이의 줄 수만 적습니다",
                record::MOST_LINES
            ),
            Self::AskingDeviceWithAnotherWord => formatter.write_str(
                "asking-device 뒤에는 status, keys, connect, forget 중 하나만 적습니다",
            ),
        }
    }
}

pub enum ActOnTheConnection {
    Status,
    Keys,
    Connect,
    Forget,
}

pub enum Act {
    AskingDevice(ActOnTheConnection),
    Enroll,
    Run(Order),
    Stand(Names),
    Record { count: usize },
    Lock,
    Agent,
    Hold,
    State,
    AskForALogin,
    Help,
}

fn environment_of(word: Option<&String>) -> Result<String, Failure> {
    let word = word
        .filter(|word| ![THEN, IN, SEPARATOR].contains(&word.as_str()))
        .ok_or(Failure::InWithoutAnEnvironment)?;
    if is_an_environment(word) {
        Ok(word.clone())
    } else {
        Err(Failure::NotAnEnvironment(word.clone()))
    }
}

fn names_and_the_rest(name: String, after: &[String]) -> Result<(Names, &[String]), Failure> {
    let mut names = Names {
        name,
        then: Vec::new(),
        environment: None,
    };
    let mut rest = after;
    loop {
        match rest {
            [word, after @ ..] if word == IN => {
                let environment = environment_of(after.first())?;
                if names.environment.replace(environment).is_some() {
                    return Err(Failure::InTwice);
                }
                rest = after.get(1..).unwrap_or_default();
            }
            [word, name, after @ ..] if word == THEN => {
                if name == SEPARATOR {
                    return Err(Failure::ThenWithoutAName);
                }
                names.then.push(name.clone());
                rest = after;
            }
            _ => return Ok((names, rest)),
        }
    }
}

fn order_from(arguments: &[String]) -> Result<Order, Failure> {
    let Some((name, after_the_name)) = arguments.split_first() else {
        return Err(Failure::RunWithoutItsParts);
    };
    let (names, rest) = names_and_the_rest(name.clone(), after_the_name)?;
    match rest {
        [variable_of_the_address, variable_of_the_token, separator, command @ ..]
            if separator == SEPARATOR && !command.is_empty() =>
        {
            Ok(Order {
                names,
                variable_of_the_address: variable_of_the_address.clone(),
                variable_of_the_token: variable_of_the_token.clone(),
                command: command.to_vec(),
            })
        }
        _ => Err(Failure::RunWithoutItsParts),
    }
}

fn stand_from(arguments: &[String]) -> Result<Act, Failure> {
    let Some((name, after_the_name)) = arguments.split_first() else {
        return Err(Failure::StandWithoutItsParts);
    };
    let (names, rest) = names_and_the_rest(name.clone(), after_the_name)?;
    if rest.is_empty() {
        Ok(Act::Stand(names))
    } else {
        Err(Failure::StandWithoutItsParts)
    }
}

fn record_from(arguments: &[String]) -> Result<Act, Failure> {
    let count = match arguments {
        [] => Some(LINES_OF_A_RECORD_WITHOUT_A_COUNT),
        [last, count] if last == LAST => count
            .parse()
            .ok()
            .filter(|count| (1..=record::MOST_LINES).contains(count)),
        _ => None,
    };
    count
        .map(|count| Act::Record { count })
        .ok_or(Failure::RecordWithAnotherWord)
}

fn act_on_the_connection_from(arguments: &[String]) -> Result<Act, Failure> {
    let [word] = arguments else {
        return Err(Failure::AskingDeviceWithAnotherWord);
    };
    match word.as_str() {
        "status" => Ok(ActOnTheConnection::Status),
        "keys" => Ok(ActOnTheConnection::Keys),
        "connect" => Ok(ActOnTheConnection::Connect),
        "forget" => Ok(ActOnTheConnection::Forget),
        _ => Err(Failure::AskingDeviceWithAnotherWord),
    }
    .map(Act::AskingDevice)
}

fn act_without_words(act: Act, name: &str, rest: &[String]) -> Result<Act, Failure> {
    if rest.is_empty() {
        Ok(act)
    } else {
        Err(Failure::WordsAfterTheAct(name.to_owned()))
    }
}

fn act_on_a_login_from(arguments: &[String]) -> Result<Act, Failure> {
    match arguments {
        [ask, rest @ ..] if ask == "ask" => act_without_words(Act::AskForALogin, "login ask", rest),
        _ => Err(Failure::UnknownAct(String::from("login"))),
    }
}

pub fn act_from(arguments: &[String]) -> Result<Act, Failure> {
    let Some((act, rest)) = arguments.split_first() else {
        return Err(Failure::NoAct);
    };
    match act.as_str() {
        "enroll" => act_without_words(Act::Enroll, act, rest),
        "run" => order_from(rest).map(Act::Run),
        "stand" => stand_from(rest),
        "record" => record_from(rest),
        "lock" => act_without_words(Act::Lock, act, rest),
        "agent" => act_without_words(Act::Agent, act, rest),
        "hold" => act_without_words(Act::Hold, act, rest),
        "state" => act_without_words(Act::State, act, rest),
        "asking-device" => act_on_the_connection_from(rest),
        "login" => act_on_a_login_from(rest),
        "help" | "--help" | "-h" => Ok(Act::Help),
        unknown => Err(Failure::UnknownAct(unknown.to_owned())),
    }
}
