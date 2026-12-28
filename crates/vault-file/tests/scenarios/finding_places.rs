#![cfg(test)]

use crate::support::{fields_in, text_in, World};
use std::env;
use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use vault_file::configuration;
use vault_file::place::{find, find_without_a_home, folders_from, Failure, Location, Source};
use vault_file::settings::{self, change, folder_for_a_recovery_key, use_the_file};

const NAMES_A_FILE: &str = r#"{"vaultFile":"~/safe/vault.json"}"#;

fn json_text_of(path: &Path) -> String {
    serde_json::to_string(path).unwrap()
}

fn default_in(world: &World) -> Location {
    Location {
        file: world.folders().of_the_configuration.join("vault.json"),
        source: Source::Default,
    }
}

fn named_by_the_configuration_in(world: &World) -> Location {
    Location {
        file: world.folders().home.join("safe").join("vault.json"),
        source: Source::ConfigurationFile(world.configuration_file()),
    }
}

#[test]
fn the_variable_comes_first_then_the_configuration_and_then_the_default() {
    let world = World::new();
    let folders = world.folders();
    assert_eq!(find(&folders, None).unwrap(), default_in(&world));

    world.write_the_configuration(NAMES_A_FILE);
    assert_eq!(
        find(&folders, None).unwrap(),
        named_by_the_configuration_in(&world)
    );

    let of_the_variable = world.folder.join("other.json");
    assert_eq!(
        find(&folders, of_the_variable.to_str()).unwrap(),
        Location {
            file: of_the_variable,
            source: Source::Variable,
        }
    );
}

#[test]
fn an_empty_variable_and_an_empty_name_in_the_configuration_name_no_file() {
    let world = World::new();
    let folders = world.folders();
    assert_eq!(find(&folders, Some("")).unwrap(), default_in(&world));

    world.write_the_configuration(NAMES_A_FILE);
    assert_eq!(
        find(&folders, Some("")).unwrap(),
        named_by_the_configuration_in(&world)
    );

    for configuration in ["{}", r#"{"vaultFile":""}"#] {
        world.write_the_configuration(configuration);
        assert_eq!(find(&folders, None).unwrap(), default_in(&world));
    }
}

#[test]
fn a_configuration_that_cannot_be_read_names_no_file_unless_the_variable_does() {
    let world = World::new();
    let folders = world.folders();
    let of_the_variable = world.folder.join("other.json");
    world.write_the_configuration("{");

    assert!(matches!(
        find(&folders, None),
        Err(Failure::Configuration(
            configuration::Failure::NotAConfiguration(_)
        ))
    ));
    assert_eq!(
        find(&folders, of_the_variable.to_str()).unwrap().file,
        of_the_variable
    );

    fs::remove_file(world.configuration_file()).unwrap();
    fs::create_dir(world.configuration_file()).unwrap();
    assert!(matches!(
        find(&folders, None),
        Err(Failure::Configuration(configuration::Failure::NotRead(_)))
    ));
}

#[test]
fn the_variable_alone_names_the_file_unless_it_is_empty_or_starts_at_the_home() {
    let world = World::new();
    let named = world.folder.join("a").join("..").join("other.json");

    assert_eq!(
        find_without_a_home(named.to_str()).unwrap(),
        Some(Location {
            file: world.folder.join("other.json"),
            source: Source::Variable,
        })
    );
    for not_alone in [None, Some(""), Some("~"), Some("~/vault.json")] {
        assert_eq!(find_without_a_home(not_alone).unwrap(), None);
    }
}

#[test]
fn a_path_is_taken_from_the_home_folder_or_from_the_working_folder_without_steps_up() {
    let world = World::new();
    let folders = world.folders();
    let working_folder = env::current_dir().unwrap();

    for (written, file) in [
        ("~/a/vault.json", folders.home.join("a").join("vault.json")),
        ("~", folders.home.clone()),
        (
            "a/./vault.json",
            working_folder.join("a").join("vault.json"),
        ),
        ("a/../vault.json", working_folder.join("vault.json")),
        (
            "~a/vault.json",
            working_folder.join("~a").join("vault.json"),
        ),
    ] {
        assert_eq!(
            find(&folders, Some(written)).unwrap().file,
            file,
            "{written}"
        );
    }
}

