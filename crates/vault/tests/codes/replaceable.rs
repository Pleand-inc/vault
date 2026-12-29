#![cfg(test)]

use crate::mac::{owned_by, Enrollment, Mac, DANA, USER_WHO_RUNS_NO_TEST};
use crate::rules::rules_that_name;
use crate::support::{
    assert_ended_with, assert_refused_with, code_of, mode_of, set_mode, text_of,
    SECONDS_IN_THE_STEP_100, SECRET, STEP_100,
};
use crate::written_program::write_a_program;
use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

const SCRIPT_OF_THE_INSTALL: &str = "scripts/install.sh";
const INSTALLER_AND_SCRIPT: &str =
    "vault 를 다시 설치한 뒤 다시 실행하세요. 설치 파일과 scripts/install.sh";
const FOR_ROOT_ALONE: &str = "이 폴더는 root 만 쓸 수 있어야 합니다";
const NUMBER_OF_THE_ACCOUNT_OF_THE_CODES: u32 = 499;

fn above(path: &Path, folders: usize) -> PathBuf {
    path.ancestors().nth(folders).unwrap().to_owned()
}

fn places_that_an_install_gives_to_root(mac: &Mac) -> [PathBuf; 3] {
    [0, 1, 2].map(|folders| above(&mac.vault, folders))
}

fn folders_that_no_install_changes(mac: &Mac) -> [PathBuf; 3] {
    [
        mac.code_folder.clone(),
        above(&mac.vault, 3),
        above(&mac.vault, 4),
    ]
}

fn while_others_can_write<Outcome>(
    path: &Path,
    mode: u32,
    act: impl FnOnce() -> Outcome,
) -> Outcome {
    let mode_before = mode_of(path);
    set_mode(path, mode);
    let outcome = act();
    set_mode(path, mode_before);
    outcome
}

#[derive(Clone, Copy)]
enum LetsAnotherReplace {
    ByItsOwner(u32),
    ByItsMode(u32),
}

const EACH_WAY: [LetsAnotherReplace; 4] = [
    LetsAnotherReplace::ByItsOwner(USER_WHO_RUNS_NO_TEST.id),
    LetsAnotherReplace::ByItsOwner(NUMBER_OF_THE_ACCOUNT_OF_THE_CODES),
    LetsAnotherReplace::ByItsMode(0o775),
    LetsAnotherReplace::ByItsMode(0o757),
];

impl LetsAnotherReplace {
    fn output_of(self, command: &mut Command, place: &Path) -> Output {
        match self {
            Self::ByItsOwner(owner) => command.envs([owned_by(owner, &[place])]).output().unwrap(),
            Self::ByItsMode(mode) => {
                while_others_can_write(place, mode, || command.output().unwrap())
            }
        }
    }

    fn message_on(self, place: &Path) -> String {
        match self {
            Self::ByItsOwner(owner) => format!(
                "{} 가 root 가 아닌 사용자(id {owner})의 것이어서",
                place.display()
            ),
            Self::ByItsMode(_) => {
                format!("{} 를 그룹이나 다른 사용자가 쓸 수 있어", place.display())
            }
        }
    }
}

fn assert_is_refused_wherever_another_can_replace(mac: &Mac, command: impl Fn() -> Command) {
    let of_an_install = places_that_an_install_gives_to_root(mac)
        .map(|place| (place, INSTALLER_AND_SCRIPT, FOR_ROOT_ALONE));
    let of_the_mac = folders_that_no_install_changes(mac)
        .map(|folder| (folder, FOR_ROOT_ALONE, SCRIPT_OF_THE_INSTALL));

    for (place, what_to_do, not_said) in of_an_install.into_iter().chain(of_the_mac) {
        for way in EACH_WAY {
            let output = way.output_of(&mut command(), &place);

            assert_refused_with(&way.message_on(&place), &output);
            assert_refused_with(what_to_do, &output);
            assert!(!text_of(&output.stderr).contains(not_said));
        }
    }
}

fn assert_nothing_was_made(mac: &Mac) {
    assert!(!mac.terminal_was_opened());
    assert_eq!(mac.account(), None);
    assert!(mac.has_neither_an_enrollment_nor_a_rule());
}

