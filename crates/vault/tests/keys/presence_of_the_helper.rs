#![cfg(test)]

use crate::commands::{
    command_of_a_run_that_touches, command_of_the_program_at, error_of, vault_key,
};
use crate::home::Home;
use crate::process_of_the_keys::when;
use crate::world::{asked, entries_of, key_entry};
use crate::written_program::write_a_program;
use serde_json::value::RawValue;
use std::collections::BTreeMap;
use std::env;
use std::fs::{self, Permissions};
use std::os::unix::fs::{symlink, PermissionsExt};
use std::path::PathBuf;
use std::process::{Command, Output};

const AN_ADDRESS: &str = "https://localhost:1/";
const NOT_ASKED: &str = "measuring-1";
const APPROVED: &str = "first";
const HELPER_NOT_STARTED: &str = "인증 도우미를 시작하지 못했습니다";
const FIELDS_OF_AN_EARLIER_INSTALL: [&str; 4] =
    ["enclaveKey", "publicKeyOfTheWrapping", "vaultId", "wrapped"];

struct FolderOfAnotherHelper {
    folder: PathBuf,
}

impl FolderOfAnotherHelper {
    fn in_the_home_of(home: &Home) -> Self {
        let another = Self {
            folder: home.folder.join("another-folder"),
        };
        fs::create_dir(&another.folder).unwrap();
        write_a_program(
            &another.folder.join("vault-key-presence"),
            &format!("touch '{}'", another.mark().display()),
        );
        another
    }

    fn mark(&self) -> PathBuf {
        self.folder.join("started")
    }

    fn was_started(&self) -> bool {
        self.mark().exists()
    }
}

fn run_with_the_folder_first_in_the_path(home: &Home, another: &FolderOfAnotherHelper) -> Command {
    let path = env::var("PATH").unwrap();
    let mut run = command_of_a_run_that_touches(&home.folder.join("started"), home);
    run.env("PATH", format!("{}:{path}", another.folder.display()));
    run
}

fn run_through_a_link_in_the_folder(home: &Home, another: &FolderOfAnotherHelper) -> Command {
    let link = another.folder.join("vault");
    symlink(home.vault(), &link).unwrap();
    let run = ["key", "run", NOT_ASKED, "ADDRESS", "TOKEN", "--", "touch"];
    let mut run = command_of_the_program_at(&link, home, &run);
    run.arg(home.folder.join("started"));
    run
}

fn assert_only_the_helper_beside_vault_is_started(
    run_beside: fn(&Home, &FolderOfAnotherHelper) -> Command,
) {
    for (has_its_helper, status) in [(true, 0), (false, 1)] {
        let home = Home::with_a_vault();
        home.is_given_each_presence();
        if !has_its_helper {
            fs::remove_file(home.helper()).unwrap();
        }
        let another = FolderOfAnotherHelper::in_the_home_of(&home);

        let output = run_beside(&home, &another).output().unwrap();

        assert_eq!(output.status.code(), Some(status), "{}", error_of(&output));
        assert_eq!(home.folder.join("started").exists(), has_its_helper);
        assert!(!another.was_started());
    }
}

#[test]
fn a_program_named_as_the_helper_earlier_in_the_path_is_not_started() {
    assert_only_the_helper_beside_vault_is_started(run_with_the_folder_first_in_the_path);
}

#[test]
fn a_program_named_as_the_helper_beside_a_link_to_vault_is_not_started() {
    assert_only_the_helper_beside_vault_is_started(run_through_a_link_in_the_folder);
}

#[test]
fn a_helper_that_ends_with_another_status_than_0_opens_no_keys_and_starts_no_command() {
    for (script, words) in [
        ("cat > /dev/null; exit 3", &["인증이 취소됐습니다"][..]),
        (
            "cat > /dev/null; exit 1",
            &["exit status: 1", "vault 를 다시 설치하세요"],
        ),
        (
            "cat > /dev/null; echo 'what failed in the helper' >&2; exit 1",
            &["what failed in the helper"],
        ),
    ] {
        let home = Home::with_a_vault();
        home.world.enroll();
        home.starts_as_its_helper(script);
        let started = home.folder.join("started");

        let output = command_of_a_run_that_touches(&started, &home)
            .output()
            .unwrap();
        when(|| !home.has_a_process_that_holds_the_keys());
        let state = vault_key(&home, &["state"]);

        let error = error_of(&output);
        assert_eq!(output.status.code(), Some(1), "{error}");
        assert!(error.starts_with("키를 열지 못했습니다. "), "{error}");
        for word in words {
            assert!(error.contains(word), "{word} in {error}");
        }
        assert!(!started.exists());
        assert_eq!(state.status.code(), Some(3), "{}", error_of(&state));
    }
}

