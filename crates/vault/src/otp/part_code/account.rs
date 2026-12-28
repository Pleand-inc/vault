use std::fmt;
use std::io;
use std::ops::RangeInclusive;
use std::path::Path;
use std::process::{Command, Stdio};

pub const NAME_OF_THE_ACCOUNT: &str = "_vaultotp";
const RECORD_OF_THE_ACCOUNT: &str = "/Users/_vaultotp";
const NUMBERS_OF_THE_ACCOUNT: RangeInclusive<u32> = 450..=499;
const KEY_OF_THE_NUMBER: &str = "UniqueID";
const OTHER_VALUES_OF_THE_ACCOUNT: [[&str; 2]; 6] = [
    ["PrimaryGroupID", "4294967294"],
    ["UserShell", "/usr/bin/false"],
    ["NFSHomeDirectory", "/var/empty"],
    ["RealName", "vault"],
    ["IsHidden", "1"],
    ["Password", "*"],
];

#[derive(Debug)]
pub enum Failure {
    DsclNotStarted(io::Error),
    RefusedByDscl(String),
    NoFreeNumber,
    NumberNotKept(i64),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let (first, last) = (NUMBERS_OF_THE_ACCOUNT.start(), NUMBERS_OF_THE_ACCOUNT.end());
        match self {
            Self::DsclNotStarted(cause) => {
                write!(formatter, "dscl 을 시작하지 못했습니다: {cause}")
            }
            Self::RefusedByDscl(what_it_said) => {
                write!(formatter, "dscl 이 받지 않았습니다: {what_it_said}")
            }
            Self::NoFreeNumber => write!(
                formatter,
                "{first}부터 {last} 사이에 빈 번호가 없습니다"
            ),
            Self::NumberNotKept(number) => write!(
                formatter,
                "{NAME_OF_THE_ACCOUNT} 사용자의 번호 {number} 를 다른 사용자도 쓰거나, 그 번호가 {first}부터 {last} 사이가 아닙니다"
            ),
        }
    }
}

fn said_by(dscl: &Path, words: &[&str]) -> Result<String, Failure> {
    let output = Command::new(dscl)
        .arg(".")
        .args(words)
        .env_clear()
        .stdin(Stdio::null())
        .output()
        .map_err(Failure::DsclNotStarted)?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).into_owned())
    } else {
        Err(Failure::RefusedByDscl(
            format!(
                "{} {}",
                output.status,
                String::from_utf8_lossy(&output.stderr).trim()
            )
            .trim()
            .to_owned(),
        ))
    }
}

struct NumberedUser {
    name: String,
    number: i64,
}

fn numbered_user_in(line: &str) -> Option<NumberedUser> {
    let (name, number) = line.trim().split_once(char::is_whitespace)?;
    number.trim().parse().ok().map(|number| NumberedUser {
        name: name.to_owned(),
        number,
    })
}

fn number_of_the_account(users: &[NumberedUser]) -> Result<u32, Failure> {
    let is_of_another_user = |number: i64| {
        users
            .iter()
            .any(|user| user.number == number && user.name != NAME_OF_THE_ACCOUNT)
    };
    match users.iter().find(|user| user.name == NAME_OF_THE_ACCOUNT) {
        Some(account) => NUMBERS_OF_THE_ACCOUNT
            .into_iter()
            .find(|number| i64::from(*number) == account.number)
            .filter(|number| !is_of_another_user(i64::from(*number)))
            .ok_or(Failure::NumberNotKept(account.number)),
        None => NUMBERS_OF_THE_ACCOUNT
            .rev()
            .find(|number| !is_of_another_user(i64::from(*number)))
            .ok_or(Failure::NoFreeNumber),
    }
}

pub fn make(dscl: &Path) -> Result<u32, Failure> {
    let users: Vec<NumberedUser> = said_by(dscl, &["-list", "/Users", KEY_OF_THE_NUMBER])?
        .lines()
        .filter_map(numbered_user_in)
        .collect();
    let number = number_of_the_account(&users)?;
    said_by(dscl, &["-create", RECORD_OF_THE_ACCOUNT])?;
    let number_as_a_word = number.to_string();
    for [key, value] in [[KEY_OF_THE_NUMBER, number_as_a_word.as_str()]]
        .into_iter()
        .chain(OTHER_VALUES_OF_THE_ACCOUNT)
    {
        said_by(dscl, &["-create", RECORD_OF_THE_ACCOUNT, key, value])?;
    }
    Ok(number)
}

pub fn delete(dscl: &Path) -> Result<(), Failure> {
    let is_there = said_by(dscl, &["-list", "/Users"])?
        .lines()
        .any(|line| line.trim() == NAME_OF_THE_ACCOUNT);
    if is_there {
        said_by(dscl, &["-delete", RECORD_OF_THE_ACCOUNT])?;
    }
    Ok(())
}
