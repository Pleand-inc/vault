#![cfg(test)]

use crate::support::{refusal, said_by, World};

const OF_MACOS_ALONE: &str = "인증 앱의 코드로 키를 여는 것은 macOS 에서만 됩니다";

#[test]
fn each_act_says_that_it_is_of_macos_alone() {
    let world = World::new();
    for line in [
        &["otp", "enroll"][..],
        &["otp", "open", "123456"],
        &["otp", "forget"],
    ] {
        assert_eq!(
            said_by(&mut world.command(line)),
            refusal(1, OF_MACOS_ALONE),
            "{line:?}"
        );
    }
}

#[test]
fn wrong_words_come_before_the_system() {
    let world = World::new();

    let said = said_by(&mut world.command(&["otp", "open", "12345"]));

    assert_eq!(said.status, 64);
}

#[cfg(windows)]
#[test]
fn the_system_comes_before_a_missing_console() {
    use crate::console_of_windows::A_CONSOLE_WITHOUT_A_WINDOW;
    use std::os::windows::process::CommandExt;

    let world = World::new();

    let said = said_by(
        world
            .command(&["otp", "enroll"])
            .creation_flags(A_CONSOLE_WITHOUT_A_WINDOW),
    );

    assert_eq!(said, refusal(1, OF_MACOS_ALONE));
}
