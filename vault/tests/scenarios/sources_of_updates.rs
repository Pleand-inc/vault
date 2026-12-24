#![cfg(test)]

use crate::computer::Computer;
use crate::support::{fields_in, refusal, said_by, Said};
use std::fs;

const FOLDER: &str = "https://updates.example.com/vault";
const NO_TOKEN: &str = "토큰: 없음 (출처가 막혀 있으면 vault update-source --token)";

fn computer_with_a_default_source() -> Computer {
    let mut computer = Computer::with_a_build_without_a_source();
    computer.build.default_source = Some(String::from("https://default.example.com/"));
    computer
}

fn shown(source: &str, token: &str) -> Said {
    Said {
        status: 0,
        output: format!("업데이트 출처: {source}\n{token}\n"),
        error: String::new(),
    }
}

fn in_the_file(computer: &Computer, value: &str) -> String {
    let file = computer.world.configuration_file();
    format!("{value} (설정 파일 {})", file.display())
}

fn setting(computer: &Computer, name: &str) -> Option<String> {
    let text = fs::read_to_string(computer.world.configuration_file()).unwrap();
    fields_in(&text).remove(name)
}

#[test]
fn a_source_is_set_shown_and_taken_away() {
    let with_a_default = computer_with_a_default_source();
    let without_one = Computer::with_a_build_without_a_source();
    for (computer, default) in [
        (&with_a_default, "https://default.example.com/ (기본값)"),
        (&without_one, "없음"),
    ] {
        assert_eq!(computer.said(&["update-source"]), shown(default, NO_TOKEN));
        assert_eq!(computer.said(&["use", "named.json"]).status, 0);
        let named = setting(computer, "vaultFile");
        assert!(named.is_some());

        for (source, kept) in [
            (FOLDER, "https://updates.example.com/vault/"),
            ("github:example/vault", "github:example/vault"),
        ] {
            assert_eq!(
                computer.said(&["update-source", source]),
                shown(&in_the_file(computer, kept), NO_TOKEN)
            );
            assert_eq!(setting(computer, "vaultFile"), named);
        }

        assert_eq!(
            computer.said(&["update-source", "default"]),
            shown(default, NO_TOKEN)
        );
        assert_eq!(setting(computer, "updateSource"), None);
        assert_eq!(setting(computer, "vaultFile"), named);
    }
}

#[test]
fn a_text_that_is_no_source_changes_nothing() {
    let computer = computer_with_a_default_source();
    computer.said(&["update-source", FOLDER]);
    let before = fs::read(computer.world.configuration_file()).unwrap();
    for text in [
        "http://updates.example.com/",
        "https://name@updates.example.com/",
        "https://updates.example.com/?a=1",
        "https://updates.example.com/#a",
    ] {
        assert_eq!(
            computer.said(&["update-source", text]),
            refusal(
                64,
                &format!("업데이트 출처는 github:소유자/저장소 또는 https://…/ 꼴이어야 합니다: {text:?}")
            )
        );
    }
    for text in ["github:example", "github:../vault"] {
        assert_eq!(
            computer.said(&["update-source", text]),
            refusal(
                64,
                &format!("github 출처는 github:소유자/저장소 꼴이어야 합니다: {text:?}")
            )
        );
    }
    assert_eq!(
        computer.said(&["update-source", FOLDER, "github:example/vault"]),
        refusal(
            64,
            "사용법: vault update-source [github:소유자/저장소 | https://…/ | default] [--token]"
        )
    );
    assert_eq!(
        fs::read(computer.world.configuration_file()).unwrap(),
        before
    );
}

#[test]
fn a_configuration_file_that_is_broken_stays_as_it_is() {
    const BROKEN: &str = "{\"vaultFile\": broken";
    let computer = computer_with_a_default_source();
    computer.world.write_the_configuration(BROKEN);
    let file = computer.world.configuration_file();
    for line in [
        &["update-source", FOLDER][..],
        &["update-source", "default"],
        &["update-source"],
    ] {
        let said = computer.said(line);

        assert_eq!((said.status, said.output.as_str()), (1, ""), "{line:?}");
        assert!(
            said.error.contains("설정 파일을 읽을 수 없습니다"),
            "{said:?}"
        );
        assert!(said.error.contains(file.to_str().unwrap()), "{said:?}");
        assert_eq!(fs::read_to_string(&file).unwrap(), BROKEN);
    }
}

#[test]
fn the_token_that_is_used_is_told_with_its_place() {
    let mut computer = computer_with_a_default_source();
    let default = "https://default.example.com/ (기본값)";
    assert_eq!(computer.said(&["update-source"]), shown(default, NO_TOKEN));

    computer.build.access_token = Some(String::from("build:1"));
    assert_eq!(
        computer.said(&["update-source"]),
        shown(default, "토큰: 이 빌드에 들어 있음 (기본 출처용)")
    );

    computer
        .world
        .write_the_configuration(r#"{"updateToken":"file:2"}"#);
    let in_the_file = in_the_file(&computer, "토큰: 있음");
    assert_eq!(
        computer.said(&["update-source"]),
        shown(default, &in_the_file)
    );

    let mut command = computer.command(&["update-source"]);
    assert_eq!(
        said_by(command.env("VAULT_UPDATE_TOKEN", "environment:3")),
        shown(default, "토큰: VAULT_UPDATE_TOKEN 환경변수")
    );
}
