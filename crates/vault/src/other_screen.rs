use crate::console::Console;
use std::sync::mpsc::{self, Receiver, Sender};
use zeroize::Zeroizing;

const OPENED: &str = "\u{1b}[?1049h\u{1b}[H\u{1b}[2J";
const CLEARED_AND_CLOSED: &str = "\u{1b}[2J\u{1b}[?1049l";

pub struct CommandHasEnded;

enum Act {
    Show(Zeroizing<String>),
    Close,
}

pub struct Request {
    act: Act,
    done: Sender<()>,
}

pub struct Requests {
    to_the_owner: Sender<Request>,
}

impl Requests {
    pub fn to_an_owner() -> (Self, Receiver<Request>) {
        let (to_the_owner, requests) = mpsc::channel();
        (Self { to_the_owner }, requests)
    }

    fn ask_for(&self, act: Act) -> Result<(), CommandHasEnded> {
        let (done, is_done) = mpsc::channel();
        self.to_the_owner
            .send(Request { act, done })
            .map_err(|_not_sent| CommandHasEnded)?;
        is_done.recv().map_err(|_not_done| CommandHasEnded)
    }

    pub fn show(&self, text: Zeroizing<String>) -> Result<(), CommandHasEnded> {
        self.ask_for(Act::Show(text))
    }

    pub fn close(&self) -> Result<(), CommandHasEnded> {
        self.ask_for(Act::Close)
    }
}

pub struct OtherScreen {
    is_open: bool,
}

impl OtherScreen {
    pub fn closed() -> Self {
        Self { is_open: false }
    }

    pub fn answer(&mut self, request: &Request, console: &mut Console) {
        match &request.act {
            Act::Show(text) => {
                self.is_open = true;
                console.show(OPENED);
                console.show(text);
            }
            Act::Close => self.close(console),
        }
        if request.done.send(()).is_err() {
            self.close(console);
        }
    }

    pub fn close(&mut self, console: &mut Console) {
        if self.is_open {
            console.show(CLEARED_AND_CLOSED);
            self.is_open = false;
        }
    }
}
