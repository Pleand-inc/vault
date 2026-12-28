use std::fmt;
use std::sync::mpsc::Sender;

#[cfg(target_os = "macos")]
pub use of_the_platform::hear_the_keys_of_the_terminal;

#[cfg(unix)]
mod of_the_platform {
    use signal_hook::consts::{SIGHUP, SIGINT, SIGTERM};
    use signal_hook::iterator::Signals;
    use std::io;
    use std::sync::mpsc::Sender;
    use std::thread;

    pub type Cause = io::Error;

    pub fn tell_of_the_first<News: Send + 'static>(
        news: News,
        told: Sender<News>,
    ) -> Result<(), Cause> {
        let mut signals = Signals::new([SIGINT, SIGTERM, SIGHUP])?;
        thread::Builder::new()
            .spawn(move || signals.forever().next().map(|_signal| told.send(news)))
            .map(|_waits_on| ())
    }

    #[cfg(target_os = "macos")]
    pub fn hear_the_keys_of_the_terminal() -> Result<Signals, super::NotHeard> {
        Signals::new([SIGINT, signal_hook::consts::SIGQUIT]).map_err(super::NotHeard)
    }
}

#[cfg(windows)]
mod of_the_platform {
    use std::sync::mpsc::Sender;

    pub type Cause = ctrlc::Error;

    pub fn tell_of_the_first<News: Send + 'static>(
        news: News,
        told: Sender<News>,
    ) -> Result<(), Cause> {
        let mut first = Some(news);
        ctrlc::set_handler(move || {
            if let Some(Err(_nobody_waits)) = first.take().map(|news| told.send(news)) {
                first = None;
            }
        })
    }
}

#[derive(Debug)]
pub struct NotHeard(of_the_platform::Cause);

impl fmt::Display for NotHeard {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "신호를 받을 준비를 하지 못했습니다 ({})", self.0)
    }
}

pub fn tell_of_the_first<News: Send + 'static>(
    news: News,
    told: Sender<News>,
) -> Result<(), NotHeard> {
    of_the_platform::tell_of_the_first(news, told).map_err(NotHeard)
}
