#![cfg(test)]

use crate::computer_with_keys::ComputerWithKeys;
use crate::keys::{give_a_value, VALUE};
use crate::support::vault_with;
use crate::terminal::Terminal;

#[test]
fn the_option_of_the_vault_at_each_place_leaves_the_added_keys_of_the_computer() {
    let computer = ComputerWithKeys::new();
    for name in ["records", "drafts"] {
        computer.add_a_value(name);
    }
    let made = vault_with("[]");
    computer.world.write(&made.vault);
    let vault = computer.vault();
    let started = |words: &[&str]| {
        let line = [&[vault.to_str().unwrap(), "key"], words].concat();
        let mut terminal = Terminal::of(&computer.world, &line);
        terminal.unlock();
        terminal
    };
    let address = ["--url", "https://api.example.com/"];
    for words in [
        ["add", "--vault", "records", "--scheme", "bearer"],
        ["add", "works", "--scheme", "bearer", "--vault"],
    ] {
        let mut terminal = started(&[&words[..], &address].concat());
        give_a_value(&mut terminal, VALUE);
        terminal.ends_with(0);
    }

    let mut terminal = started(&["list", "--vault"]);
    terminal.expect("records  ·  ");
    terminal.expect("works  ·  ");
    terminal.ends_with(0);
    assert!(!terminal.screen().contains("drafts"));

    let mut terminal = started(&["remove", "records", "--vault"]);
    terminal.answer("(y/N) ", "y");
    terminal.ends_with(0);

    assert_eq!(computer.world.titles(&made.key), ["works"]);
    let added = computer.said(&["list"]).output;
    assert!(added.contains("records"), "{added}");
    assert!(added.contains("drafts"), "{added}");
    assert!(!added.contains("works"), "{added}");
}
