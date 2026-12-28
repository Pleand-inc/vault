#![cfg(test)]

use crate::support::{fields_in, names_in, text_in, World};
use std::fs;
use std::path::{Path, PathBuf};
use time::{Date, Month, OffsetDateTime, Time, UtcOffset};
use vault_file::recovery_key_file::{Failure, IssuedKey, Readme, Saved};
use zeroize::Zeroizing;

const KEY: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
const NAME: &str = "vault-recovery-key-20261224-1504";
const TEXT: &str = "vault 복구 키
발급: 2026-12-24 15:04
금고 ID: q83vEjRW

0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ

이 키가 있으면 마스터 비밀번호 없이 금고를 열 수 있습니다.
비밀번호를 잊었을 때: vault master recover --key-file <이 파일>  (또는 확장 설정의 '복구 키로 재설정')
복구 키를 새로 발급하거나 복구에 쓰면 이 파일의 키는 더 이상 통하지 않습니다.
";

fn notice_of_the_extension() -> Vec<u8> {
    fs::read(
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../..")
            .join("extension")
            .join("src")
            .join("recovery-readme.md"),
    )
    .unwrap()
}

fn on_a_clock_9_hours_ahead(hour_in_utc: u8, minute: u8) -> OffsetDateTime {
    Date::from_calendar_date(2026, Month::December, 24)
        .unwrap()
        .with_time(Time::from_hms(hour_in_utc, minute, 0).unwrap())
        .assume_utc()
        .to_offset(UtcOffset::from_hms(9, 0, 0).unwrap())
}

fn issued_key() -> IssuedKey {
    IssuedKey {
        key: Zeroizing::new(KEY.to_owned()),
        id_of_the_vault: "q83vEjRWeJASNFZ4kBI0Vg==".to_owned(),
        moment: on_a_clock_9_hours_ahead(6, 4),
    }
}

fn keys_folder(world: &World) -> PathBuf {
    world.folders().home.join("keys")
}

fn save_into_the_keys_folder(world: &World) -> Result<Saved, Failure> {
    issued_key().save(&world.folders(), "~/keys")
}

fn take_the_names(folder: &Path, last_number: u32) {
    fs::create_dir_all(folder).unwrap();
    fs::write(folder.join(format!("{NAME}.txt")), "taken").unwrap();
    for number in 2..=last_number {
        fs::write(folder.join(format!("{NAME}-{number}.txt")), "taken").unwrap();
    }
}

fn holds_what_was_there(folder: &Path, last_number: u32) -> bool {
    (2..=last_number)
        .map(|number| folder.join(format!("{NAME}-{number}.txt")))
        .chain([folder.join(format!("{NAME}.txt"))])
        .all(|file| fs::read_to_string(file).unwrap() == "taken")
}

#[test]
fn the_file_is_named_after_the_minute_on_the_clock_of_the_computer_and_says_what_the_key_opens() {
    let world = World::new();

    let saved = save_into_the_keys_folder(&world).unwrap();

    assert_eq!(saved.file, keys_folder(&world).join(format!("{NAME}.txt")));
    assert_eq!(fs::read_to_string(saved.file).unwrap(), TEXT);
}

#[test]
fn the_parts_of_a_moment_are_written_with_two_digits() {
    let world = World::new();
    let issued = IssuedKey {
        moment: Date::from_calendar_date(2027, Month::February, 3)
            .unwrap()
            .with_time(Time::from_hms(4, 5, 6).unwrap())
            .assume_utc(),
        ..issued_key()
    };

    let saved = issued.save(&world.folders(), "~/keys").unwrap();

    assert_eq!(
        saved.file.file_name().unwrap(),
        "vault-recovery-key-20270203-0405.txt"
    );
    assert!(issued.text().contains("\n발급: 2027-02-03 04:05\n"));
}

#[test]
fn a_name_that_is_taken_gets_a_number_up_to_99_and_no_file_is_written_over() {
    let world = World::new();
    let folder = keys_folder(&world);
    take_the_names(&folder, 98);

    let saved = save_into_the_keys_folder(&world).unwrap();

    assert_eq!(saved.file, folder.join(format!("{NAME}-99.txt")));
    assert_eq!(fs::read_to_string(&saved.file).unwrap(), TEXT);
    assert!(holds_what_was_there(&folder, 98));
}

