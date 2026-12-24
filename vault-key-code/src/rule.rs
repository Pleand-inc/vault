use std::fmt;
use std::fs::{self, OpenOptions, Permissions};
use std::io::{self, Write};
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

pub const NAME_OF_THE_RULE: &str = "vault-key-code";
const NAME_OF_THE_RULE_BEING_WRITTEN: &str = "vault-key-code.new";
const MODE_OF_THE_RULE: u32 = 0o440;

#[derive(Debug)]
pub enum Failure {
    VisudoNotStarted(io::Error),
    NotGivenToVisudo(io::Error),
    Refused(String),
    NotWritten(PathBuf, io::Error),
    NotDeleted(PathBuf, io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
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
                "visudo 가 sudo 규칙을 받지 않아 아무것도 쓰지 않았습니다: {what_visudo_said}. 코드 폴더의 경로에 sudo 규칙에 쓸 수 없는 글자가 있는지 확인하고, scripts/install.sh 가 설치한 경로로 다시 등록하세요"
            ),
            Self::NotWritten(folder, cause) => write!(
                formatter,
                "등록 파일은 썼지만 sudo 규칙을 {} 에 쓰지 못했습니다: {cause}. 그 폴더를 고친 뒤 다시 등록하세요",
                folder.display()
            ),
            Self::NotDeleted(rule, cause) => write!(
                formatter,
                "sudo 규칙 {} 을 지우지 못해 등록 파일도 지우지 않았습니다: {cause}",
                rule.display()
            ),
        }
    }
}

#[must_use]
pub fn text_of_the_rule(user: u32, program: &Path) -> String {
    format!(
        "#{user} ALL = (root) NOPASSWD: {} open [0-9][0-9][0-9][0-9][0-9][0-9]\n",
        program.display().to_string().replace(' ', "\\ ")
    )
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
    let being_written = folder.join(NAME_OF_THE_RULE_BEING_WRITTEN);
    match fs::remove_file(&being_written) {
        Ok(()) => Ok(()),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(cause) => Err(cause),
    }?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(MODE_OF_THE_RULE)
        .open(&being_written)?;
    file.write_all(text.as_bytes())?;
    file.set_permissions(Permissions::from_mode(MODE_OF_THE_RULE))?;
    fs::rename(&being_written, folder.join(NAME_OF_THE_RULE))
}

pub fn write(folder: &Path, text: &str) -> Result<(), Failure> {
    written(folder, text).map_err(|cause| Failure::NotWritten(folder.to_owned(), cause))
}

pub fn delete(folder: &Path) -> Result<(), Failure> {
    let rule = folder.join(NAME_OF_THE_RULE);
    match fs::remove_file(&rule) {
        Ok(()) => Ok(()),
        Err(cause) if cause.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(cause) => Err(Failure::NotDeleted(rule, cause)),
    }
}

#[cfg(test)]
mod tests {
    use super::text_of_the_rule;
    use std::path::Path;

    #[test]
    fn names_the_user_by_its_id_and_the_program_with_its_spaces_escaped() {
        assert_eq!(
            text_of_the_rule(
                501,
                Path::new("/Library/Application Support/vault/code/vault-key-code")
            ),
            "#501 ALL = (root) NOPASSWD: /Library/Application\\ Support/vault/code/vault-key-code open [0-9][0-9][0-9][0-9][0-9][0-9]\n"
        );
    }
}
