use std::path::{Path, PathBuf};

const NAME_OF_VAULT_KEY: &str = "vault-key";
const NAME_OF_THE_ENROLLMENT_FOLDER: &str = "enrollment";
const NAME_OF_THE_ENROLLMENT_FILE: &str = "enrollment.json";
const NAME_OF_THE_LOCK: &str = "enrollment.lock";

pub struct Places {
    pub program: PathBuf,
    pub vault_key: PathBuf,
    pub enrollment_folder: PathBuf,
    pub enrollment_file: PathBuf,
    pub lock: PathBuf,
}

#[must_use]
pub fn places_beside(program: &Path) -> Places {
    let enrollment_folder = program.with_file_name(NAME_OF_THE_ENROLLMENT_FOLDER);
    Places {
        program: program.to_owned(),
        vault_key: program.with_file_name(NAME_OF_VAULT_KEY),
        enrollment_file: enrollment_folder.join(NAME_OF_THE_ENROLLMENT_FILE),
        lock: enrollment_folder.join(NAME_OF_THE_LOCK),
        enrollment_folder,
    }
}
