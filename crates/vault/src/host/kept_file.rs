use super::messages::Message;
use crate::sentences;
use serde_json::value::RawValue;
use std::path::Path;
use vault_file::indent::{indented, on_one_line};
use vault_file::lock;
use vault_file::stored::{self, bytes_in, revision_of};
use vault_file::write::write_whole;

pub fn of_another_form(file: &Path, reason: &str) -> Message {
    Message::failure(
        "invalid",
        format!(
            "금고 파일 형식이 올바르지 않아요 ({}): {reason}",
            file.display()
        ),
    )
}

pub fn not_read(cause: &stored::Failure, file: &Path) -> Message {
    Message::failure("io", sentences::of_the_stored_file(cause, file))
}

pub fn without_a_vault_to_write() -> Message {
    Message::failure("bad-request", "저장할 금고가 요청에 없어요")
}

pub fn no_vault_at(file: &Path) -> Message {
    Message {
        vault: Some(RawValue::NULL.to_owned()),
        location: Some(file.display().to_string()),
        ..Message::success()
    }
}

pub fn as_it_stands(file: &Path, bytes: &[u8]) -> Message {
    let raw = RawValue::from_string(on_one_line(&String::from_utf8_lossy(bytes)));
    match raw {
        Ok(vault) => Message {
            vault: Some(vault),
            revision: Some(revision_of(bytes)),
            location: Some(file.display().to_string()),
            ..Message::success()
        },
        Err(cause) => of_another_form(file, &cause.to_string()),
    }
}

pub struct Change {
    text: String,
    base_revision: Option<String>,
}

impl Change {
    pub fn to(vault: &RawValue, base_revision: Option<String>) -> Self {
        Self {
            text: format!("{}\n", indented(vault.get())),
            base_revision,
        }
    }

    fn write_onto(&self, file: &Path) -> Result<Message, stored::Failure> {
        let revision = bytes_in(file)
            .map_err(stored::Failure::NotRead)?
            .map(|bytes| revision_of(&bytes));
        if revision != self.base_revision {
            let message = if revision.is_some() {
                "그 사이 금고 파일이 바뀌었어요. 다시 시도해 주세요"
            } else {
                "금고 파일이 사라졌어요. 이 화면을 닫고 다시 열어 주세요"
            };
            return Ok(Message {
                revision,
                ..Message::failure("conflict", message)
            });
        }
        write_whole(file, self.text.as_bytes()).map_err(stored::Failure::NotWritten)?;
        Ok(Message {
            revision: Some(revision_of(self.text.as_bytes())),
            location: Some(file.display().to_string()),
            ..Message::success()
        })
    }

    pub fn written_onto(&self, file: &Path) -> Message {
        match lock::holding(file, || self.write_onto(file)) {
            Ok(Ok(answer)) => answer,
            Ok(Err(cause)) => not_read(&cause, file),
            Err(cause) => Message::failure("io", sentences::of_the_lock(&cause, file)),
        }
    }
}
