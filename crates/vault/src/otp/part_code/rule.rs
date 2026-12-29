use super::account::NAME_OF_THE_ACCOUNT;
use crate::otp::files::{delete_what_is_there, none_when_missing};
use std::fmt;
use std::fs::{self, OpenOptions, Permissions};
use std::io::{self, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const NAME_OF_THE_FILE: &str = "vault-key-code";
const NAME_OF_THE_FILE_BEING_WRITTEN: &str = "vault-key-code.new";
const MODE_OF_THE_FILE: u32 = 0o440;
const READ_AS_A_PATTERN_IN_THE_NAME_OF_A_PROGRAM: &str = "*?[]\\";
const ESCAPED_IN_THE_NAME_OF_A_PROGRAM: &str = " ,:=#";
const ESCAPED_IN_A_WORD: &str = " ,:=#!^*?[]";
const A_BACKSLASH_IN_A_WORD: &str = r"\\\\";

#[derive(Debug)]
pub enum Failure {
    ProgramThatNoRuleHolds,
    VaultFileThatNoRuleHolds,
    VisudoNotStarted(io::Error),
    NotGivenToVisudo(io::Error),
    Refused(String),
    NotWritten(PathBuf, io::Error),
    NotDeleted(PathBuf, io::Error),
    NotRead(PathBuf, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ProgramThatNoRuleHolds => formatter.write_str(
                "등록하지 못했습니다. vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 설치 파일이나 scripts/install.sh 로 다시 설치한 뒤 실행하세요",
            ),
            Self::VaultFileThatNoRuleHolds => formatter.write_str(
                "등록하지 못했습니다. 금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 파일을 옮긴 뒤 다시 실행하세요",
            ),
            Self::VisudoNotStarted(cause) => write!(
                formatter,
                "sudo 규칙을 검사할 visudo 를 시작하지 못해 아무것도 쓰지 않았습니다: {cause}"
            ),
            Self::NotGivenToVisudo(cause) => write!(
                formatter,
                "sudo 규칙을 visudo 에 건네지 못해 아무것도 쓰지 않았습니다: {cause}"
            ),
            Self::Refused(what_visudo_said) => write!(
                formatter,
                "visudo 가 sudo 규칙을 받지 않아 아무것도 쓰지 않았습니다: {what_visudo_said}. vault 와 금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있는지 확인하고 다시 등록하세요"
            ),
            Self::NotWritten(folder, cause) => write!(
                formatter,
                "등록 파일은 썼지만 sudo 규칙을 {} 에 쓰지 못했습니다: {cause}. 그 폴더를 고친 뒤 다시 등록하세요",
                folder.display()
            ),
            Self::NotDeleted(file, cause) => write!(
                formatter,
                "sudo 규칙 {} 을 지우지 못했습니다: {cause}",
                file.display()
            ),
            Self::NotRead(file, cause) => write!(
                formatter,
                "sudo 규칙 {} 을 읽지 못했습니다: {cause}",
                file.display()
            ),
        }
    }
}

fn text_without_a_control_character(path: &Path) -> Option<&str> {
    path.to_str()
        .filter(|text| !text.chars().any(char::is_control))
}

fn with_a_backslash_before(escaped: &str, text: &str) -> String {
    text.chars()
        .flat_map(|character| {
            escaped
                .contains(character)
                .then_some('\\')
                .into_iter()
                .chain([character])
        })
        .collect()
}

fn as_the_name_of_a_program(program: &Path) -> Option<String> {
    text_without_a_control_character(program)
        .filter(|text| {
            !text.contains(|one| READ_AS_A_PATTERN_IN_THE_NAME_OF_A_PROGRAM.contains(one))
        })
        .map(|text| with_a_backslash_before(ESCAPED_IN_THE_NAME_OF_A_PROGRAM, text))
}

fn as_a_word(vault_file: &Path) -> Option<String> {
    text_without_a_control_character(vault_file)
        .map(|text| text.replace('\\', A_BACKSLASH_IN_A_WORD))
        .map(|text| with_a_backslash_before(ESCAPED_IN_A_WORD, &text))
}

pub struct PathsOfTheRules {
    program: String,
    vault_file: String,
}

pub fn paths_of_the_rules(program: &Path, vault_file: &Path) -> Result<PathsOfTheRules, Failure> {
    Ok(PathsOfTheRules {
        program: as_the_name_of_a_program(program).ok_or(Failure::ProgramThatNoRuleHolds)?,
        vault_file: as_a_word(vault_file).ok_or(Failure::VaultFileThatNoRuleHolds)?,
    })
}

pub fn text_of_the_rules(user: u32, program: &Path, vault_file: &Path) -> Result<String, Failure> {
    let PathsOfTheRules {
        program,
        vault_file,
    } = paths_of_the_rules(program, vault_file)?;
    Ok(format!(
        "#{user} ALL = ({NAME_OF_THE_ACCOUNT}) NOPASSWD: {program} part code open [0-9][0-9][0-9][0-9][0-9][0-9]\n\
         {NAME_OF_THE_ACCOUNT} ALL = (#{user}) NOPASSWD: {program} part lock, {program} part hold {vault_file}\n"
    ))
}

pub fn check_with(visudo: &Path, text: &str) -> Result<(), Failure> {
    let mut checking = Command::new(visudo)
        .args(["-c", "-f", "-"])
        .env_clear()
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(Failure::VisudoNotStarted)?;
    let given = match checking.stdin.take() {
        Some(mut input) => input.write_all(text.as_bytes()),
        None => Err(io::Error::from(io::ErrorKind::BrokenPipe)),
    };
    let output = checking
        .wait_with_output()
        .map_err(Failure::VisudoNotStarted)?;
    if output.status.success() {
        given.map_err(Failure::NotGivenToVisudo)
    } else {
        Err(Failure::Refused(format!(
            "{} {}",
            output.status,
            String::from_utf8_lossy(&output.stderr).trim()
        )))
    }
}

fn written(folder: &Path, text: &str) -> io::Result<()> {
    let being_written = folder.join(NAME_OF_THE_FILE_BEING_WRITTEN);
    delete_what_is_there(&being_written)?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(MODE_OF_THE_FILE)
        .open(&being_written)?;
    file.write_all(text.as_bytes())?;
    file.set_permissions(Permissions::from_mode(MODE_OF_THE_FILE))?;
    fs::rename(&being_written, folder.join(NAME_OF_THE_FILE))
}

pub fn write(folder: &Path, text: &str) -> Result<(), Failure> {
    written(folder, text).map_err(|cause| Failure::NotWritten(folder.to_owned(), cause))
}

pub fn delete(folder: &Path) -> Result<(), Failure> {
    let file = folder.join(NAME_OF_THE_FILE);
    delete_what_is_there(&file)
        .map(|_deleted_or_missing| ())
        .map_err(|cause| Failure::NotDeleted(file, cause))
}

pub fn is_written_as(text: &str, folder: &Path) -> Result<bool, Failure> {
    let file = folder.join(NAME_OF_THE_FILE);
    none_when_missing(fs::read(&file))
        .map(|found| found.is_some_and(|found| found == text.as_bytes()))
        .map_err(|cause| Failure::NotRead(file, cause))
}