fn output_of_an_enroll_where_the_user_owns(places: &[&Path], mac: &Mac) -> Output {
    mac.enroll_command(SECONDS_IN_THE_STEP_100)
        .envs([owned_by(USER_WHO_RUNS_NO_TEST.id, places)])
        .output()
        .unwrap()
}

fn message_on_a_place_of_the_user(place: &Path) -> String {
    LetsAnotherReplace::ByItsOwner(USER_WHO_RUNS_NO_TEST.id).message_on(place)
}

#[test]
fn enroll_ends_with_1_and_names_what_can_be_replaced_and_what_to_do() {
    let mac = Mac::with_a_vault_of_its_own();

    assert_is_refused_wherever_another_can_replace(&mac, || {
        mac.enroll_command(SECONDS_IN_THE_STEP_100)
    });

    assert_nothing_was_made(&mac);
}

#[test]
fn enroll_by_a_vault_of_another_folder_says_to_install_again_for_the_file_and_each_folder_above() {
    let mac = Mac::with_the_paths("usr/local/bin/vault", "vault.json");

    for folders in 0..=3 {
        let place = above(&mac.vault, folders);

        let output = output_of_an_enroll_where_the_user_owns(&[&place], &mac);

        assert_refused_with(&message_on_a_place_of_the_user(&place), &output);
        assert_refused_with(INSTALLER_AND_SCRIPT, &output);
    }
    assert_nothing_was_made(&mac);
}

#[test]
fn enroll_names_a_folder_above_vault_and_not_the_code_folder_when_a_user_owns_both() {
    let mac = Mac::new();
    let above_both = above(&mac.vault, 3);

    let output = output_of_an_enroll_where_the_user_owns(&[&mac.code_folder, &above_both], &mac);

    assert_refused_with(&message_on_a_place_of_the_user(&above_both), &output);
    let of_the_code_folder = format!("{} 가", mac.code_folder.display());
    assert!(!text_of(&output.stderr).contains(&of_the_code_folder));
}

#[test]
fn enroll_ends_with_1_and_names_the_file_of_a_user_who_is_not_trusted() {
    let mac = Mac::new();

    let output = mac
        .enroll_command(SECONDS_IN_THE_STEP_100)
        .env("VAULT_OTP_TRUSTED_OWNER", "0")
        .output()
        .unwrap();

    assert_refused_with(
        &format!(
            "{} 가 root 가 아닌 사용자(id {})의 것이어서",
            mac.vault.display(),
            mac.me
        ),
        &output,
    );
    assert_nothing_was_made(&mac);
}

#[test]
fn enroll_without_a_code_folder_names_the_folder_of_a_user_in_which_it_would_make_it() {
    let mac = Mac::new();
    fs::remove_dir(&mac.code_folder).unwrap();
    let nearest = above(&mac.code_folder, 1);

    let output = output_of_an_enroll_where_the_user_owns(&[&nearest], &mac);

    assert_refused_with(&message_on_a_place_of_the_user(&nearest), &output);
    assert_refused_with(SCRIPT_OF_THE_INSTALL, &output);
    assert!(!mac.code_folder.exists());
    assert_nothing_was_made(&mac);
}

#[test]
fn enroll_names_the_file_or_its_folder_and_nothing_above_when_a_user_owns_more_than_one() {
    let mac = Mac::new();
    let [folder, one_above] = [1, 2].map(|folders| above(&mac.vault, folders));

    for [named, not_named] in [
        [&folder, &one_above],
        [&mac.vault, &one_above],
        [&mac.vault, &mac.code_folder],
    ] {
        let output = output_of_an_enroll_where_the_user_owns(&[not_named, named], &mac);

        assert_refused_with(&message_on_a_place_of_the_user(named), &output);
        assert_refused_with(SCRIPT_OF_THE_INSTALL, &output);
        let message = text_of(&output.stderr);
        assert!(
            !message.contains(&format!("{} 가", not_named.display())),
            "{message}"
        );
    }
}

