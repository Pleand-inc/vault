#![cfg(test)]

use crate::mac::Mac;
use crate::support::{
    assert_ended_with, assert_refused_with, mode_of, set_mode, started_by_a_shell_after, text_of,
};
use std::fs;
use std::io::Read;
use std::os::unix::fs::{symlink, MetadataExt};
use std::path::{Path, PathBuf};
use std::process::Output;
use std::sync::mpsc::{self, TryRecvError};
use std::thread;

const AN_INSTALL_STARTS_IT: &str = "이 명령은 직접 실행하지 않습니다. 설치 파일과";
const EARLIER_PROGRAM: &str = "the program of an earlier install";
const PROGRAMS_OF_AN_EARLIER_INSTALL: [&str; 2] = ["vault-key", "vault-key-presence"];

fn names_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

fn assert_is_the_link_alone(mac: &Mac) {
    assert_eq!(fs::read_link(mac.link()).unwrap(), mac.vault);
    assert_eq!(names_in(&mac.folder_of_the_link()), ["vault"]);
}

fn mac_with_an_earlier_install() -> Mac {
    let mac = Mac::new();
    fs::write(mac.link(), EARLIER_PROGRAM).unwrap();
    for name in PROGRAMS_OF_AN_EARLIER_INSTALL {
        fs::write(mac.folder_of_the_link().join(name), EARLIER_PROGRAM).unwrap();
    }
    fs::write(mac.code_folder.join("vault-key-code"), EARLIER_PROGRAM).unwrap();
    fs::write(mac.rule_file(), "the rule of an earlier install").unwrap();
    mac.write_an_enrollment(0, 0);
    mac
}

fn assert_nothing_but_the_link_changed(mac: &Mac) {
    for name in PROGRAMS_OF_AN_EARLIER_INSTALL {
        let file = mac.folder_of_the_link().join(name);
        assert_eq!(fs::read_to_string(file).unwrap(), EARLIER_PROGRAM);
    }
    assert!(mac.code_folder.join("vault-key-code").exists());
    assert_eq!(
        fs::read_to_string(mac.rule_file()).unwrap(),
        "the rule of an earlier install"
    );
    assert_eq!(mac.enrollment().wrong_codes, 0);
    assert_eq!(mac.account(), None);
}

fn assert_nothing_changed(mac: &Mac) {
    assert_eq!(fs::read_to_string(mac.link()).unwrap(), EARLIER_PROGRAM);
    assert_nothing_but_the_link_changed(mac);
}

#[test]
fn a_program_and_a_link_to_another_file_become_the_link() {
    let mac = Mac::new();
    let of_somebody_else = mac.path_of("of somebody else");
    fs::write(&of_somebody_else, "of somebody else").unwrap();

    fs::write(mac.link(), EARLIER_PROGRAM).unwrap();
    assert_ended_with(0, &mac.install());
    assert_is_the_link_alone(&mac);

    fs::remove_file(mac.link()).unwrap();
    symlink(&of_somebody_else, mac.link()).unwrap();
    assert_ended_with(0, &mac.install());
    assert_is_the_link_alone(&mac);
    assert_eq!(
        fs::read_to_string(of_somebody_else).unwrap(),
        "of somebody else"
    );
}

#[test]
fn the_link_of_an_earlier_step_stays_the_same_link() {
    let mac = Mac::new();
    assert_ended_with(0, &mac.install());
    let number_of_the_link = || fs::symlink_metadata(mac.link()).unwrap().ino();
    let number_before = number_of_the_link();

    assert_ended_with(0, &mac.install());

    assert_is_the_link_alone(&mac);
    assert_eq!(number_of_the_link(), number_before);
}

#[test]
fn a_file_that_a_step_left_when_it_was_ended_does_not_stop_the_next_one() {
    let mac = Mac::new();
    symlink("nowhere", mac.folder_of_the_link().join(".vault.new")).unwrap();

    assert_ended_with(0, &mac.install());

    assert_is_the_link_alone(&mac);
}

fn start_of(program: &Path) -> Vec<u8> {
    let mut start = vec![0; EARLIER_PROGRAM.len()];
    fs::File::open(program)
        .unwrap()
        .read_exact(&mut start)
        .unwrap();
    start
}

