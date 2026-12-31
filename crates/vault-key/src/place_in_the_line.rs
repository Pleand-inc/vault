use std::io::{self, BufRead, BufReader};
use std::net::Shutdown;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

const TIME_BEFORE_IT_LOOKS_BEHIND_ITSELF: Duration = Duration::from_secs(1);

pub(crate) struct PlaceInTheLine {
    socket: PathBuf,
    since: Instant,
    next_in_the_line: Option<UnixStream>,
}

fn silent_program_at(socket: &Path) -> io::Result<UnixStream> {
    let program = UnixStream::connect(socket)?;
    program.set_nonblocking(true)?;
    program.shutdown(Shutdown::Write)?;
    Ok(program)
}

fn was_served(program: &UnixStream) -> bool {
    match BufReader::new(program).fill_buf() {
        Ok(_) => true,
        Err(cause) => !matches!(
            cause.kind(),
            io::ErrorKind::WouldBlock | io::ErrorKind::Interrupted
        ),
    }
}

fn says_that_no_process_listens(cause: &io::Error) -> bool {
    matches!(
        cause.kind(),
        io::ErrorKind::ConnectionRefused | io::ErrorKind::NotFound
    )
}

impl PlaceInTheLine {
    pub(crate) fn taken_now_at(socket: &Path) -> Self {
        Self {
            socket: socket.to_owned(),
            since: Instant::now(),
            next_in_the_line: None,
        }
    }

    pub(crate) fn was_passed_over(&mut self) -> bool {
        if let Some(next) = &self.next_in_the_line {
            return was_served(next);
        }
        if self.since.elapsed() < TIME_BEFORE_IT_LOOKS_BEHIND_ITSELF {
            return false;
        }
        match silent_program_at(&self.socket) {
            Ok(next) => {
                self.next_in_the_line = Some(next);
                false
            }
            Err(cause) => says_that_no_process_listens(&cause),
        }
    }
}
