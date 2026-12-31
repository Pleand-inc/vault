use super::account::NAME_OF_THE_ACCOUNT;
use crate::otp::files::delete_what_is_there;
use crate::otp::sudoers::{
    self, as_the_name_of_a_program, text_without_a_control_character, with_a_backslash_before,
    NotTaken,
};
use std::fmt;
use std::io;
use std::path::{Path, PathBuf};

const NAME_OF_THE_FILE: &str = "vault-key-code";
const ESCAPED_IN_A_WORD: &str = " ,:=#!^*?[]";
const A_BACKSLASH_IN_A_WORD: &str = r"\\\\";

#[derive(Debug)]
pub enum Failure {
    ProgramThatNoRuleHolds,
    VaultFileThatNoRuleHolds,
    NotTaken(NotTaken),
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
            Self::NotTaken(NotTaken::VisudoNotStarted(cause)) => write!(
                formatter,
                "sudo 규칙을 검사할 visudo 를 시작하지 못해 아무것도 쓰지 않았습니다: {cause}"
            ),
            Self::NotTaken(NotTaken::NotGivenToVisudo(cause)) => write!(
                formatter,
                "sudo 규칙을 visudo 에 건네지 못해 아무것도 쓰지 않았습니다: {cause}"
            ),
            Self::NotTaken(NotTaken::Refused(what_visudo_said)) => write!(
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
    sudoers::check_with(visudo, text).map_err(Failure::NotTaken)
}

pub fn write(folder: &Path, text: &str) -> Result<(), Failure> {
    sudoers::write(&folder.join(NAME_OF_THE_FILE), text)
        .map_err(|cause| Failure::NotWritten(folder.to_owned(), cause))
}

pub fn delete(folder: &Path) -> Result<(), Failure> {
    let file = folder.join(NAME_OF_THE_FILE);
    delete_what_is_there(&file)
        .map(|_deleted_or_missing| ())
        .map_err(|cause| Failure::NotDeleted(file, cause))
}

pub fn is_written_as(text: &str, folder: &Path) -> Result<bool, Failure> {
    let file = folder.join(NAME_OF_THE_FILE);
    sudoers::holds(&file, text).map_err(|cause| Failure::NotRead(file, cause))
}
