use super::kept_file::{
    as_it_stands, no_vault_at, not_read, of_another_form, without_a_vault_to_write, Change,
};
use super::messages::Message;
use super::request::Request;
use crate::sentences;
use serde::Serialize;
use std::path::Path;
use vault_file::further::{self, file_beside, find_beside, folder_beside, Found, Identifier};
use vault_file::stored::{self, bytes_in, vault_in};

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FurtherFiles {
    further_vaults: Vec<String>,
    unread: Vec<String>,
}

impl From<Found> for FurtherFiles {
    fn from(found: Found) -> Self {
        Self {
            further_vaults: found.opened.iter().map(Identifier::text).collect(),
            unread: found
                .unread
                .iter()
                .map(|file| file.display().to_string())
                .collect(),
        }
    }
}

fn id_of_the_first(first: &Path) -> Result<Option<String>, Box<Message>> {
    match vault_in(first) {
        Ok(vault) => Ok(vault.map(|vault| vault.id().to_owned())),
        Err(stored::Failure::Form(cause)) => Err(Box::new(of_another_form(
            first,
            &sentences::of_the_form(&cause),
        ))),
        Err(
            cause @ (stored::Failure::NotRead(_)
            | stored::Failure::NotJson(_)
            | stored::Failure::NotWritten(_)),
        ) => Err(Box::new(not_read(&cause, first))),
    }
}

fn files_that_open_with(first: &Path) -> Result<Found, Box<Message>> {
    let Some(opener) = id_of_the_first(first)? else {
        return Ok(Found::default());
    };
    find_beside(first, &opener).map_err(|cause| {
        Box::new(not_read(
            &stored::Failure::NotRead(cause),
            &folder_beside(first),
        ))
    })
}

pub fn list(first: &Path) -> Message {
    match files_that_open_with(first) {
        Ok(found) => Message {
            further_files: Some(FurtherFiles::from(found)),
            ..Message::success()
        },
        Err(answer) => *answer,
    }
}

fn given(file: &Path, opener: &str) -> Message {
    let bytes = match bytes_in(file) {
        Err(cause) => return not_read(&stored::Failure::NotRead(cause), file),
        Ok(None) => return no_vault_at(file),
        Ok(Some(bytes)) => bytes,
    };
    match further::read_from(file, &bytes) {
        Err(cause) => of_another_form(file, &sentences::of_a_further_file(&cause)),
        Ok(vault) if vault.opened_by == opener => as_it_stands(file, &bytes),
        Ok(_) => no_vault_at(file),
    }
}

pub fn read(first: &Path, request: &Request) -> Message {
    let Some(id) = request.further_vault.as_deref().and_then(Identifier::read) else {
        return Message::bad_request();
    };
    let file = file_beside(first, &id);
    match id_of_the_first(first) {
        Err(answer) => *answer,
        Ok(None) => no_vault_at(&file),
        Ok(Some(opener)) => given(&file, &opener),
    }
}

pub fn write(first: &Path, request: Request) -> Message {
    let Some(vault) = request.vault else {
        return without_a_vault_to_write();
    };
    let further = match further::read(vault.get().as_bytes()) {
        Err(cause) => return Message::failure("invalid", sentences::of_a_further_file(&cause)),
        Ok(further) => further,
    };
    match id_of_the_first(first) {
        Err(answer) => *answer,
        Ok(opener) if opener.as_ref() == Some(&further.opened_by) => {
            Change::to(&vault, request.base_revision).written_onto(&file_beside(first, &further.id))
        }
        Ok(_) => Message::failure("invalid", "이 금고가 여는 계정 파일이 아니에요"),
    }
}
