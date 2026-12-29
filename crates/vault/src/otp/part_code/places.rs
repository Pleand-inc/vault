use std::path::{Path, PathBuf};

pub const INSTALLED_VAULT: &str = "/Library/Application Support/vault/bin/vault";
pub const FOLDER_OF_THE_LINK: &str = "/usr/local/bin";
pub const NAME_OF_THE_LINK: &str = "vault";
pub const CODE_FOLDER: &str = "/Library/Application Support/vault/code";
const NAME_OF_THE_ENROLLMENT_FOLDER: &str = "enrollment";
const NAME_OF_THE_ENROLLMENT_FILE: &str = "enrollment.json";
const NAME_OF_THE_FILE_BEING_WRITTEN: &str = "enrollment.json.new";
const NAME_OF_THE_LOCK: &str = "enrollment.lock";

pub struct Places {
    pub code_folder: PathBuf,
    pub enrollment_folder: PathBuf,
    pub enrollment_file: PathBuf,
    pub file_being_written: PathBuf,
    pub lock: PathBuf,
}

#[must_use]
pub fn places_in(code_folder: &Path) -> Places {
    let enrollment_folder = code_folder.join(NAME_OF_THE_ENROLLMENT_FOLDER);
    Places {
        code_folder: code_folder.to_owned(),
        enrollment_file: enrollment_folder.join(NAME_OF_THE_ENROLLMENT_FILE),
        file_being_written: enrollment_folder.join(NAME_OF_THE_FILE_BEING_WRITTEN),
        lock: enrollment_folder.join(NAME_OF_THE_LOCK),
        enrollment_folder,
    }
}
