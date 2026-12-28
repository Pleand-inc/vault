use crate::acts_on_keys::ActOnKeys;
use crate::added_keys::{
    day_of, is_a_name, Fields, SchemeOfAnAddedKey, MOST_CHARACTERS_OF_A_NAME,
    NAME_OF_THE_SCHEME_OF_A_VALUE,
};
use crate::added_run::OrderOfAValue;
use crate::adding::Named;
use crate::client::Order;
use crate::keys::{is_an_environment, Scheme, MOST_CHARACTERS_OF_AN_ENVIRONMENT};
use crate::protocol::Names;
use crate::record;
use crate::renamed::{without_an_old_option, Renamed};
use ::vault_file::keys::is_an_address_for_a_new_key;
use std::ffi::OsString;
use std::fmt;

const PART: &str = "part";
const THEN: &str = "--then";
const ENVIRONMENT: &str = "--environment";
const LAST: &str = "--last";
const SEPARATOR: &str = "--";
const NAME_OF_SIGV4: &str = "sigv4";
const LINES_OF_A_RECORD_WITHOUT_A_COUNT: usize = 20;

pub const USAGE: &str = "\
vault-key: 명령이 금고의 키를 값을 받지 않고 쓰게 합니다

키를 쓰는 명령은 vault key 로 칩니다. vault key --help 로 볼 수 있습니다.
";

pub const FORMS_OF_VAULT_KEY: &str = "\
vault key: 명령이 금고의 키를 값을 받지 않고 쓰게 합니다

  vault key add <이름> --scheme <방식> [--url <주소>] [--environment <환경>] [--until <날>] [--access-key-id <ID>]
      표준 입력으로 받은 값을 이 Mac 에 넣은 키로 둡니다. 인증을 묻지 않습니다.
      방식은 x-api-key, apikey-and-bearer, sigv4, bearer, variable 중 하나입니다.
      variable 이 아니면 --url 에 https 주소를 적고, sigv4 에는 --access-key-id 를 적습니다.
      --until 에 2027-06-30 처럼 날을 적으면 그날(UTC)까지만 씁니다.
  vault key list
      이 Mac 에 넣은 키를 값 없이 보여 줍니다.
  vault key remove <이름> [--environment <환경>]
      이 Mac 에 넣은 키를 뺍니다.
  vault key run <이름> [--environment <환경>] [--then <이름> …] <주소 변수> <토큰 변수> -- <명령>
      명령을 시작하고, 두 환경 변수에 이 실행의 주소와 토큰을 넣습니다.
      --environment 가 없으면 환경이 없는 키를 쓰고, 있으면 적은 이름마다 그 환경의 키를 씁니다.
      서비스가 429 로 답하면 같은 요청을 --then 의 다음 키로 다시 보냅니다.
      쓸 때마다 묻는 키는 키가 열려 있어도 인증을 따로 묻습니다.
      이 Mac 에 넣은 키는 인증을 묻지 않고 먼저 씁니다.
  vault key run <이름> [--environment <환경>] <변수> -- <명령>
      방식이 variable 인 넣은 키의 값을 그 환경 변수에 넣어 명령을 시작합니다.
  vault key stand <이름> [--environment <환경>] [--then <이름> …]
      vault-key.json 의 standing 에 적은 포트와 토큰으로 고정 주소를 엽니다.
      키가 닫히면 인증을 다시 묻습니다. Ctrl-C 로 끝냅니다.
      쓸 때마다 묻는 키는 받지 않습니다.
  vault key record [--last <줄 수>]
      실행의 기록에서 마지막 20줄, 또는 적은 수만큼의 줄을 보여 줍니다.
  vault key state
      키가 열려 있는지, 언제 닫히는지 알려 줍니다. 인증을 묻지 않습니다.
  vault key lock
      열린 키를 바로 닫습니다.
  vault key enroll
      이 Mac 을 금고에 등록합니다. 터미널에서 마스터 비밀번호를 한 번 묻습니다.
      마스터 비밀번호가 없는 금고에서는 복구 키를 묻습니다.
