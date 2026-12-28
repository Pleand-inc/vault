#![cfg(test)]

use crate::support::{list_of, refusal, said_by, World, MAIL};
use std::os::windows::process::CommandExt;

pub const A_CONSOLE_WITHOUT_A_WINDOW: u32 = 0x0800_0000;

#[test]
fn a_console_without_a_window_is_no_terminal() {
    let (world, _made) = World::with_a_vault_of(&list_of(&[MAIL]));

    let said = said_by(
        world
            .command(&["login", "list"])
            .creation_flags(A_CONSOLE_WITHOUT_A_WINDOW),
    );

    assert_eq!(
        said,
        refusal(
            2,
            "터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다"
        )
    );
}
