#![cfg(test)]

use crate::computer_with_keys::{
    presence_of_the_tests, ComputerWithKeys, NAME_OF_THE_HELPER, RUN_OF_PRODUCTION,
};
use crate::installation::Bundle;
use crate::installing_updates::{installation_that_finds, INSTALL};
use crate::support::{said_by, Said, PROGRAM};
use crate::written_program::write_a_program;
use std::fs;
use std::path::{Path, PathBuf};

const NOTES_ITS_START: &str = r#"echo "$1" >> "$0-started""#;

fn starts_of(program: &Path) -> String {
    let notes = format!("{}-started", program.display());
    fs::read_to_string(notes).unwrap_or_default()
}

fn files_of_an_earlier_install_in(installed: &Path) -> [PathBuf; 4] {
    let code = installed.join("vault/code");
    fs::create_dir_all(&code).unwrap();
    let programs = installed.join("bin");
    let files = [
        programs.join(NAME_OF_THE_HELPER),
        programs.join("vault-key"),
        code.join("vault-key"),
        code.join("vault-key-code"),
    ];
    let [helper, others @ ..] = &files;
    write_a_program(
        helper,
        &format!(
            "{NOTES_ITS_START}\nexec '{}' \"$@\"",
            presence_of_the_tests().display()
        ),
    );
    for other in others {
        write_a_program(other, NOTES_ITS_START);
    }
    files
}

#[test]
fn an_update_leaves_the_programs_of_an_earlier_install_and_the_new_vault_starts_no_vault_key() {
    let bundle = Bundle::new()
        .and("vault", fs::read(PROGRAM).unwrap())
        .and("extension/manifest.json", "{\"version\":\"1.1.9\"}")
        .bytes();
    let (_server, installation, _release) = installation_that_finds(&bundle);
    let vault = installation.computer.program.clone();
    let files = files_of_an_earlier_install_in(&installation.world().folder.join("installed"));
    let contents = || files.each_ref().map(|file| fs::read(file).unwrap());
    let before = contents();
    let computer = ComputerWithKeys::with_a_key_of_the_vault();
    let said =
        |words: &[&str]| -> Said { said_by(computer.started(&vault).arg("key").args(words)) };

    let updated = installation.computer.said(INSTALL);
    let listed = said(&["list"]);
    let starts_before_the_run = files.each_ref().map(|file| starts_of(file));
    let run = said(&[&RUN_OF_PRODUCTION[..], &["--", "echo", "started"]].concat());

    assert_eq!(updated.status, 0, "{}", updated.error);
    assert!(fs::read(&vault).unwrap() == fs::read(PROGRAM).unwrap());
    assert_eq!(listed.status, 0, "{}", listed.error);
    assert_eq!(starts_before_the_run, [""; 4]);
    assert_eq!((run.status, run.output.as_str()), (0, "started\n"));
    assert_eq!(contents(), before);
    assert_eq!(
        files.each_ref().map(|file| starts_of(file)),
        ["agree\n", "", "", ""]
    );
}
