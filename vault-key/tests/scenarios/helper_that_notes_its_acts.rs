#![cfg(test)]

use crate::written_program::write_a_program;
use std::fs;
use std::path::Path;
use vault_key::enclave::HelperProgram;

const NAME_OF_THE_HELPER: &str = "vault-key-presence";

pub fn helper_in(folder: &Path) -> HelperProgram {
    HelperProgram {
        program: folder.join(NAME_OF_THE_HELPER),
        words: Vec::new(),
    }
}

pub fn write_a_helper_that_notes_its_acts(folder: &Path, starts: &Path) {
    write_a_program(
        &helper_in(folder).program,
        &format!(
            r#"printf '%s\n' "$1" >> '{folder}/acts'
if [ "$1" = make-asking-keys ] && [ -e '{folder}/makes-no-key' ]; then exit 1; fi
exec '{helper}' "$@""#,
            folder = folder.display(),
            helper = starts.display()
        ),
    );
}

pub fn acts_of_the_helper_in(folder: &Path) -> Vec<String> {
    fs::read_to_string(folder.join("acts"))
        .unwrap_or_default()
        .lines()
        .map(str::to_owned)
        .collect()
}
