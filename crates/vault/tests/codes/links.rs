#![cfg(test)]

use crate::mac::Mac;
use crate::support::{assert_ended_with, mode_of, set_mode, SECONDS_IN_THE_STEP_100, STEP_100};
use std::fs;
use std::io;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

pub fn file_of_root(mac: &Mac) -> PathBuf {
    let file = mac.path_of("a-file-of-root");
    fs::write(&file, "the text of root").unwrap();
    set_mode(&file, 0o644);
    file
}

pub fn assert_is_as_it_was(mac: &Mac, file_of_root: &Path) {
    assert_eq!(
        fs::read_to_string(file_of_root).unwrap(),
        "the text of root"
    );
    assert_eq!(mode_of(file_of_root), 0o644);
    assert_eq!(mac.number_that_was_given(file_of_root), None);
}

#[test]
fn an_enrollment_writes_and_gives_away_no_file_that_a_link_in_its_folder_names() {
    let places: [fn(&Mac) -> PathBuf; 4] = [
        Mac::enrollment_file,
        Mac::lock,
        |mac| mac.enrollment_folder().join("enrollment.json.new"),
        |mac| mac.enrollment_folder().join("another"),
    ];
    let links: [fn(&Path, &Path) -> io::Result<()>; 2] = [
        |file, link| symlink(file, link),
        |file, link| fs::hard_link(file, link),
    ];

    for place in places {
        for link in links {
            let mac = Mac::new();
            let file_of_root = file_of_root(&mac);
            fs::create_dir(mac.enrollment_folder()).unwrap();
            link(&file_of_root, &place(&mac)).unwrap();

            let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

            assert_ended_with(0, &output);
            assert_is_as_it_was(&mac, &file_of_root);
            assert_eq!(mac.enrollment().last_step, STEP_100);
        }
    }
}

#[test]
fn forget_deletes_the_links_in_the_folder_and_nothing_that_they_name() {
    let mac = Mac::new();
    let file_of_root = file_of_root(&mac);
    let folder_of_root = mac.path_of("a-folder-of-root");
    let file_in_it = folder_of_root.join("a-file");
    fs::create_dir(&folder_of_root).unwrap();
    fs::write(&file_in_it, "in the folder of root").unwrap();
    mac.write_an_enrollment(0, 0);
    symlink(&file_of_root, mac.enrollment_folder().join("to-a-file")).unwrap();
    symlink(&folder_of_root, mac.enrollment_folder().join("to-a-folder")).unwrap();

    let output = mac.run(SECONDS_IN_THE_STEP_100, &["forget"]);

    assert_ended_with(0, &output);
    assert!(!mac.enrollment_folder().exists());
    assert_is_as_it_was(&mac, &file_of_root);
    assert_eq!(
        fs::read_to_string(file_in_it).unwrap(),
        "in the folder of root"
    );
}