#[test]
fn enroll_names_the_folder_of_a_user_that_the_link_by_which_vault_was_started_leads_into() {
    let mut mac = Mac::with_the_paths("a folder of a user/vault", "vault.json");
    let folder_of_a_user = above(&mac.vault, 1);
    let folder_of_root = mac.path_of("a folder of root");
    fs::create_dir(&folder_of_root).unwrap();
    set_mode(&folder_of_root, 0o755);
    let link = folder_of_root.join("vault");
    symlink(&mac.vault, &link).unwrap();
    mac.vault = link;

    let output = output_of_an_enroll_where_the_user_owns(&[&folder_of_a_user], &mac);

    assert_refused_with(&message_on_a_place_of_the_user(&folder_of_a_user), &output);
    assert_nothing_was_made(&mac);
}

#[test]
fn enroll_names_the_folder_of_a_user_that_a_link_above_the_code_folder_leads_into() {
    let mac = Mac::new();
    let folder_of_a_user = mac.path_of("a folder of a user");
    let folder_of_root = folder_of_a_user.join("vault");
    let link = above(&mac.code_folder, 1);
    fs::create_dir(&folder_of_a_user).unwrap();
    set_mode(&folder_of_a_user, 0o755);
    fs::rename(&link, &folder_of_root).unwrap();
    symlink(&folder_of_root, &link).unwrap();

    let output = output_of_an_enroll_where_the_user_owns(&[&folder_of_a_user], &mac);

    assert_refused_with(&message_on_a_place_of_the_user(&folder_of_a_user), &output);
    assert_nothing_was_made(&mac);
}

#[test]
fn open_after_a_file_or_a_folder_can_be_replaced_starts_nothing_and_counts_nothing() {
    let mac = Mac::with_a_vault_of_its_own();
    mac.write_an_enrollment(0, 0);
    mac.write_the_enrollment(&Enrollment {
        user: USER_WHO_RUNS_NO_TEST.id,
        ..mac.enrollment()
    });
    let before = mac.enrollment();
    let code = code_of(SECRET, STEP_100);
    let open = || {
        let mut open = mac.command(SECONDS_IN_THE_STEP_100, &["open", &code]);
        open.envs(USER_WHO_RUNS_NO_TEST.variables());
        open
    };

    assert_is_refused_wherever_another_can_replace(&mac, open);
    let of_another_owner = open().env("VAULT_OTP_TRUSTED_OWNER", "0").output().unwrap();

    assert_refused_with(
        &format!("{} 가 root 가 아닌", mac.vault.display()),
        &of_another_owner,
    );
    assert!(mac.has_started_no_part());
    assert_eq!(mac.enrollment(), before);
}

#[test]
fn a_wrong_code_is_not_counted_where_the_code_folder_can_be_replaced() {
    let mac = Mac::new();
    mac.write_an_enrollment(0, 7);
    let wrong = code_of(SECRET, STEP_100 + 5);

    let output = while_others_can_write(&mac.code_folder, 0o775, || {
        mac.open_at(SECONDS_IN_THE_STEP_100, &wrong)
    });

    assert_refused_with(
        &LetsAnotherReplace::ByItsMode(0o775).message_on(&mac.code_folder),
        &output,
    );
    assert_eq!(mac.enrollment().wrong_codes, 7);
}

#[test]
fn adopt_after_a_file_or_a_folder_can_be_replaced_gives_nothing_away() {
    let mac = Mac::with_a_vault_of_its_own();
    mac.write_an_enrollment(0, 0);
    let before = mac.enrollment();

    assert_is_refused_wherever_another_can_replace(&mac, || {
        mac.command(SECONDS_IN_THE_STEP_100, &["adopt"])
    });

    assert!(!mac.terminal_was_opened());
    assert_eq!(mac.enrollment(), before);
    assert_eq!(mac.account(), None);
    assert_eq!(mac.number_that_was_given(&mac.enrollment_file()), None);
    assert!(!mac.rule_file().exists());
}

