use crate::console::{self, Console};
use crate::other_screen::{OtherScreen, Request};
use crate::signals;
use crate::terminal::{self, Terminal};
use std::fmt;
use std::sync::mpsc::{self, Receiver, RecvError};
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

enum End<Found> {
    Signal,
    OfTheWork(thread::Result<Found>),
}

enum News<Found> {
    OfTheOtherScreen(Request),
    End(End<Found>),
}

fn end_after_which_no_other_screen_is_open<Found>(
    news: &Receiver<News<Found>>,
    console: &mut Console,
) -> Result<End<Found>, RecvError> {
    let mut other_screen = OtherScreen::closed();
    let end = loop {
        match news.recv() {
            Ok(News::OfTheOtherScreen(request)) => other_screen.answer(&request, console),
            Ok(News::End(end)) => break Ok(end),
            Err(nobody_tells) => break Err(nobody_tells),
        }
    };
    other_screen.close(console);
    end
}

pub fn until_the_end_or_a_signal<Found: Send + 'static>(
    work: impl FnOnce(Terminal) -> Found + Send + 'static,
) -> Result<Found, Failure> {
    let mut console = Console::open().map_err(Failure::NoTerminal)?;
    let (terminal, requests) = Terminal::on(Console::open().map_err(Failure::NoTerminal)?);
    let (told, news) = mpsc::channel();
    signals::tell_of_the_first(News::End(End::Signal), told.clone())
        .map_err(Failure::SignalsNotHeard)?;
    let handed_on = told.clone();
    thread::spawn(move || {
        requests
            .into_iter()
            .try_for_each(|request| handed_on.send(News::OfTheOtherScreen(request)))
    });
    let working = thread::spawn(move || work(terminal));
    thread::spawn(move || told.send(News::End(End::OfTheWork(working.join()))));

    let end = end_after_which_no_other_screen_is_open(&news, &mut console);
    let given_back = console.show_what_is_typed();
    match end {
        Ok(End::Signal) => {
            console.show(&format!("\n{}.\n", terminal::Failure::Cancelled));
            Err(Failure::Interrupted)
        }
        Ok(End::OfTheWork(Ok(found))) => given_back
            .map(|()| found)
            .map_err(Failure::TerminalNotGivenBack),
        Ok(End::OfTheWork(Err(_))) | Err(RecvError) => Err(Failure::BrokeOff),
    }
}
