use super::kept_file::{
    as_it_stands, no_vault_at, not_read, of_another_form, without_a_vault_to_write, Change,
};
use super::messages::Message;
use super::request::Request;
use crate::sentences;
use std::path::Path;
use vault_file::form;
use vault_file::stored::{self, bytes_in};

pub fn read(file: &Path) -> Message {
    let bytes = match bytes_in(file) {
        Err(cause) => return not_read(&stored::Failure::NotRead(cause), file),
        Ok(None) => return no_vault_at(file),
        Ok(Some(bytes)) => bytes,
    };
    match form::read(&bytes) {
        Err(cause) => of_another_form(file, &sentences::of_the_form(&cause)),
        Ok(_) => as_it_stands(file, &bytes),
    }
}

pub fn write(file: &Path, request: Request) -> Message {
    let Some(vault) = request.vault else {
        return without_a_vault_to_write();
    };
    if let Err(cause) = form::read(vault.get().as_bytes()) {
        return Message::failure("invalid", sentences::of_the_form(&cause));
    }
    Change::to(&vault, request.base_revision).written_onto(file)
}