#[test]
fn adopt_without_an_enrollment_ends_with_0_and_writes_nothing_whoever_can_replace_the_files() {
    let mac = Mac::new();
    let state_of_the_code_folder = || {
        let changed_at = fs::metadata(&mac.code_folder).unwrap().modified().unwrap();
        let names = fs::read_dir(&mac.code_folder).unwrap().count();
        (mode_of(&mac.code_folder), changed_at, names)
    };
    let before = state_of_the_code_folder();

    for place in [&mac.vault, &mac.code_folder] {
        let output = mac
            .command(SECONDS_IN_THE_STEP_100, &["adopt"])
            .envs([owned_by(USER_WHO_RUNS_NO_TEST.id, &[place])])
            .output()
            .unwrap();

        assert_ended_with(0, &output);
        assert_eq!(text_of(&output.stdout), "");
        assert_eq!(text_of(&output.stderr), "");
        assert_eq!(state_of_the_code_folder(), before);
        assert_eq!(mac.number_that_was_given(&mac.code_folder), None);
        assert_nothing_was_made(&mac);
    }
}

#[test]
fn an_access_control_list_that_lets_others_write_a_folder_does_not_end_an_enrollment() {
    let mac = Mac::new();
    let listed = Command::new("/bin/chmod")
        .args(["+a", "everyone allow add_file,delete_child"])
        .arg(above(&mac.vault, 1))
        .status()
        .unwrap();
    assert!(listed.success());

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
}

#[test]
fn a_vault_key_of_an_earlier_install_that_each_user_can_write_stops_no_enroll_no_adopt_and_no_open()
{
    let enroll = |mac: &Mac| mac.enroll_at(SECONDS_IN_THE_STEP_100);
    let adopt = |mac: &Mac| {
        mac.write_an_enrollment(0, 0);
        mac.run(SECONDS_IN_THE_STEP_100, &["adopt"])
    };

    for enroll_or_adopt in [enroll, adopt] {
        let mac = Mac::new();
        let of_an_earlier_install = mac.code_folder.join("vault-key");
        let started = mac.path_of("vault-key-started");
        write_a_program(
            &of_an_earlier_install,
            &format!("touch '{}'", started.display()),
        );
        set_mode(&of_an_earlier_install, 0o777);

        let enrolled = enroll_or_adopt(&mac);
        let opened = mac.open_at(SECONDS_IN_THE_STEP_100 + 30, &code_of(SECRET, STEP_100 + 1));

        assert_ended_with(0, &enrolled);
        assert_ended_with(0, &opened);
        assert_eq!(mac.started(), mac.lock_and_hold());
        assert!(!started.exists());
    }
}

#[test]
fn enroll_started_by_a_link_names_the_file_of_vault_in_the_rules() {
    let mut mac = Mac::new();
    let link = mac.path_of("a link to vault");
    symlink(&mac.vault, &link).unwrap();
    let file = std::mem::replace(&mut mac.vault, link);

    let output = mac.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_ended_with(0, &output);
    let rules = fs::read_to_string(mac.rule_file()).unwrap();
    assert_eq!(rules, rules_that_name(&file, DANA.id, &mac));
}

#[test]
fn vault_otp_forget_takes_an_enrollment_and_its_account_away_whoever_can_replace_the_files() {
    let mac = Mac::with_a_vault_of_its_own();
    mac.type_at_the_terminal(&[]);
    let places = places_that_an_install_gives_to_root(&mac)
        .into_iter()
        .chain(folders_that_no_install_changes(&mac));

    for place in places {
        for way in [
            LetsAnotherReplace::ByItsOwner(USER_WHO_RUNS_NO_TEST.id),
            LetsAnotherReplace::ByItsMode(0o777),
        ] {
            mac.write_an_enrollment(0, 0);
            fs::write(mac.rule_file(), "the rules of the codes").unwrap();
            mac.add_a_user("_vaultotp", &[("UniqueID", "499")]);

            let output = way.output_of(
                mac.vault_otp_command(SECONDS_IN_THE_STEP_100, &["forget"])
                    .envs(USER_WHO_RUNS_NO_TEST.variables()),
                &place,
            );

            assert_ended_with(0, &output);
            assert!(mac.has_neither_an_enrollment_nor_a_rule());
            assert_eq!(mac.account(), None);
        }
    }
}
