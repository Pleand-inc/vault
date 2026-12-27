use signal_hook::consts::{SIGHUP, SIGINT, SIGTERM};
use signal_hook::iterator::Signals;
use signal_hook::low_level::emulate_default_handler;
use std::io;
use std::sync::mpsc::{self, Receiver, RecvError, SendError, Sender, TryRecvError};
use std::thread;

pub struct Heard {
    pub told_by_an_end: Receiver<()>,
    pub answered_for: Sender<()>,
}

impl Heard {
    #[must_use]
    pub fn a_signal_came(&self) -> bool {
        match self.told_by_an_end.try_recv() {
            Ok(()) | Err(TryRecvError::Disconnected) => true,
            Err(TryRecvError::Empty) => false,
        }
    }

    pub fn until_a_signal_came(&self) {
        match self.told_by_an_end.recv() {
            Ok(()) | Err(RecvError) => {}
        }
    }

    pub fn answer_for_the_signal(&self) {
        match self.answered_for.send(()) {
            Ok(()) | Err(SendError(())) => {}
        }
    }
}

pub fn hear() -> io::Result<Heard> {
    let mut signals = Signals::new([SIGINT, SIGTERM, SIGHUP])?;
    let (ends_at_a_signal, told_by_an_end) = mpsc::channel::<()>();
    let (answered_for, answered) = mpsc::channel();
    thread::Builder::new().spawn(move || {
        let signal = signals.forever().next();
        drop(ends_at_a_signal);
        match (answered.recv(), signal) {
            (Ok(()), _) | (Err(RecvError), None) => Ok(()),
            (Err(RecvError), Some(signal)) => emulate_default_handler(signal),
        }
    })?;
    Ok(Heard {
        told_by_an_end,
        answered_for,
    })
}
