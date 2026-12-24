#![cfg(test)]

use crate::support::World;
use std::fs::{self, Permissions};
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::mpsc;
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
    for (program, change) in [("/bin/chmod", "u+rwX"), ("/usr/bin/chflags", "nouchg")] {
        Command::new(program)
            .args(["-R", change])
            .arg(folder)
            .status()?;
    }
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

fn lock_a_file_and_a_folder_in(folder: &Path) {
    let locked = folder.join("locked");
    fs::create_dir(&locked).unwrap();
    fs::write(locked.join("file"), "").unwrap();
    let chflags = Command::new("/usr/bin/chflags")
        .arg("uchg")
        .arg(locked.join("file"))
        .status()
        .unwrap();
    assert!(chflags.success());
    fs::set_permissions(locked, Permissions::from_mode(0o000)).unwrap();
}

#[test]
fn a_test_that_fails_leaves_no_folder_also_with_a_file_and_a_folder_that_it_locked() {
    let (made, folder) = mpsc::channel();

    let failed = thread::spawn(move || {
        let world = World::new();
        made.send(world.folder.clone()).unwrap();
        lock_a_file_and_a_folder_in(&world.folder);
        panic!("a failure that this test makes");
    })
    .join();

    assert!(failed.is_err());
    assert!(!folder.recv().unwrap().exists());
}
