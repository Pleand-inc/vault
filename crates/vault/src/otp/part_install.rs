use super::files::{delete_what_is_there, make_a_missing_folder};
use super::part_code::machine::Machine;
use super::part_code::places::{places_in, NAME_OF_THE_LINK};
use super::part_code::program::{self, own_file_of, NAME_OF_ROOT};
use super::part_code::{enrollment, machine, machine_of_the_codes, rule, WORD_OF_THE_CODES};
use super::rule_of_the_update::{self, let_the_administrators_update};
use crate::own_file::{OwnFile, PART};
use std::ffi::OsString;
use std::fmt;
use std::fs;
use std::io::{self, Write};
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use std::process::Stdio;

const WORD_OF_THE_INSTALL: &str = "install";
const WORD_OF_ADOPT: &str = "adopt";
const NAME_OF_THE_NEW_LINK: &str = ".vault.new";
const PROGRAM_OF_THE_KEYS: &str = "vault-key";
const PROGRAM_OF_THE_CODES: &str = "vault-key-code";
const HELPER_OF_THE_PRESENCE: &str = "vault-key-presence";
const LOST_ENROLLMENT: &str = "이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.";
const KEYS_OF_AN_EARLIER_INSTALL: &str = "이전 설치가 연 키가 아직 열려 있으면 vault key lock 으로 닫으세요. 닫기 전에는 Touch ID 를 묻는 실행이 실패합니다.";
const STATUS_OF_A_FAILURE: u8 = 1;
const STATUS_OF_A_MISUSE: u8 = 2;

#[derive(Debug)]
enum Failure {
    WordsAfterInstall,
    NotStartedByAnInstall,
    UserNotKnown(machine::Failure),
    OwnFileNotKnown(program::Failure),
    LinkNotWritten(PathBuf, io::Error),
    Enrollment(enrollment::Failure),
    AdoptNotStarted(io::Error),
    Rules(rule::Failure),
    NotDeleted(PathBuf, io::Error),
    RuleOfTheUpdate(rule_of_the_update::NotDeleted),
    NotTold(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::WordsAfterInstall => {
                formatter.write_str("install 뒤에는 아무것도 적지 않습니다.")
            }
            Self::NotStartedByAnInstall => formatter.write_str(
                "이 명령은 직접 실행하지 않습니다. 설치 파일과 scripts/install.sh 와 vault update install 이 설치하면서 실행합니다.",
            ),
            Self::UserNotKnown(cause) => write!(formatter, "{cause}."),
            Self::OwnFileNotKnown(cause) => cause.fmt(formatter),
            Self::LinkNotWritten(link, cause) => write!(
                formatter,
                "{} 링크를 만들지 못해 설치를 마치지 못했습니다: {cause}.",
                link.display()
            ),
            Self::Enrollment(cause) => write!(formatter, "{cause}."),
            Self::AdoptNotStarted(cause) => write!(
                formatter,
                "이전 등록을 옮길 vault 를 시작하지 못했습니다: {cause}."
            ),
            Self::Rules(cause) => write!(formatter, "{cause}."),
            Self::NotDeleted(program, cause) => write!(
                formatter,
                "이전 설치의 {} 를 지우지 못했습니다: {cause}.",
                program.display()
            ),
            Self::RuleOfTheUpdate(cause) => write!(formatter, "{cause}."),
            Self::NotTold(cause) => write!(formatter, "표준 출력에 쓰지 못했습니다 ({cause})."),
        }
    }
}

impl From<Failure> for super::Failure {
    fn from(failure: Failure) -> Self {
        let status = match failure {
            Failure::WordsAfterInstall => STATUS_OF_A_MISUSE,
            Failure::NotStartedByAnInstall
            | Failure::UserNotKnown(_)
            | Failure::OwnFileNotKnown(_)
            | Failure::LinkNotWritten(..)
            | Failure::Enrollment(_)
            | Failure::AdoptNotStarted(_)
            | Failure::Rules(_)
            | Failure::NotDeleted(..)
            | Failure::RuleOfTheUpdate(_)
            | Failure::NotTold(_) => STATUS_OF_A_FAILURE,
        };
        Self::OfAnAct {
            message: failure.to_string(),
            status,
        }
    }
}

