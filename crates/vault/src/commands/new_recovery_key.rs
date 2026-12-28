use super::failure::Failure;
use super::session::{Session, TRIES};
use crate::sentences;
use crate::terminal;
use std::fs;
use std::path::PathBuf;
use time::OffsetDateTime;
use vault_file::form::Vault;
use vault_file::recovery_key_file::{IssuedKey, Readme, Saved};
use vault_file::settings::folder_for_a_recovery_key;
use zeroize::Zeroizing;

const NO_FOLDER: &str = "-";
const LAST_CHARACTERS: usize = 4;

pub struct NewRecoveryKey {
    pub key: Zeroizing<String>,
    pub vault: Vault,
    pub title: &'static str,
}

impl NewRecoveryKey {
    fn show(&self, session: &mut Session) -> Result<(), Failure> {
        let purpose = if self.vault.has_a_master_password() {
            "마스터 비밀번호를 잊었을 때 금고를 여는 유일한 수단입니다."
        } else {
            "패스키를 쓸 수 없을 때 금고를 여는 유일한 수단입니다."
        };
        session
            .terminal
            .show_on_another_screen(&[
                self.title,
                "",
                &Zeroizing::new(format!("    {}", self.key.as_str())),
                "",
                purpose,
                "이 키가 있으면 비밀번호 없이도 금고를 열 수 있습니다.",
                "다음 단계에서 파일로 저장하거나, 종이에 적어 두세요. 이 화면을 닫으면 다시 볼 수 없습니다.",
            ])
            .map_err(Failure::Terminal)
    }

    fn issued_now(&self) -> Result<IssuedKey, Failure> {
        Ok(IssuedKey {
            key: self.key.clone(),
            id_of_the_vault: self.vault.id().to_owned(),
            moment: OffsetDateTime::now_local().map_err(Failure::NoLocalTime)?,
        })
    }

    fn save_into(&self, session: &mut Session, folder: &str) -> Result<Option<PathBuf>, Failure> {
        let question = format!("{folder} 에 복구 키 파일을 저장합니다. 이 파일이 있으면 마스터 비밀번호 없이 금고를 열 수 있습니다. 저장할까요?");
        if !session.confirm(&question)? {
            return Ok(None);
        }
        let folders = session.folders()?;
        match self.issued_now()?.save(&folders, folder) {
            Ok(saved) => {
                say_what_was_saved(session, &saved);
                Ok(Some(saved.file))
            }
            Err(cause) => {
                let cause =
                    sentences::of_a_recovery_key_file(&cause, &folders.of_the_configuration);
                session
                    .terminal
                    .say(&format!("저장하지 못했습니다: {cause}"));
                Ok(None)
            }
        }
    }

    fn save(&self, session: &mut Session) -> Result<Option<PathBuf>, Failure> {
        let folders = session.folders()?;
        let offered = folder_for_a_recovery_key(&folders)
            .map_err(|cause| Failure::NoFolderForARecoveryKey(cause, folders.of_the_configuration))?
            .display()
            .to_string();
        for _ in 0..TRIES {
            let typed = session.ask(&format!(
                "복구 키를 저장할 폴더 [{offered}] (저장하지 않으려면 {NO_FOLDER}): "
            ))?;
            if typed == NO_FOLDER {
                break;
            }
            let folder = if typed.is_empty() { &offered } else { &typed };
            if let Some(file) = self.save_into(session, folder)? {
                return Ok(Some(file));
            }
        }
        Ok(None)
    }

    fn last_characters(&self) -> String {
        let characters_before = self.key.chars().count().saturating_sub(LAST_CHARACTERS);
        self.key.chars().skip(characters_before).collect()
    }

    fn ask_for_its_last_characters(&self, session: &mut Session) -> Result<(), Failure> {
        for _ in 0..TRIES {
            let typed = session.ask("확인: 복구 키의 마지막 4글자를 입력하세요: ")?;
            if typed.eq_ignore_ascii_case(&self.last_characters()) {
                return Ok(());
            }
            session
                .terminal
                .say("맞지 않습니다. 복구 키를 다시 보여드립니다.");
            self.show(session)?;
        }
        Err(Failure::Terminal(terminal::Failure::Cancelled))
    }

    pub fn give(
        &self,
        session: &mut Session,
        write_the_vault: impl FnOnce(&Session) -> Result<(), Failure>,
    ) -> Result<(), Failure> {
        self.show(session)?;
        let saved = self.save(session)?;
        if saved.is_none() {
            self.ask_for_its_last_characters(session)?;
        }
        write_the_vault(session).map_err(|failure| without_the_file(saved, failure))
    }
}

fn say_what_was_saved(session: &mut Session, saved: &Saved) {
    session
        .terminal
        .say(&format!("저장했습니다: {}", saved.file.display()));
    session.terminal.say(match saved.readme {
        Readme::IsTheNotice => "같은 폴더에 AI 에이전트 접근 금지 안내문(README.md)을 두었습니다.",
        Readme::IsOfThePerson => {
            "이 폴더에는 이미 다른 README.md 가 있어 AI 접근 금지 안내문을 쓰지 않았습니다."
        }
    });
}

fn without_the_file(saved: Option<PathBuf>, failure: Failure) -> Failure {
    let Some(file) = saved else {
        return failure;
    };
    match fs::remove_file(&file) {
        Ok(()) => failure,
        Err(cause) => Failure::FileOfAKeyLeft(Box::new(failure), file, cause),
    }
}
