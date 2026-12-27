#![cfg(test)]

use crate::support::{
    fields_in, list_of, quoted, refusal, said_by, wait_for_the_end_of, World, MAIL,
};
use std::fs;
use std::path::Path;
use std::process::Stdio;

const NO_FILE: &str = "없음 (vault file init 으로 만드세요)";
const DEFAULT: &str = "기본값";

fn told(file: &Path, state: &str, source: &str) -> String {
    format!("{}\n  설정: {source}\n  상태: {state}\n", file.display())
}

fn under_home(world: &World) -> String {
    world
        .home()
        .join("safe")
        .join("vault.json")
        .to_str()
        .unwrap()
        .to_owned()
}

fn source_of_the_configuration(world: &World) -> String {
    format!("설정 파일 {}", world.configuration_file().display())
}

fn default_file(world: &World) -> std::path::PathBuf {
    world.folders().of_the_configuration.join("vault.json")
}

#[test]
fn the_variable_comes_before_the_configuration_and_both_before_the_default() {
    let world = World::new();
    let said = said_by(&mut world.command_on_the_default_file(&["file", "where"]));
    assert_eq!(said.output, told(&default_file(&world), NO_FILE, DEFAULT));

    world.write_the_configuration(r#"{"vaultFile":"~/safe/vault.json"}"#);
    let said = said_by(&mut world.command_on_the_default_file(&["file", "where"]));
    assert_eq!(
        said.output,
        told(
            Path::new(&under_home(&world)),
            NO_FILE,
            &source_of_the_configuration(&world)
        )
    );

    let said = said_by(&mut world.command(&["file", "where"]));
    assert_eq!(
        said.output,
        told(&world.vault_file(), NO_FILE, "VAULT_FILE 환경변수")
    );
}

#[test]
fn the_variable_names_the_file_of_a_program_without_a_home() {
    let world = World::new();

    let said = said_by(
        world
            .command(&["file", "where"])
            .env_remove("HOME")
            .env_remove("USERPROFILE")
            .env_remove("AppData"),
    );

    assert_eq!(
        said.output,
        told(&world.vault_file(), NO_FILE, "VAULT_FILE 환경변수")
    );
}

#[test]
fn an_empty_variable_counts_as_one_that_is_not_set() {
    let world = World::new();
    let where_it_is = || said_by(world.command(&["file", "where"]).env("VAULT_FILE", "")).output;
    assert_eq!(where_it_is(), told(&default_file(&world), NO_FILE, DEFAULT));

    world.write_the_configuration(r#"{"vaultFile":"~/safe/vault.json"}"#);

    assert_eq!(
        where_it_is(),
        told(
            Path::new(&under_home(&world)),
            NO_FILE,
            &source_of_the_configuration(&world)
        )
    );
}

#[test]
fn a_configuration_that_cannot_be_read_names_no_file() {
    let world = World::new();
    world.write_the_configuration("{");

    let said = said_by(&mut world.command_on_the_default_file(&["file", "where"]));

    assert_eq!((said.status, said.output.as_str()), (1, ""));
    assert!(said.error.starts_with(&format!(
        "vault: 설정 파일을 읽을 수 없습니다 ({})",
        world.configuration_file().display()
    )));
}

#[test]
fn the_state_of_the_file_is_told() {
    let world = World::new();
    fs::write(world.vault_file(), "{}").unwrap();

    let said = said_by(&mut world.command(&["file", "where"]));

    assert_eq!(said.status, 0);
    assert_eq!(
        said.output,
        told(
            &world.vault_file(),
            "읽을 수 없음 (금고 파일이 아닙니다)",
            "VAULT_FILE 환경변수"
        )
    );
}

#[test]
fn a_vault_is_told_at_once_while_the_input_stays_open() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    let mut program = world
        .command(&["file", "where"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let input = program.stdin.take();

    wait_for_the_end_of(&mut program);
    let output = program.wait_with_output().unwrap();

    drop(input);
    assert!(output.status.success());
    assert_eq!(
        String::from_utf8(output.stdout).unwrap(),
        told(&world.vault_file(), "금고 있음", "VAULT_FILE 환경변수")
    );
}

#[cfg(target_os = "macos")]
#[test]
fn a_vault_that_others_may_read_is_told_with_the_way_to_close_it() {
    use std::fs::Permissions;
    use std::os::unix::fs::PermissionsExt;

    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));
    fs::set_permissions(world.vault_file(), Permissions::from_mode(0o644)).unwrap();

    let said = said_by(&mut world.command(&["file", "where"]));

    assert_eq!(said.status, 0);
    assert_eq!(
        said.output,
        told(
            &world.vault_file(),
            "금고 있음\n  경고: 다른 사용자도 읽을 수 있는 권한입니다. chmod 600 을 권합니다.",
            "VAULT_FILE 환경변수"
        )
    );
}

#[test]
fn a_path_is_written_as_an_absolute_one_beside_the_other_settings() {
    let world = World::new();
    world.write_the_configuration(r#"{"updateSource":"https://updates.example.com/"}"#);
    let file = world.folder.join("safe").join("vault.json");

    let said = said_by(&mut world.command_on_the_default_file(&["file", "use", "safe/vault.json"]));

    assert_eq!((said.status, said.error.as_str()), (0, ""));
    let written = fields_in(&fs::read_to_string(world.configuration_file()).unwrap());
    assert_eq!(
        written["vaultFile"],
        serde_json::to_string(file.to_str().unwrap()).unwrap()
    );
    assert_eq!(
        written["updateSource"],
        quoted("https://updates.example.com/")
    );
    assert_eq!(
        said_by(&mut world.command_on_the_default_file(&["file", "where"])).output,
        told(&file, NO_FILE, &source_of_the_configuration(&world))
    );
}

#[test]
fn the_place_is_named_with_one_path_alone() {
    let world = World::new();
    for line in [&["file", "use"][..], &["file", "use", "a", "b"]] {
        assert_eq!(
            said_by(&mut world.command_on_the_default_file(line)),
            refusal(64, "사용법: vault file use <금고 파일 경로>")
        );
    }
    assert!(!world.configuration_file().exists());
}
