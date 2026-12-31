use std::io;
use std::process::{Child, ExitStatus};
use std::thread;
use std::time::{Duration, Instant};

const TIME_BETWEEN_TWO_LOOKS: Duration = Duration::from_millis(50);

pub fn found_within<Found>(
    wait: Duration,
    mut look: impl FnMut() -> io::Result<Option<Found>>,
) -> io::Result<Option<Found>> {
    let end = Instant::now() + wait;
    loop {
        let found = look()?;
        if found.is_some() || Instant::now() >= end {
            return Ok(found);
        }
        thread::sleep(TIME_BETWEEN_TWO_LOOKS);
    }
}

pub fn end_within(started: &mut Child, wait: Duration) -> io::Result<Option<ExitStatus>> {
    found_within(wait, || started.try_wait())
}
