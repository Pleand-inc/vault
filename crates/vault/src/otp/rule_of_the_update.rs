use super::files::{delete_what_is_there, none_when_missing};
use super::part_code::machine::Machine;
use super::part_code::replaceable::{self, Trust};
use super::sudoers::{self, NotTaken};
use std::fmt;
use std::fs::{self, Metadata};
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use vault_update::handing_over::WORDS_THAT_TAKE_THE_FILES;

const NAME_OF_THE_FILE: &str = "vault-update";
const THE_WINDOW_COMES: &str = "다음 업데이트에도 관리자 확인 창이 뜹니다";
const EACH_RIGHT: u32 = 0o7777;

#[derive(Debug)]
pub enum NotWritten {
    ProgramThatNoRuleHolds,
    NotTaken(NotTaken),
    NotPut(io::Error),
}

#[derive(Debug)]
pub enum Outcome {
    AsBefore,
    New(PathBuf),
    NotWritten(NotWritten),
    ProgramThatAUserCanExchange(replaceable::Failure),
}

#[derive(Debug)]
pub struct NotDeleted(PathBuf, io::Error);

fn on_one_line(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

impl fmt::Display for NotWritten {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ProgramThatNoRuleHolds => {
                formatter.write_str("vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다")
            }
            Self::NotTaken(NotTaken::VisudoNotStarted(cause)) => {
                write!(formatter, "visudo 를 시작하지 못했습니다: {cause}")
            }
            Self::NotTaken(NotTaken::NotGivenToVisudo(cause)) => {
                write!(formatter, "visudo 에 규칙을 건네지 못했습니다: {cause}")
            }
            Self::NotTaken(NotTaken::Refused(what_visudo_said)) => write!(
                formatter,
                "visudo 가 규칙을 받지 않았습니다: {}",
                on_one_line(what_visudo_said)
            ),
            Self::NotPut(cause) => cause.fmt(formatter),
        }
    }
}

impl Outcome {
    pub fn line(&self) -> Option<String> {
        match self {
            Self::AsBefore => None,
            Self::New(file) => Some(format!(
                "관리자 계정에서는 다음 업데이트부터 관리자 확인 창 없이 설치합니다 (sudo 규칙: {}).",
                file.display()
            )),
            Self::NotWritten(cause) => Some(format!(
                "{THE_WINDOW_COMES}. 창을 없애는 sudo 규칙을 쓰지 못했습니다: {cause}"
            )),
            Self::ProgramThatAUserCanExchange(replaceable::Failure::NotRead(place, cause)) => {
                Some(format!(
                    "{THE_WINDOW_COMES}. {} 를 root 만 바꿀 수 있는지 확인하지 못했습니다: {cause}",
                    place.display()
                ))
            }
            Self::ProgramThatAUserCanExchange(
                replaceable::Failure::OfAnotherOwner(place, ..)
                | replaceable::Failure::WritableByOthers(place, ..),
            ) => Some(format!(
                "{THE_WINDOW_COMES}. {} 를 root 가 아닌 사용자가 바꿀 수 있습니다.",
                place.display()
            )),
        }
    }
}

impl fmt::Display for NotDeleted {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let Self(file, cause) = self;
        write!(
            formatter,
            "sudo 규칙 {} 을 지우지 못했습니다: {cause}",
            file.display()
        )
    }
}

fn text_for(installed_vault: &Path) -> Option<String> {
    let program = sudoers::as_the_name_of_a_program(installed_vault)?;
    let words = WORDS_THAT_TAKE_THE_FILES.join(" ");
    Some(format!("%admin ALL = (root) NOPASSWD: {program} {words}\n"))
}

fn put(text: &str, file: &Path, trust: &Trust) -> io::Result<bool> {
    let there = none_when_missing(fs::symlink_metadata(file))?.filter(Metadata::is_file);
    let Some(there) = there else {
        return sudoers::write(file, text).map(|()| false);
    };
    let was_held = sudoers::holds(file, text)?;
    let has_the_mode = there.permissions().mode() & EACH_RIGHT == sudoers::MODE_OF_THE_FILE;
    if !(was_held && has_the_mode && matches!(trust.is_of_root(file), Ok(true))) {
        sudoers::write(file, text)?;
    }
    Ok(was_held)
}

fn written_at(file: &Path, machine: &Machine) -> Result<bool, NotWritten> {
    let text = text_for(&machine.installed_vault).ok_or(NotWritten::ProgramThatNoRuleHolds)?;
    sudoers::check_with(&machine.visudo, &text).map_err(NotWritten::NotTaken)?;
    put(&text, file, &machine.trust).map_err(NotWritten::NotPut)
}

pub fn let_the_administrators_update(machine: &Machine) -> Result<Outcome, NotDeleted> {
    let file = machine.folder_of_the_rules.join(NAME_OF_THE_FILE);
    let vault = &machine.installed_vault;
    if let Err(exchangeable) = machine.trust.check_the_program(vault, vault) {
        return match delete_what_is_there(&file) {
            Ok(_deleted_or_missing) => Ok(Outcome::ProgramThatAUserCanExchange(exchangeable)),
            Err(cause) => Err(NotDeleted(file, cause)),
        };
    }
    Ok(match written_at(&file, machine) {
        Ok(true) => Outcome::AsBefore,
        Ok(false) => Outcome::New(file),
        Err(cause) => Outcome::NotWritten(cause),
    })
}