#[test]
fn a_folder_in_which_each_name_of_the_minute_is_taken_is_told() {
    let world = World::new();
    let folder = keys_folder(&world);
    take_the_names(&folder, 99);

    let failure = save_into_the_keys_folder(&world).err().unwrap();

    assert!(matches!(failure, Failure::EachNameIsTaken(told) if told == folder));
    assert!(holds_what_was_there(&folder, 99));
    assert!(!world.configuration_file().exists());
}

#[test]
fn a_key_that_is_saved_again_in_the_same_minute_gets_a_file_of_its_own() {
    let world = World::new();

    save_into_the_keys_folder(&world).unwrap();
    save_into_the_keys_folder(&world).unwrap();

    let folder = keys_folder(&world);
    assert_eq!(
        names_in(&folder),
        [
            "README.md".to_owned(),
            format!("{NAME}-2.txt"),
            format!("{NAME}.txt")
        ]
    );
    for name in [format!("{NAME}.txt"), format!("{NAME}-2.txt")] {
        assert_eq!(fs::read_to_string(folder.join(name)).unwrap(), TEXT);
    }
}

#[cfg(unix)]
#[test]
fn the_folder_and_the_file_are_open_to_the_user_alone_and_the_notice_to_each_reader() {
    use std::os::unix::fs::PermissionsExt;
    let world = World::new();
    let mode_of = |path: &Path| fs::metadata(path).unwrap().permissions().mode() & 0o777;

    let saved = save_into_the_keys_folder(&world).unwrap();

    let folder = keys_folder(&world);
    assert_eq!(
        [
            mode_of(&folder),
            mode_of(&saved.file),
            mode_of(&folder.join("README.md"))
        ],
        [0o700, 0o600, 0o644]
    );
}

#[test]
fn the_configuration_names_the_folder_of_the_key_and_keeps_its_other_settings() {
    let world = World::new();
    world.write_the_configuration(r#"{"vaultFile":"/of/the/vault.json"}"#);

    let saved = save_into_the_keys_folder(&world).unwrap();

    let written = fields_in(&fs::read_to_string(world.configuration_file()).unwrap());
    assert!(saved.remembered.is_ok());
    assert_eq!(
        PathBuf::from(text_in(&written["recoveryKeyDir"])),
        keys_folder(&world)
    );
    assert_eq!(text_in(&written["vaultFile"]), "/of/the/vault.json");
}

#[test]
fn a_key_counts_as_saved_when_the_configuration_cannot_be_written() {
    let world = World::new();
    fs::write(world.folder.join("configuration"), "no folder").unwrap();

    let saved = save_into_the_keys_folder(&world).unwrap();

    assert!(saved.remembered.is_err());
    assert_eq!(fs::read_to_string(saved.file).unwrap(), TEXT);
}

#[test]
fn an_empty_folder_gets_the_notice_of_the_extension() {
    let world = World::new();
    fs::create_dir_all(keys_folder(&world)).unwrap();

    let saved = save_into_the_keys_folder(&world).unwrap();

    assert_eq!(saved.readme, Readme::IsTheNotice);
    assert_eq!(
        fs::read(keys_folder(&world).join("README.md")).unwrap(),
        notice_of_the_extension()
    );
}

#[test]
fn a_readme_that_is_there_stays_and_is_the_notice_when_it_starts_with_the_mark_of_the_vault() {
    for (text, readme) in [
        (
            "<!-- vault-recovery-folder -->\nother words",
            Readme::IsTheNotice,
        ),
        ("# mine", Readme::IsOfThePerson),
        (
            "# mine\n<!-- vault-recovery-folder -->",
            Readme::IsOfThePerson,
        ),
    ] {
        let world = World::new();
        fs::create_dir_all(keys_folder(&world)).unwrap();
        fs::write(keys_folder(&world).join("README.md"), text).unwrap();

        let saved = save_into_the_keys_folder(&world).unwrap();

        assert_eq!(saved.readme, readme, "{text}");
        assert_eq!(
            fs::read_to_string(keys_folder(&world).join("README.md")).unwrap(),
            text
        );
    }
}