fn tell(line: &str) -> Result<(), Failure> {
    writeln!(io::stdout(), "{line}").map_err(Failure::NotTold)
}

fn check_that_an_install_started_it(machine: &Machine) -> Result<(), Failure> {
    let user = (machine.name_of_the_user)().map_err(Failure::UserNotKnown)?;
    let vault = own_file_of(machine).map_err(Failure::OwnFileNotKnown)?;
    if user == NAME_OF_ROOT && vault == machine.installed_vault {
        Ok(())
    } else {
        Err(Failure::NotStartedByAnInstall)
    }
}

fn leads_to(installed_vault: &Path, link: &Path) -> bool {
    fs::read_link(link).is_ok_and(|target| target == installed_vault)
}

fn put_a_link_to(installed_vault: &Path, link: &Path) -> io::Result<()> {
    if leads_to(installed_vault, link) {
        return Ok(());
    }
    let new = link.with_file_name(NAME_OF_THE_NEW_LINK);
    link.parent().map_or(Ok(()), make_a_missing_folder)?;
    delete_what_is_there(&new)?;
    symlink(installed_vault, &new)?;
    fs::rename(&new, link).or_else(|cause| delete_what_is_there(&new).and(Err(cause)))
}

fn link_the_command(machine: &Machine) -> Result<(), Failure> {
    let link = machine.folder_of_the_link.join(NAME_OF_THE_LINK);
    put_a_link_to(&machine.installed_vault, &link)
        .map_err(|cause| Failure::LinkNotWritten(link, cause))
}

fn is_adopted() -> Result<bool, Failure> {
    OwnFile::of_this_process()
        .as_the_part(&[WORD_OF_THE_CODES, WORD_OF_ADOPT])
        .and_then(|mut adopt| adopt.stdin(Stdio::null()).status())
        .map(|status| status.success())
        .map_err(Failure::AdoptNotStarted)
}

fn carry_the_enrollment_over(machine: &Machine) -> Result<(), Failure> {
    let is_enrolled =
        enrollment::is_there(&places_in(&machine.code_folder)).map_err(Failure::Enrollment)?;
    if is_enrolled && is_adopted()? {
        return Ok(());
    }
    rule::delete(&machine.folder_of_the_rules).map_err(Failure::Rules)?;
    if is_enrolled {
        tell(LOST_ENROLLMENT)
    } else {
        Ok(())
    }
}

fn delete_of_an_earlier_install(program: PathBuf) -> Result<bool, Failure> {
    delete_what_is_there(&program).map_err(|cause| Failure::NotDeleted(program, cause))
}

fn delete_the_programs_of_an_earlier_install(machine: &Machine) -> Result<(), Failure> {
    for program in [
        machine.folder_of_the_link.join(PROGRAM_OF_THE_KEYS),
        machine.code_folder.join(PROGRAM_OF_THE_KEYS),
        machine.code_folder.join(PROGRAM_OF_THE_CODES),
    ] {
        delete_of_an_earlier_install(program)?;
    }
    if delete_of_an_earlier_install(machine.folder_of_the_link.join(HELPER_OF_THE_PRESENCE))? {
        tell(KEYS_OF_AN_EARLIER_INSTALL)
    } else {
        Ok(())
    }
}

fn finish_the_install(machine: &Machine) -> Result<(), Failure> {
    check_that_an_install_started_it(machine)?;
    link_the_command(machine)?;
    carry_the_enrollment_over(machine)?;
    delete_the_programs_of_an_earlier_install(machine)?;
    let_the_administrators_update(machine)
        .map_err(Failure::RuleOfTheUpdate)?
        .line()
        .map_or(Ok(()), |line| tell(&line))
}

fn done(words: &[OsString]) -> Result<(), super::Failure> {
    if !words.is_empty() {
        return Err(Failure::WordsAfterInstall.into());
    }
    Ok(finish_the_install(&machine_of_the_codes()?)?)
}

pub fn run_a_part(arguments: &[OsString]) -> Option<Result<(), super::Failure>> {
    let [part, install, words @ ..] = arguments else {
        return None;
    };
    (part == PART && install == WORD_OF_THE_INSTALL).then(|| done(words))
}
