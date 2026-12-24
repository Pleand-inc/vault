use crate::console::{self, Console};
use crate::signals;
use crate::terminal::{self, Terminal};
use std::fmt;
use std::sync::mpsc;
use std::thread;

#[derive(Debug)]
pub enum Failure {
    NoTerminal(console::Failure),
    SignalsNotHeard(signals::NotHeard),
    Interrupted,
    BrokeOff,
    TerminalNotGivenBack(console::Failure),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoTerminal(cause) | Self::TerminalNotGivenBack(cause) => cause.fmt(formatter),
            Self::SignalsNotHeard(cause) => cause.fmt(formatter),
            Self::Interrupted => terminal::Failure::Cancelled.fmt(formatter),
            Self::BrokeOff => formatter.write_str("명령이 도중에 멈췄습니다"),
        }
    }
}

enum News<Found> {
    Signal,
    Ended(thread::Result<Found>),
}

pub fn until_the_end_or_a_signal<Found: Send + 'static>(
    work: impl FnOnce(Terminal) -> Found + Send + 'static,
) -> Result<Found, Failure> {
    let mut console = Console::open().map_err(Failure::NoTerminal)?;
    let terminal = Terminal::on(Console::open().map_err(Failure::NoTerminal)?);
    let (told, news) = mpsc::channel();
    signals::tell_of_the_first(News::Signal, told.clone()).map_err(Failure::SignalsNotHeard)?;
    let working = thread::spawn(move || work(terminal));
    thread::spawn(move || told.send(News::Ended(working.join())));

    let news = news.recv();
    let given_back = console.show_what_is_typed();
    match news {
        Ok(News::Signal) => {
            console.show(&format!("\n{}.\n", terminal::Failure::Cancelled));
            Err(Failure::Interrupted)
        }
        Ok(News::Ended(Ok(found))) => given_back
            .map(|()| found)
            .map_err(Failure::TerminalNotGivenBack),
        Ok(News::Ended(Err(_))) | Err(mpsc::RecvError) => Err(Failure::BrokeOff),
    }
}
