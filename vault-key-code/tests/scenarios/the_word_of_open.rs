#![cfg(test)]

use crate::support::{text_of, World, SECONDS_IN_THE_STEP_100};
use std::fs;

#[test]
fn open_with_a_word_of_another_form_ends_with_2_shows_how_it_is_used_and_counts_nothing() {
    let world = World::new();
    world.write_an_enrollment(0, 0);
    let before = fs::read(world.places().enrollment_file).unwrap();

    for words in [
        vec!["open", "12345"],
        vec!["open", "1234567"],
        vec!["open", "12345a"],
        vec!["open"],
        vec!["open", "123456", "123456"],
    ] {
        let output = world.run(SECONDS_IN_THE_STEP_100, &words);

        assert_eq!(output.status.code(), Some(2), "{words:?}");
        assert!(text_of(&output.stderr).contains("sudo vault-key-code open <6자리 코드>"));
    }
    assert_eq!(fs::read(world.places().enrollment_file).unwrap(), before);
}