#[test]
fn a_reader_of_the_command_meets_the_earlier_program_or_the_installed_one_each_time() {
    let mac = Mac::new();
    fs::write(mac.link(), EARLIER_PROGRAM).unwrap();
    let (link, whole) = (
        mac.link(),
        [EARLIER_PROGRAM.as_bytes().to_vec(), start_of(&mac.vault)],
    );
    let (stop, stopped) = mpsc::channel::<()>();
    let reader = thread::spawn(move || {
        let mut read = Vec::new();
        while stopped.try_recv() == Err(TryRecvError::Empty) {
            read.push(start_of(&link));
        }
        read
    });

    for _again in 0..20 {
        assert_ended_with(0, &mac.install());
    }
    drop(stop);

    let read = reader.join().unwrap();
    assert_eq!(read.first(), Some(&whole[0]));
    assert_eq!(read.last(), Some(&whole[1]));
    assert!(read.iter().all(|start| whole.contains(start)));
}

#[test]
fn a_folder_that_others_can_write_keeps_its_mode() {
    let mac = Mac::new();
    set_mode(&mac.folder_of_the_link(), 0o775);

    assert_ended_with(0, &mac.install());

    assert_eq!(mode_of(&mac.folder_of_the_link()), 0o775);
    assert_is_the_link_alone(&mac);
}

#[test]
fn a_mac_without_the_folder_of_the_link_gets_one_that_each_user_can_read() {
    let mac = Mac::new();
    let local = mac.folder_of_the_link().parent().unwrap().to_owned();
    fs::remove_dir_all(&local).unwrap();

    let output = started_by_a_shell_after("umask 077", &mac.install_command(&[]))
        .output()
        .unwrap();

    assert_ended_with(0, &output);
    for folder in [&local, &mac.folder_of_the_link()] {
        assert_eq!(mode_of(folder), 0o755);
    }
    assert_is_the_link_alone(&mac);
}

#[test]
fn a_link_that_cannot_be_written_ends_with_1_names_its_place_and_leaves_the_rest() {
    let mac = mac_with_an_earlier_install();
    fs::remove_file(mac.link()).unwrap();
    fs::create_dir(mac.link()).unwrap();
    fs::write(mac.link().join("a file"), "").unwrap();
    let before = names_in(&mac.folder_of_the_link());

    let output = mac.install();

    assert_refused_with(
        &format!("{} 링크를 만들지 못해", mac.link().display()),
        &output,
    );
    assert_refused_with("(os error ", &output);
    assert_eq!(names_in(&mac.link()), ["a file"]);
    assert_eq!(names_in(&mac.folder_of_the_link()), before);
    assert_nothing_but_the_link_changed(&mac);
}

fn assert_says_that_an_install_starts_it(output: &Output) {
    assert_refused_with(AN_INSTALL_STARTS_IT, output);
    assert_eq!(text_of(&output.stdout), "");
}

#[test]
fn an_ordinary_user_changes_nothing() {
    let mac = mac_with_an_earlier_install();

    let output = mac
        .install_command(&[])
        .env_remove("VAULT_OTP_USER")
        .output()
        .unwrap();

    assert_says_that_an_install_starts_it(&output);
    assert_nothing_changed(&mac);
}

fn copy_of_the_build_in(mac: &Mac) -> PathBuf {
    let build = mac.path_of("a clone/target/vault");
    fs::create_dir_all(build.parent().unwrap()).unwrap();
    fs::hard_link(&mac.vault, &build).unwrap();
    build
}

#[test]
fn a_vault_of_another_place_changes_nothing_also_by_a_link_at_the_installed_place() {
    let mut mac = mac_with_an_earlier_install();
    let build = copy_of_the_build_in(&mac);
    let installed_vault = mac.vault.clone();
    mac.vault.clone_from(&build);
    let from_the_clone = mac.install();
    fs::remove_file(&installed_vault).unwrap();
    symlink(&build, &installed_vault).unwrap();
    mac.vault = installed_vault;
    let by_a_link = mac.install();

    for output in [from_the_clone, by_a_link] {
        assert_says_that_an_install_starts_it(&output);
    }
    assert_nothing_changed(&mac);
}

#[test]
fn a_link_to_the_installed_vault_does_the_step() {
    let mut mac = Mac::new();
    assert_ended_with(0, &mac.install());
    let link = mac.link();
    let installed_vault = std::mem::replace(&mut mac.vault, link);

    let output = mac.install();

    assert_ended_with(0, &output);
    assert_eq!(fs::read_link(mac.link()).unwrap(), installed_vault);
}

#[test]
fn a_word_after_install_ends_with_2_and_one_line_that_names_no_part() {
    let mac = mac_with_an_earlier_install();

    let output = mac.install_command(&["now"]).output().unwrap();

    assert_ended_with(2, &output);
    let line = text_of(&output.stderr);
    assert_eq!(line.lines().count(), 1, "{line}");
    assert!(!line.contains("part"), "{line}");
    assert_eq!(text_of(&output.stdout), "");
    assert_nothing_changed(&mac);
}
