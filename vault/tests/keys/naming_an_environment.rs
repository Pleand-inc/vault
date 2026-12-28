#![cfg(test)]

use crate::commands::{error_of, vault_key};
use crate::standing::{has_no_listener, home_with_a_standing};

#[test]
fn the_option_of_the_environment_without_an_environment_ends_a_run_and_a_stand_with_2_before_a_presence(
) {
    let (home, port) = home_with_a_standing();
    home.world.enroll();
    let started = home.folder.join("started").display().to_string();
    let command = ["ADDRESS", "TOKEN", "--", "touch", &started];
    let misuses: [(&[&str], &str); 5] = [
        (
            &["--environment"],
            "--environment 뒤에는 환경이 있어야 합니다",
        ),
        (
            &["--environment", "--then", "second"],
            "--environment 뒤에는 환경이 있어야 합니다",
        ),
        (
            &["--environment", "staging", "--environment", "production"],
            "--environment 옵션은 한 번만 적습니다",
        ),
        (
            &["--environment", "Production"],
            "Production 는 환경이 될 수 없습니다",
        ),
        (&["--environment", ""], " 는 환경이 될 수 없습니다"),
    ];

    for (words, what_is_wrong) in misuses {
        let in_a_run = if words == ["--environment"] {
            [&["run", "records", "--environment"], &command[2..]].concat()
        } else {
            [&["run", "records"], words, &command].concat()
        };
        let in_a_stand = [&["stand", "records"], words].concat();
        for act in [in_a_run, in_a_stand] {
            let output = vault_key(&home, &act);

            assert_eq!(output.status.code(), Some(2), "{act:?}");
            assert!(error_of(&output).contains(what_is_wrong), "{act:?}");
        }
    }
    assert!(!home.was_asked_for_a_presence());
    assert!(!home.folder.join("started").exists());
    assert!(has_no_listener(port));
}
