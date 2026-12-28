#[cfg(unix)]
mod of_unix;
#[cfg(windows)]
mod of_windows;
#[cfg(any(windows, test))]
mod visible_line;

#[cfg(unix)]
pub use of_unix::Console;
#[cfg(windows)]
pub use of_windows::Console;

use std::fmt;
use std::io;

#[derive(Debug)]
pub enum Failure {
    NoTerminal,
    ModeNotSet(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoTerminal => formatter
                .write_str("터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다"),
            Self::ModeNotSet(cause) => {
                write!(formatter, "터미널의 입력 방식을 바꾸지 못했습니다: {cause}")
            }
        }
    }
}
