#![cfg(test)]

use crate::support::{
    address_for, assert_tells_to_type, dana, modules_of_a_code_for,
    modules_of_the_first_drawing_in, text_of, World, SECONDS_IN_THE_STEP_100, SECRET,
};

#[test]
fn enroll_started_by_root_without_sudo_ends_with_1_and_asks_for_no_password() {
    let world = World::new();

    for user_of_sudo in [None, Some("0"), Some("abc")] {
        let mut enroll = world.enroll_command(&dana(), SECONDS_IN_THE_STEP_100);
        match user_of_sudo {
            Some(id) => enroll.env("SUDO_UID", id),
            None => enroll.env_remove("SUDO_UID"),
        };

        let output = enroll.output().unwrap();

        assert_eq!(output.status.code(), Some(1), "{user_of_sudo:?}");
        assert_tells_to_type(
            &world,
            &output.stderr,
            "금고를 쓰는 사용자로 로그인한 터미널에서 vault otp enroll 을 실행하세요",
        );
    }
    assert!(!world.terminal_was_opened());
    assert!(!world.enrollment_file_exists());
}

#[test]
fn enroll_without_the_name_of_the_user_of_sudo_ends_with_1() {
    let world = World::new();

    let output = world
        .enroll_command(&dana(), SECONDS_IN_THE_STEP_100)
        .env_remove("SUDO_USER")
        .output()
        .unwrap();

    assert_eq!(output.status.code(), Some(1));
    assert!(!world.terminal_was_opened());
}

#[test]
fn the_enrollment_keeps_the_id_that_sudo_names_and_the_code_names_the_user() {
    let world = World::new();

    let output = world.enroll_at(SECONDS_IN_THE_STEP_100);

    assert_eq!(output.status.code(), Some(0), "{}", text_of(&output.stderr));
    assert_eq!(world.enrollment().user, 501);
    assert_eq!(
        modules_of_the_first_drawing_in(&world.terminal()),
        modules_of_a_code_for(&address_for("dana", SECRET))
    );
}
