#![cfg(test)]

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;
use vault_key::escapes::hex_of;
use vault_key::sealed::random_bytes;

pub fn new_folder_in(parent: &Path, start_of_its_name: &str) -> PathBuf {
    let folder = parent.join(format!(
        "{start_of_its_name}{}",
        hex_of(&random_bytes::<6>().unwrap())
    ));
    fs::create_dir(&folder).unwrap();
    folder
}

fn remove_what_a_test_locked(folder: &Path) -> io::Result<()> {
    Command::new("chmod")
        .args(["-R", "u+rwX"])
        .arg(folder)
        .status()?;
    fs::remove_dir_all(folder)
}

pub fn remove(folder: &Path) {
    let removed = fs::remove_dir_all(folder).or_else(|_locked| remove_what_a_test_locked(folder));
    assert!(
        removed.is_ok() || thread::panicking(),
        "{}: {removed:?}",
        folder.display()
    );
}