#[test]
fn a_presence_file_of_an_earlier_install_opens_the_keys_after_one_presence_and_stays_as_it_is() {
    let home = Home::with_a_vault();
    home.is_given_each_presence();
    let presence_file = home.world.places().presence_file;
    let written: BTreeMap<String, Box<RawValue>> =
        serde_json::from_slice(&fs::read(&presence_file).unwrap()).unwrap();
    let fields: Vec<&String> = written.keys().collect();
    assert_eq!(fields, FIELDS_OF_AN_EARLIER_INSTALL);
    fs::write(&presence_file, serde_json::to_vec(&written).unwrap()).unwrap();
    let before = fs::read(&presence_file).unwrap();
    let started = home.folder.join("started");

    let output = command_of_a_run_that_touches(&started, &home)
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
    assert!(started.exists());
    assert_eq!(home.world.prompts().len(), 1);
    assert_eq!(fs::read(&presence_file).unwrap(), before);
}

fn bearer(name: &str) -> String {
    key_entry(name, AN_ADDRESS, "bearer")
}

fn output_of_a_run(home: &Home, (name, script): (&str, &str)) -> Output {
    let run = ["run", name, "ADDRESS", "TOKEN", "--", "sh", "-c", script];
    vault_key(home, &run)
}

fn vault_of_two_asked_keys_and_one_that_is_not() -> String {
    entries_of(&[
        asked(&bearer(APPROVED)),
        asked(&bearer("records")),
        bearer(NOT_ASKED),
    ])
}

fn home_whose_keys_are_open_and_one_asked_key_is_approved() -> Home {
    let home = Home::with_a_vault();
    home.world
        .write_vault(&vault_of_two_asked_keys_and_one_that_is_not());
    home.is_given_each_presence();
    for name in [NOT_ASKED, APPROVED] {
        let opened = output_of_a_run(&home, (name, "exit 0"));
        assert_eq!(opened.status.code(), Some(0), "{}", error_of(&opened));
    }
    assert_eq!(home.world.prompts().len(), 2);
    home
}

fn error_of_a_run_of_the_asked_key(home: &Home) -> String {
    let started = home.folder.join("started-for-the-asked-key");
    let script = format!("touch '{}'", started.display());
    let output = output_of_a_run(home, ("records", &script));
    assert_eq!(output.status.code(), Some(1), "{}", error_of(&output));
    assert!(!started.exists());
    error_of(&output)
}

fn assert_the_other_keys_are_open_without_a_presence(home: &Home) {
    let prompts = home.world.prompts().len();
    for name in [NOT_ASKED, APPROVED] {
        let started = home.folder.join(format!("started-for-{name}"));
        let script = format!("touch '{}'", started.display());
        let output = output_of_a_run(home, (name, &script));
        assert_eq!(
            output.status.code(),
            Some(0),
            "{name}: {}",
            error_of(&output)
        );
        assert!(started.exists(), "{name}");
    }
    assert_eq!(home.world.prompts().len(), prompts);
}

#[test]
fn an_asked_key_on_a_mac_without_a_presence_file_is_refused_with_enroll_and_the_path_of_vault() {
    let home = home_whose_keys_are_open_and_one_asked_key_is_approved();
    let prompts = home.world.prompts().len();
    fs::remove_file(home.world.places().presence_file).unwrap();

    let error = error_of_a_run_of_the_asked_key(&home);

    let vault = fs::canonicalize(home.vault()).unwrap();
    assert!(error.contains("vault key enroll"), "{error}");
    assert!(
        error.contains(&format!("{} 입니다", vault.display())),
        "{error}"
    );
    assert_eq!(home.world.prompts().len(), prompts);
    assert_the_other_keys_are_open_without_a_presence(&home);
}

