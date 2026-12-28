#![cfg(test)]

use crate::support::World;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::sync::mpsc;
use std::thread;

fn lock_a_file_and_a_folder_in(folder: &Path) {
    let folder_that_keeps_its_file = folder.join("keeps-its-file");
    fs::create_dir(&folder_that_keeps_its_file).unwrap();
    fs::write(folder_that_keeps_its_file.join("file"), "").unwrap();
    fs::set_permissions(folder_that_keeps_its_file, Permissions::from_mode(0o500)).unwrap();
    let closed = folder.join("closed");
    fs::create_dir(&closed).unwrap();
    fs::set_permissions(closed, Permissions::from_mode(0o000)).unwrap();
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

    assert_eq!(
        failed.unwrap_err().downcast_ref::<&str>(),
        Some(&"a failure that this test makes")
    );
    assert!(!folder.recv().unwrap().exists());
}
