#![cfg(test)]

use crate::commands::{error_of, text_of, vault_key};
use crate::home::Home;
use crate::world::{asked, entries_of, key_entry};

#[test]
fn a_code_writes_a_second_line_for_a_vault_with_an_asked_key_alone() {
    let without_an_asked_key = Home::with_a_vault();
    let with_an_asked_key = Home::with_a_vault();
    with_an_asked_key
        .world
        .write_vault(&entries_of(&[asked(&key_entry(
            "measuring-1",
            "https://localhost:1/v1/",
            "x-api-key",
        ))]));

    for (home, begins_of_the_lines) in [
        (without_an_asked_key, &["키가 "][..]),
        (with_an_asked_key, &["키가 ", "쓸 때마다 묻는 키는 "]),
    ] {
        home.opens_its_keys_as_a_code_does();

        let output = vault_key(&home, &["state"]);

        let said = text_of(&output.stdout);
        assert_eq!(output.status.code(), Some(0), "{}", error_of(&output));
        assert_eq!(said.lines().count(), begins_of_the_lines.len(), "{said}");
        for (line, begin) in said.lines().zip(begins_of_the_lines) {
            assert!(line.starts_with(begin), "{said}");
            assert!(line.ends_with(" 까지 열려 있습니다."), "{said}");
        }
    }
}

#[test]
fn keys_that_no_process_holds_are_closed_with_3_without_a_process_or_a_presence() {
    let home = Home::with_a_vault();
    home.world.enroll();

    let output = vault_key(&home, &["state"]);

    assert_eq!(output.status.code(), Some(3), "{}", error_of(&output));
    assert_eq!(text_of(&output.stdout), "키가 닫혀 있습니다.\n");
    assert!(!home.socket().exists());
    assert!(!home.was_asked_for_a_presence());
}
