#![cfg(test)]

use crate::command_lines::{assert_holds_the_forms_of_the_keys, ACTS_ON_THE_KEYS};
use crate::console_of_windows::A_CONSOLE_WITHOUT_A_WINDOW;
use crate::support::{copy_the_program_to, refusal, said_by, Said, World};
use std::os::windows::process::CommandExt;
use std::process::Command;

const OF_MACOS_AND_LINUX: &str =
    "vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.";

fn world_with_programs(names: &[&str]) -> World {
    let world = World::new();
    for name in names {
        copy_the_program_to(&world.folder.join(name));
    }
    world
}

fn said_in(world: &World, words: &[&str]) -> Said {
    let mut command = Command::new(world.folder.join("vault.exe"));
    world.surround(&mut command);
    said_by(command.arg("key").args(words))
}

#[test]
fn each_act_names_wsl_and_starts_no_vault_key_beside_vault() {
    let world = world_with_programs(&["vault.exe", "vault-key.exe"]);
    for act in ACTS_ON_THE_KEYS {
        assert_eq!(
            said_in(&world, &[act, "records"]),
            refusal(1, OF_MACOS_AND_LINUX),
            "{act}"
        );
    }
}

#[test]
fn a_command_on_the_vault_asks_for_a_terminal_and_names_no_wsl() {
    let world = world_with_programs(&["vault.exe"]);
    for words in [
        &["add", "records", "--vault", "--scheme", "bearer"][..],
        &["list", "--vault"],
        &["remove", "records", "--vault"],
    ] {
        let mut command = Command::new(world.folder.join("vault.exe"));
        world.surround(&mut command);
        command
            .arg("key")
            .args(words)
            .creation_flags(A_CONSOLE_WITHOUT_A_WINDOW);

        assert_eq!(
            said_by(&mut command),
            refusal(
                2,
                "터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다"
            ),
            "{words:?}"
        );
    }
}

#[test]
fn a_word_that_is_no_act_comes_before_the_system() {
    let world = world_with_programs(&["vault.exe"]);

    let said = said_in(&world, &["show"]);

    assert_eq!((said.status, said.output.as_str()), (64, ""));
    assert_holds_the_forms_of_the_keys(&said.error);
}

#[test]
fn the_system_comes_before_a_missing_vault_key() {
    let world = world_with_programs(&["vault.exe"]);

    assert_eq!(said_in(&world, &["list"]), refusal(1, OF_MACOS_AND_LINUX));
}
