#![cfg(test)]

use crate::support::{fields_in, output_of, Fields, World, PROGRAM};
use crate::terminal::{Terminal, CTRL_C};
use crate::without_a_terminal::STARTS_WITHOUT_A_TERMINAL;
use std::fs::{self, File, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::process::Command;

const PROMPT: &str =
    "토큰 (https 출처는 클라이언트ID:비밀, github 출처는 GitHub 토큰. 비우면 지움): ";
const TOKEN: &str = "name:secret-of-the-token";
const SOURCE: &str = "https://updates.example.com/vault";
const SOURCE_AS_IT_IS_KEPT: &str = "\"https://updates.example.com/vault/\"";

fn configuration_of(world: &World) -> Fields {
    fields_in(&fs::read_to_string(world.configuration_file()).unwrap())
}

fn terminal_that_ends_after(world: &World, arguments: &[&str], typed: &str) -> Terminal {
    let mut terminal = world.runs(arguments);
    terminal.answer(PROMPT, typed);
    terminal.ends_with(0);
    assert!(!terminal.screen().contains("secret-of-the-token"));
    terminal
}

#[test]
fn a_token_is_typed_unseen_kept_for_the_user_and_taken_out_by_an_empty_line() {
    let world = World::new();
    world.write_the_configuration("{\"vaultFile\":\"/a/vault.json\"}");
    let file = world.configuration_file();
    fs::set_permissions(&file, Permissions::from_mode(0o644)).unwrap();

    let terminal = terminal_that_ends_after(&world, &["update", "source", "--token"], TOKEN);

    let told = format!("토큰: 있음 (설정 파일 {})", file.display());
    assert!(terminal.screen().contains(&told), "{}", terminal.screen());
    let configuration = configuration_of(&world);
    assert_eq!(configuration["updateToken"], format!("\"{TOKEN}\""));
    assert_eq!(configuration["vaultFile"], "\"/a/vault.json\"");
    let mode = fs::metadata(&file).unwrap().permissions().mode();
    assert_eq!(mode & 0o7777, 0o600);

    let mut again = world.runs(&["update", "source"]);
    again.expect(&told);
    again.ends_with(0);
    assert!(!again.screen().contains("secret-of-the-token"));

    let mut terminal = terminal_that_ends_after(&world, &["update", "source", "--token"], "");
    terminal.expect("토큰을 지웠습니다.");
    assert!(!configuration_of(&world).contains_key("updateToken"));
}

#[test]
fn one_command_sets_a_source_and_asks_for_the_token_alone() {
    let world = World::new();

    let terminal =
        terminal_that_ends_after(&world, &["update", "source", SOURCE, "--token"], TOKEN);

    let screen = terminal.screen();
    assert_eq!(screen.matches("): ").count(), 1, "{screen}");
    assert!(screen.contains("업데이트 출처: https://updates.example.com/vault/ ("));
    assert!(screen.contains("토큰: 있음 ("));
    let configuration = configuration_of(&world);
    assert_eq!(configuration["updateSource"], SOURCE_AS_IT_IS_KEPT);
    assert_eq!(configuration["updateToken"], format!("\"{TOKEN}\""));
}

#[test]
fn a_token_that_is_cancelled_leaves_the_source_alone() {
    let world = World::new();
    let mut terminal = world.runs(&["update", "source", SOURCE, "--token"]);
    terminal.expect(PROMPT);
    terminal.press(CTRL_C);

    terminal.ends_with(130);

    let configuration = configuration_of(&world);
    assert_eq!(configuration["updateSource"], SOURCE_AS_IT_IS_KEPT);
    assert!(!configuration.contains_key("updateToken"));
}

#[test]
fn a_token_on_the_standard_input_is_not_taken() {
    for (arguments, source) in [
        (&["--token"][..], None),
        (&[SOURCE, "--token"], Some(SOURCE_AS_IT_IS_KEPT)),
    ] {
        let world = World::new();
        world.write_the_configuration("{\"vaultFile\":\"/a/vault.json\"}");
        let typed = world.folder.join("token.txt");
        fs::write(&typed, format!("{TOKEN}\n")).unwrap();
        let mut command = Command::new("/usr/bin/perl");
        world.surround(&mut command);
        command
            .args(["-e", STARTS_WITHOUT_A_TERMINAL, PROGRAM, "update", "source"])
            .args(arguments)
            .stdin(File::open(typed).unwrap());

        let output = output_of(&mut command);

        assert_eq!(output.status.code(), Some(2));
        assert_eq!(
            String::from_utf8(output.stderr).unwrap(),
            "vault: 토큰은 터미널에서만 입력받습니다 (명령 인자·표준입력으로 받지 않습니다).\n"
        );
        let configuration = configuration_of(&world);
        assert!(!configuration.contains_key("updateToken"));
        assert_eq!(
            configuration.get("updateSource").map(String::as_str),
            source
        );
    }
}
