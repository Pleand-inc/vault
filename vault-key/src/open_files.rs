use rustix::io::Errno;
use rustix::process::{getrlimit, setrlimit, Resource, Rlimit};
use std::fs::File;
use std::io;

const FIRST_NUMBER_PAST_EACH_DESCRIPTOR: u64 = 1 << 31;
const PLACE_OF_NOTHING: &str = "/dev/null";

pub fn raise_the_limit() {
    let limit = getrlimit(Resource::Nofile);
    let Some(mut allowed) = limit.current else {
        return;
    };
    let mut refused = limit
        .maximum
        .map_or(FIRST_NUMBER_PAST_EACH_DESCRIPTOR, |maximum| {
            maximum.saturating_add(1)
        })
        .min(FIRST_NUMBER_PAST_EACH_DESCRIPTOR);
    while refused.saturating_sub(allowed) > 1 {
        let tried = allowed + (refused - allowed) / 2;
        let raised = Rlimit {
            current: Some(tried),
            maximum: limit.maximum,
        };
        if setrlimit(Resource::Nofile, raised).is_ok() {
            allowed = tried;
        } else {
            refused = tried;
        }
    }
}

#[must_use]
pub fn is_a_want_of_open_files(cause: &io::Error) -> bool {
    matches!(
        Errno::from_io_error(cause),
        Some(Errno::MFILE | Errno::NFILE)
    )
}

#[must_use]
pub fn is_a_listener_that_takes_nothing(cause: &io::Error) -> bool {
    matches!(
        Errno::from_io_error(cause),
        Some(Errno::BADF | Errno::INVAL | Errno::NOTSOCK | Errno::OPNOTSUPP | Errno::FAULT)
    )
}

pub struct Spare {
    file: Option<File>,
}

impl Spare {
    pub fn new() -> io::Result<Self> {
        Ok(Self {
            file: Some(File::open(PLACE_OF_NOTHING)?),
        })
    }

    #[must_use]
    pub const fn empty() -> Self {
        Self { file: None }
    }

    pub fn refuse_one(&mut self, take: impl FnOnce() -> io::Result<()>) -> io::Result<()> {
        self.file = None;
        let taken = take();
        self.file = Some(File::open(PLACE_OF_NOTHING)?);
        taken
    }
}
