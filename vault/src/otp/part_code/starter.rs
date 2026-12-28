use super::enrollment::Enrollment;
use crate::own_file::PART;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::fmt;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use zeroize::Zeroizing;

pub struct Programs {
    pub sudo: PathBuf,
    pub vault: PathBuf,
}

#[derive(Debug)]
pub enum Failure {
    SudoNotStarted(io::Error),
    NotLocked(String),
    AnswerNotRead(io::Error),
    NotHeld(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::SudoNotStarted(cause) => {
                write!(formatter, "sudo 로 vault 를 시작하지 못했습니다: {cause}")
            }
            Self::NotLocked(what_it_wrote) => write!(
                formatter,
                "열려 있던 키를 vault key lock 으로 닫지 못했습니다: {what_it_wrote}"
            ),
            Self::AnswerNotRead(cause) => write!(
                formatter,
                "키를 쥘 vault 프로세스의 답을 읽지 못했습니다: {cause}"
            ),
            Self::NotHeld(what_it_wrote) => write!(
                formatter,
                "키를 쥘 vault 프로세스가 키를 열지 못했습니다: {what_it_wrote}"
            ),
        }
    }
}

fn part_as_the_user(programs: &Programs, enrollment: &Enrollment, word: &str) -> Command {
    let mut command = Command::new(&programs.sudo);
    command
        .env_clear()
        .args(["-n", "-H", "-u"])
        .arg(format!("#{}", enrollment.user))
        .arg(&programs.vault)
        .args([PART, word]);
    command
}

fn text_of(bytes: &[u8]) -> String {
    String::from_utf8_lossy(bytes).trim().to_owned()
}

fn lock(programs: &Programs, enrollment: &Enrollment) -> Result<(), Failure> {
    let output = part_as_the_user(programs, enrollment, "lock")
        .stdin(Stdio::null())
        .output()
        .map_err(Failure::SudoNotStarted)?;
    if output.status.success() {
        Ok(())
    } else {
        Err(Failure::NotLocked(text_of(&output.stderr)))
    }
}

fn given_the_key(hold: &mut Child, enrollment: &Enrollment) -> bool {
    let line = Zeroizing::new(format!(
        "{}\n",
        STANDARD.encode(enrollment.vault_key.as_slice())
    ));
    hold.stdin
        .take()
        .is_some_and(|mut input| input.write_all(line.as_bytes()).is_ok())
}

fn line_of(hold: &mut Child) -> Result<String, Failure> {
    let mut line = String::new();
    if let Some(output) = hold.stdout.take() {
        BufReader::new(output)
            .read_line(&mut line)
            .map_err(Failure::AnswerNotRead)?;
    }
    Ok(line)
}

fn what_it_wrote_when_it_ended(mut hold: Child) -> Failure {
    let mut message = Vec::new();
    let read = hold
        .stderr
        .take()
        .map(|mut errors| errors.read_to_end(&mut message));
    match (read, hold.wait()) {
        (Some(Ok(_)), Ok(status)) => Failure::NotHeld(format!("{} ({status})", text_of(&message))),
        (Some(Err(cause)), _) | (_, Err(cause)) => Failure::AnswerNotRead(cause),
        (None, Ok(status)) => Failure::NotHeld(status.to_string()),
    }
}

fn hold(programs: &Programs, enrollment: &Enrollment) -> Result<(), Failure> {
    let mut hold = part_as_the_user(programs, enrollment, "hold")
        .arg(&enrollment.vault_file)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0)
        .spawn()
        .map_err(Failure::SudoNotStarted)?;
    let line = if given_the_key(&mut hold, enrollment) {
        line_of(&mut hold)?
    } else {
        String::new()
    };
    if line.is_empty() {
        Err(what_it_wrote_when_it_ended(hold))
    } else {
        Ok(())
    }
}

pub fn open_the_keys(programs: &Programs, enrollment: &Enrollment) -> Result<(), Failure> {
    lock(programs, enrollment)?;
    hold(programs, enrollment)
}