";

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NoAct,
    UnknownAct(String),
    UnknownActOnKeys(String),
    RunWithoutItsParts,
    StandWithoutItsParts,
    ThenWithoutAName,
    NoEnvironment,
    EnvironmentTwice,
    NotAnEnvironment(String),
    RecordWithAnotherWord,
    WordsAfterTheAct(String),
    AskingDeviceWithAnotherWord,
    LoginWithAnotherWord,
    AddWithoutAName,
    NotAName(String),
    NotAnOptionOfAnAdd(String),
    OptionTwice(&'static str),
    OptionWithoutItsWord(&'static str),
    AddWithoutAScheme,
    NotAScheme(String),
    AddWithoutAnAddress(&'static str),
    NotAnAddress(String),
    AddressWithAValue(String),
    NotADay(String),
    AccessKeyIdWithoutSigv4(String),
    Sigv4WithoutAnAccessKeyId,
    EmptyAccessKeyId,
    RemoveWithoutItsParts,
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::WordsAfterTheAct(act) => {
                write!(formatter, "{act} 뒤에는 아무것도 적지 않습니다")
            }
            Self::NoAct => formatter.write_str("할 일을 적지 않았습니다"),
            Self::UnknownAct(act) => write!(formatter, "{act} 는 vault-key 의 명령이 아닙니다"),
            Self::UnknownActOnKeys(act) => {
                write!(formatter, "{act} 는 vault key 의 명령이 아닙니다")
            }
            Self::RunWithoutItsParts => formatter.write_str(
                "run 에는 이름, 주소 변수, 토큰 변수와 -- 뒤의 명령이 있어야 합니다. 방식이 variable 인 넣은 키에는 변수 하나를 적습니다",
            ),
            Self::StandWithoutItsParts => write!(
                formatter,
                "stand 에는 이름을 적고, 그 뒤에는 {THEN} 과 이름, {ENVIRONMENT} 와 환경만 적습니다"
            ),
            Self::ThenWithoutAName => {
                write!(formatter, "{THEN} 뒤에는 키의 이름이 있어야 합니다")
            }
            Self::NoEnvironment => {
                write!(formatter, "{ENVIRONMENT} 뒤에는 환경이 있어야 합니다")
            }
            Self::EnvironmentTwice => {
                write!(formatter, "{ENVIRONMENT} 옵션은 한 번만 적습니다")
            }
            Self::NotAnEnvironment(word) => write!(
                formatter,
                "{word} 는 환경이 될 수 없습니다. {ENVIRONMENT} 뒤에는 영어 소문자, 숫자, 하이픈(-)으로 1자에서 {MOST_CHARACTERS_OF_AN_ENVIRONMENT}자까지 적습니다"
            ),
            Self::RecordWithAnotherWord => write!(
                formatter,
                "record 뒤에는 {LAST} 와 1 에서 {} 사이의 줄 수만 적습니다",
                record::MOST_LINES
            ),
            Self::AskingDeviceWithAnotherWord => formatter.write_str(
                "asking-device 뒤에는 status, keys, connect, forget 중 하나만 적습니다",
            ),
            Self::LoginWithAnotherWord => formatter.write_str("login 뒤에는 ask 만 적습니다"),
            Self::AddWithoutAName => formatter.write_str("add 뒤에는 키의 이름이 있어야 합니다"),
            Self::NotAName(word) => write!(
                formatter,
                "'{word}' 는 넣은 키의 이름이 될 수 없습니다. 영어 소문자, 숫자, 하이픈(-)으로 1자에서 {MOST_CHARACTERS_OF_A_NAME}자까지 적습니다"
            ),
            Self::NotAnOptionOfAnAdd(word) => write!(
                formatter,
                "{word} 는 add 가 받지 않습니다. 이름 뒤에는 {SCHEME}, {URL}, {ENVIRONMENT}, {UNTIL}, {ACCESS_KEY_ID} 와 그 값만 적습니다"
            ),
            Self::OptionTwice(option) => write!(formatter, "{option} 옵션은 한 번만 적습니다"),
            Self::OptionWithoutItsWord(option) => {
                write!(formatter, "{option} 뒤에는 그 값이 있어야 합니다")
            }
            Self::AddWithoutAScheme => write!(
                formatter,
                "add 에는 {SCHEME} 과 방식이 있어야 합니다. 방식은 {} 중 하나입니다",
                names_of_the_schemes()
            ),
            Self::NotAScheme(word) => write!(
                formatter,
                "'{word}' 는 {SCHEME} 의 방식이 아닙니다. 방식은 {} 중 하나입니다",
                names_of_the_schemes()
            ),
            Self::AddWithoutAnAddress(scheme) => write!(
                formatter,
                "{SCHEME} {scheme} 에는 {URL} 과 https 주소가 있어야 합니다"
            ),
            Self::NotAnAddress(word) => write!(
                formatter,
                "'{word}' 는 {URL} 에 적을 수 없습니다. https:// 로 시작하고 호스트가 있는 주소를 적습니다"
            ),
            Self::AddressWithAValue(word) => write!(
                formatter,
                "{SCHEME} {NAME_OF_THE_SCHEME_OF_A_VALUE} 에는 {URL} {word} 를 적지 않습니다"
            ),
            Self::NotADay(word) => write!(
                formatter,
                "'{word}' 는 {UNTIL} 에 적을 수 없습니다. 2027-06-30 처럼 달력에 있는 날을 적습니다"
            ),
            Self::AccessKeyIdWithoutSigv4(scheme) => write!(
                formatter,
                "{ACCESS_KEY_ID} 는 {SCHEME} {NAME_OF_SIGV4} 에만 적습니다. {SCHEME} {scheme} 에는 적지 않습니다"
            ),
            Self::Sigv4WithoutAnAccessKeyId => write!(
                formatter,
                "{SCHEME} {NAME_OF_SIGV4} 에는 {ACCESS_KEY_ID} 와 그 값이 있어야 합니다"
            ),
            Self::EmptyAccessKeyId => {
                write!(formatter, "{ACCESS_KEY_ID} 의 값 '' 은 비어 있습니다")
            }
            Self::RemoveWithoutItsParts => write!(
                formatter,
                "remove 에는 키의 이름을 적고, 그 뒤에는 {ENVIRONMENT} 와 환경만 적습니다"
            ),
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Misuse {
    OfVaultKey(Failure),
    OfAPart(Failure),
    OfAnActOnKeys(Failure),
    Renamed(Renamed),
    WordThatIsNoUtf8,
}

impl fmt::Display for Misuse {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OfVaultKey(cause) => write!(formatter, "{cause}.\n\n{USAGE}"),
            Self::OfAPart(cause) => write!(formatter, "{cause}."),
            Self::OfAnActOnKeys(cause) => write!(formatter, "{cause}.\n\n{FORMS_OF_VAULT_KEY}"),
            Self::Renamed(renamed) => write!(formatter, "{renamed}"),
            Self::WordThatIsNoUtf8 => formatter.write_str("UTF-8 이 아닌 단어는 받지 않습니다."),
        }
    }
}

pub enum ActOnTheConnection {
    Status,
    Keys,
    Connect,
    Forget,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum OptionOfAnAdd {
    Scheme,
    Url,
    Environment,
    Until,
    AccessKeyId,
}

const SCHEME: &str = "--scheme";
const URL: &str = "--url";
const UNTIL: &str = "--until";
const ACCESS_KEY_ID: &str = "--access-key-id";

impl OptionOfAnAdd {
    const EACH: [Self; 5] = [
        Self::Scheme,
        Self::Url,
        Self::Environment,
        Self::Until,
        Self::AccessKeyId,
    ];

    fn word(self) -> &'static str {
        match self {
            Self::Scheme => SCHEME,
            Self::Url => URL,
            Self::Environment => ENVIRONMENT,
            Self::Until => UNTIL,
            Self::AccessKeyId => ACCESS_KEY_ID,
        }
    }
}

fn names_of_the_schemes() -> String {
    Scheme::EACH
        .iter()
        .map(|scheme| scheme.name())
        .chain([NAME_OF_THE_SCHEME_OF_A_VALUE])
        .collect::<Vec<_>>()
        .join(", ")
}

pub enum Act {
    AskingDevice(ActOnTheConnection),
    Enroll,
    Run(Order),
    RunOfAValue(OrderOfAValue),
    Add(Fields),
    List,
    Remove(Named),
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
        .filter(|word| ![THEN, ENVIRONMENT, SEPARATOR].contains(&word.as_str()))
        .ok_or(Failure::NoEnvironment)?;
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
            [word, after @ ..] if word == ENVIRONMENT => {
                let environment = environment_of(after.first())?;
                if names.environment.replace(environment).is_some() {
                    return Err(Failure::EnvironmentTwice);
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

fn options_of_an_add(words: &[String]) -> Result<Vec<(OptionOfAnAdd, &String)>, Failure> {
    let mut options: Vec<(OptionOfAnAdd, &String)> = Vec::new();
    let mut rest = words;
    while let Some((word, after)) = rest.split_first() {
        let option = OptionOfAnAdd::EACH
            .into_iter()
            .find(|option| option.word() == word)
            .ok_or_else(|| Failure::NotAnOptionOfAnAdd(word.clone()))?;
        if options.iter().any(|(given, _)| *given == option) {
            return Err(Failure::OptionTwice(option.word()));
        }
        let Some((value, after)) = after.split_first() else {
            return Err(Failure::OptionWithoutItsWord(option.word()));
        };
        options.push((option, value));
        rest = after;
    }
    Ok(options)
}

fn address_of_an_add(
    scheme: SchemeOfAnAddedKey,
    address: Option<&String>,
) -> Result<Option<String>, Failure> {
    match (scheme, address) {
        (SchemeOfAnAddedKey::Variable, None) => Ok(None),
        (SchemeOfAnAddedKey::Variable, Some(address)) => {
            Err(Failure::AddressWithAValue(address.clone()))
        }
        (SchemeOfAnAddedKey::OfAService(_), None) => {
            Err(Failure::AddWithoutAnAddress(scheme.name()))
        }
        (SchemeOfAnAddedKey::OfAService(_), Some(address)) => {
            if is_an_address_for_a_new_key(address) {
                Ok(Some(address.clone()))
            } else {
                Err(Failure::NotAnAddress(address.clone()))
            }
        }
    }
}

fn access_key_id_of_an_add(
    scheme: SchemeOfAnAddedKey,
    id: Option<&String>,
) -> Result<Option<String>, Failure> {
    match (scheme, id) {
        (SchemeOfAnAddedKey::OfAService(Scheme::Sigv4), None) => {
            Err(Failure::Sigv4WithoutAnAccessKeyId)
        }
        (SchemeOfAnAddedKey::OfAService(Scheme::Sigv4), Some(id)) if id.is_empty() => {
            Err(Failure::EmptyAccessKeyId)
        }
        (SchemeOfAnAddedKey::OfAService(Scheme::Sigv4), Some(id)) => Ok(Some(id.clone())),
        (
            SchemeOfAnAddedKey::Variable
            | SchemeOfAnAddedKey::OfAService(
                Scheme::XApiKey | Scheme::ApikeyAndBearer | Scheme::Bearer,
            ),
            Some(_),
        ) => Err(Failure::AccessKeyIdWithoutSigv4(scheme.name().to_owned())),
        (
            SchemeOfAnAddedKey::Variable
            | SchemeOfAnAddedKey::OfAService(
                Scheme::XApiKey | Scheme::ApikeyAndBearer | Scheme::Bearer,
            ),
            None,
        ) => Ok(None),
    }
}

fn add_from(arguments: &[String]) -> Result<Act, Failure> {
    let Some((name, after_the_name)) = arguments.split_first() else {
        return Err(Failure::AddWithoutAName);
    };
    if !is_a_name(name) {
        return Err(Failure::NotAName(name.clone()));
    }
    let options = options_of_an_add(after_the_name)?;
    let given = |option| {
        options
            .iter()
            .find(|(given, _)| *given == option)
            .map(|(_, word)| *word)
    };
    let scheme = given(OptionOfAnAdd::Scheme).ok_or(Failure::AddWithoutAScheme)?;
    let scheme = SchemeOfAnAddedKey::of_the_name(scheme)
        .ok_or_else(|| Failure::NotAScheme(scheme.clone()))?;
    let address = address_of_an_add(scheme, given(OptionOfAnAdd::Url))?;
    let environment = given(OptionOfAnAdd::Environment)
        .map(|word| environment_of(Some(word)))
        .transpose()?;
    let until = given(OptionOfAnAdd::Until)
        .map(|word| day_of(word).ok_or_else(|| Failure::NotADay(word.clone())))
        .transpose()?;
    let access_key_id = access_key_id_of_an_add(scheme, given(OptionOfAnAdd::AccessKeyId))?;
    Ok(Act::Add(Fields {
        name: name.clone(),
        environment,
        scheme,
        address,
        access_key_id,
        until,
    }))
}

fn remove_from(arguments: &[String]) -> Result<Act, Failure> {
    let (name, environment) = match arguments {
        [name] => (name, None),
        [name, word, environment] if word == ENVIRONMENT => {
            (name, Some(environment_of(Some(environment))?))
        }
        _ => return Err(Failure::RemoveWithoutItsParts),
    };
    if !is_a_name(name) {
        return Err(Failure::NotAName(name.clone()));
    }
    Ok(Act::Remove(Named {
        name: name.clone(),
        environment,
    }))
}

fn order_from(arguments: &[String]) -> Result<Act, Failure> {
    let Some((name, after_the_name)) = arguments.split_first() else {
        return Err(Failure::RunWithoutItsParts);
    };
    let (names, rest) = names_and_the_rest(name.clone(), after_the_name)?;
    match rest {
        [variable_of_the_address, variable_of_the_token, separator, command @ ..]
            if separator == SEPARATOR && !command.is_empty() =>
        {
            Ok(Act::Run(Order {
                names,
                variable_of_the_address: variable_of_the_address.clone(),
                variable_of_the_token: variable_of_the_token.clone(),
                command: command.to_vec(),
                added_keys: Vec::new(),
            }))
        }
        [variable, separator, command @ ..] if separator == SEPARATOR && !command.is_empty() => {
            Ok(Act::RunOfAValue(OrderOfAValue {
                names,
                variable: variable.clone(),
                command: command.to_vec(),
            }))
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
        _ => Err(Failure::LoginWithAnotherWord),
    }
}

fn act_of_a_part_from(part: &str, rest: &[String]) -> Option<Result<Act, Failure>> {
    match part {
        "agent" => Some(act_without_words(Act::Agent, part, rest)),
        "asking-device" => Some(act_on_the_connection_from(rest)),
        "login" => Some(act_on_a_login_from(rest)),
        _ => None,
    }
}

fn act_of_vault_key_from(act: &str, rest: &[String]) -> Result<Act, Failure> {
    match act {
        "hold" => act_without_words(Act::Hold, act, rest),
        "help" | "--help" | "-h" => Ok(Act::Help),
        other => act_of_a_part_from(other, rest)
            .unwrap_or_else(|| Err(Failure::UnknownAct(other.to_owned()))),
    }
}

fn act_with_options_from(
    arguments: &[String],
    read: impl Fn(&[String]) -> Result<Act, Failure>,
) -> Result<Act, Misuse> {
    let words = without_an_old_option(arguments).map_err(Misuse::Renamed)?;
    read(words).map_err(Misuse::OfAnActOnKeys)
}

fn act_on_keys_from(arguments: &[String]) -> Result<Act, Misuse> {
    let Some((word, rest)) = arguments.split_first() else {
        return Err(Misuse::OfAnActOnKeys(Failure::NoAct));
    };
    let act = ActOnKeys::of_the_word(word)
        .ok_or_else(|| Misuse::OfAnActOnKeys(Failure::UnknownActOnKeys(word.clone())))?;
    match act {
        ActOnKeys::Add => act_with_options_from(rest, add_from),
        ActOnKeys::Remove => act_with_options_from(rest, remove_from),
        ActOnKeys::Run => act_with_options_from(rest, order_from),
        ActOnKeys::Stand => act_with_options_from(rest, stand_from),
        ActOnKeys::Record => record_from(rest).map_err(Misuse::OfAnActOnKeys),
        ActOnKeys::List => act_without_words(Act::List, word, rest).map_err(Misuse::OfAnActOnKeys),
        ActOnKeys::State => {
            act_without_words(Act::State, word, rest).map_err(Misuse::OfAnActOnKeys)
        }
        ActOnKeys::Lock => act_without_words(Act::Lock, word, rest).map_err(Misuse::OfAnActOnKeys),
        ActOnKeys::Enroll => {
            act_without_words(Act::Enroll, word, rest).map_err(Misuse::OfAnActOnKeys)
        }
    }
}

fn act_from_words(words: &[String]) -> Result<Act, Misuse> {
    let Some((act, rest)) = words.split_first() else {
        return Err(Misuse::OfVaultKey(Failure::NoAct));
    };
    if act == PART {
        return act_on_keys_from(rest);
    }
    if let Some(renamed) = ActOnKeys::of_the_old_word(act) {
        return Err(Misuse::Renamed(Renamed::Act(renamed)));
    }
    act_of_vault_key_from(act, rest).map_err(Misuse::OfVaultKey)
}

fn words_in(arguments: &[OsString]) -> Vec<String> {
    arguments
        .iter()
        .map(|word| word.to_string_lossy().into_owned())
        .collect()
}

fn act_of_words_in_utf8(
    arguments: &[OsString],
    read: impl Fn(&[String]) -> Result<Act, Misuse>,
) -> Result<Act, Misuse> {
    let act = read(&words_in(arguments))?;
    if arguments.iter().all(|word| word.to_str().is_some()) {
        Ok(act)
    } else {
        Err(Misuse::WordThatIsNoUtf8)
    }
}

pub fn act_from(arguments: &[OsString]) -> Result<Act, Misuse> {
    act_of_words_in_utf8(arguments, act_from_words)
}

pub fn act_on_keys(arguments: &[OsString]) -> Result<Act, Misuse> {
    act_of_words_in_utf8(arguments, act_on_keys_from)
}

#[must_use]
pub fn act_of_a_part(arguments: &[OsString]) -> Option<Result<Act, Misuse>> {
    let words = words_in(arguments);
    let (part, rest) = words.split_first()?;
    act_of_a_part_from(part, rest).map(|act| act.map_err(Misuse::OfAPart))
}