#[test]
fn the_folders_are_those_that_the_platform_gives_a_user() {
    let home = PathBuf::from("home-of-a-person");
    let of_configurations = if cfg!(windows) {
        PathBuf::from("roaming")
    } else if cfg!(target_os = "macos") {
        home.join("Library").join("Application Support")
    } else {
        home.join(".config")
    };
    let value_of = |name: &str| match name {
        "HOME" if !cfg!(windows) => Some(OsString::from("home-of-a-person")),
        "USERPROFILE" if cfg!(windows) => Some(OsString::from("home-of-a-person")),
        "AppData" => Some(OsString::from("roaming")),
        _ => None,
    };

    let folders = folders_from(value_of).unwrap();

    assert_eq!(folders.home, home);
    assert_eq!(
        folders.of_the_configuration,
        of_configurations.join("vault")
    );
    for without_a_home in [None, Some(OsString::new())] {
        assert!(matches!(
            folders_from(|_name| without_a_home.clone()),
            Err(Failure::NoHome)
        ));
    }
}

#[test]
fn the_file_that_is_named_is_written_as_an_absolute_path_and_found_again() {
    let world = World::new();
    world.write_the_configuration(r#"{"updateSource":"https://updates.example.com/"}"#);
    let file = world.folders().home.join("a").join("vault.json");

    assert_eq!(
        use_the_file(&world.folders(), "~/a/vault.json").unwrap(),
        file
    );

    assert_eq!(
        fs::read_to_string(world.configuration_file()).unwrap(),
        format!(
            "{{\n  \"vaultFile\": {},\n  \"updateSource\": \"https://updates.example.com/\"\n}}\n",
            json_text_of(&file)
        )
    );
    assert_eq!(find(&world.folders(), None).unwrap().file, file);
}

#[test]
fn a_setting_that_is_changed_or_taken_away_leaves_the_others() {
    let world = World::new();
    world.write_the_configuration(
        r#"{"vaultFile":"v","recoveryKeyDir":"r","updateSource":"s","updateToken":"t"}"#,
    );

    change(&world.folders(), |configuration| {
        configuration.update_source = Some("new".to_owned());
        configuration.update_token = None;
    })
    .unwrap();

    let written = fields_in(&fs::read_to_string(world.configuration_file()).unwrap());
    let texts: Vec<(&str, String)> = written
        .iter()
        .map(|(name, value)| (name.as_str(), text_in(value)))
        .collect();
    assert_eq!(
        texts,
        [
            ("recoveryKeyDir", "r".to_owned()),
            ("updateSource", "new".to_owned()),
            ("vaultFile", "v".to_owned())
        ]
    );
}

#[test]
fn a_configuration_that_cannot_be_read_is_not_written_over() {
    let world = World::new();
    world.write_the_configuration("{");

    let failure = use_the_file(&world.folders(), "~/vault.json").unwrap_err();

    assert!(matches!(failure, settings::Failure::NotRead(_)));
    assert_eq!(fs::read_to_string(world.configuration_file()).unwrap(), "{");
}

#[test]
fn a_recovery_key_goes_into_the_folder_of_the_last_one_or_into_one_of_the_documents() {
    let world = World::new();
    let folders = world.folders();
    assert_eq!(
        folder_for_a_recovery_key(&folders).unwrap(),
        folders.home.join("Documents").join("vault-recovery")
    );

    world.write_the_configuration(r#"{"recoveryKeyDir":"of-the-last-one"}"#);
    assert_eq!(
        folder_for_a_recovery_key(&folders).unwrap(),
        PathBuf::from("of-the-last-one")
    );
}