#[test]
fn an_asked_key_whose_presence_file_does_not_open_the_vault_is_refused_with_enroll() {
    let home = home_whose_keys_are_open_and_one_asked_key_is_approved();
    home.world
        .write_vault_with(&[7; 32], &vault_of_two_asked_keys_and_one_that_is_not());

    let error = error_of_a_run_of_the_asked_key(&home);

    assert!(error.contains("vault key enroll"), "{error}");
    assert_the_other_keys_are_open_without_a_presence(&home);
}

#[test]
fn a_helper_that_fails_for_an_asked_key_ends_the_run_with_what_failed_and_leaves_the_keys_open() {
    let home = home_whose_keys_are_open_and_one_asked_key_is_approved();
    home.starts_as_its_helper("cat > /dev/null; echo 'what failed in the helper' >&2; exit 4");

    let error = error_of_a_run_of_the_asked_key(&home);

    assert!(error.contains("what failed in the helper"), "{error}");
    assert_the_other_keys_are_open_without_a_presence(&home);
}

#[test]
fn a_helper_that_may_not_be_started_for_an_asked_key_ends_the_run_and_leaves_the_keys_open() {
    let home = home_whose_keys_are_open_and_one_asked_key_is_approved();
    fs::set_permissions(home.helper(), Permissions::from_mode(0o644)).unwrap();

    let error = error_of_a_run_of_the_asked_key(&home);

    assert!(error.contains(HELPER_NOT_STARTED), "{error}");
    assert_the_other_keys_are_open_without_a_presence(&home);
}

#[test]
fn a_process_of_an_earlier_install_asks_for_no_presence_until_the_keys_are_opened_anew() {
    let home = Home::with_a_vault();
    home.world
        .write_vault(&vault_of_two_asked_keys_and_one_that_is_not());
    home.is_given_each_presence();
    let earlier_install = home.folder.join("earlier-install");
    fs::create_dir(&earlier_install).unwrap();
    for (program, name) in [
        (home.vault(), "vault-key"),
        (home.helper(), "vault-key-presence"),
    ] {
        let copied = Command::new("cp")
            .arg(program)
            .arg(earlier_install.join(name))
            .status()
            .unwrap();
        assert!(copied.success());
    }
    let words = ["key", "run", NOT_ASKED, "ADDRESS", "TOKEN", "--", "true"];
    let opening = command_of_the_program_at(&earlier_install.join("vault-key"), &home, &words)
        .output()
        .unwrap();
    assert_eq!(opening.status.code(), Some(0), "{}", error_of(&opening));
    fs::remove_dir_all(earlier_install).unwrap();

    let refused = error_of_a_run_of_the_asked_key(&home);
    let prompts_of_the_refused_run = home.world.prompts().len() - 1;
    let other_key = output_of_a_run(&home, (NOT_ASKED, "exit 0"));
    let prompts_until_the_lock = home.world.prompts().len();
    let locked = vault_key(&home, &["lock"]);
    let started = home.folder.join("started-after-the-lock");
    let script = format!("touch '{}'", started.display());
    let opened_anew = output_of_a_run(&home, ("records", &script));

    assert!(refused.contains(HELPER_NOT_STARTED), "{refused}");
    assert_eq!(prompts_of_the_refused_run, 0);
    assert_eq!(other_key.status.code(), Some(0), "{}", error_of(&other_key));
    assert_eq!(prompts_until_the_lock, 1);
    assert_eq!(locked.status.code(), Some(0), "{}", error_of(&locked));
    let error = error_of(&opened_anew);
    assert_eq!(opened_anew.status.code(), Some(0), "{error}");
    assert!(started.exists());
    assert_eq!(home.world.prompts().len(), prompts_until_the_lock + 1);
}

#[test]
fn an_asked_key_without_a_helper_beside_vault_is_refused_with_its_name() {
    let home = home_whose_keys_are_open_and_one_asked_key_is_approved();
    fs::remove_file(home.helper()).unwrap();

    let error = error_of_a_run_of_the_asked_key(&home);

    let refused_before_the_run = "vault-key-presence 가 설치되어 있지 않습니다";
    assert!(
        error.contains(if cfg!(target_os = "macos") {
            HELPER_NOT_STARTED
        } else {
            refused_before_the_run
        }),
        "{error}"
    );
}
