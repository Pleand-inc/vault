use crate::address::is_an_origin_of_a_page;
use crate::signals::{self, Heard};
use serde::Deserialize;
use std::io::{self, BufRead, BufReader, Read};
use std::sync::mpsc::{self, SendError, Sender};
use std::thread;

const MOST_BYTES_OF_A_REQUEST: u64 = 64 * 1024;

#[derive(Deserialize)]
struct Request {
    page: String,
}

enum Told {
    Line(Vec<u8>),
    End,
}

pub enum Received {
    Page(String, Heard),
    NoOrigin,
    EndedBeforeALine,
}

fn tell(teller: &Sender<Told>, told: Told) {
    match teller.send(told) {
        Ok(()) | Err(SendError(_)) => {}
    }
}

fn line_and_end_of(input: impl Read, teller: &Sender<Told>) {
    let mut input = BufReader::new(input);
    let mut line = Vec::new();
    let read = input
        .by_ref()
        .take(MOST_BYTES_OF_A_REQUEST)
        .read_until(b'\n', &mut line);
    if read.is_ok() {
        tell(teller, Told::Line(line));
        match io::copy(&mut input, &mut io::sink()) {
            Ok(_) | Err(_) => {}
        }
    }
    tell(teller, Told::End);
}

#[must_use]
pub fn page_in(line: &[u8]) -> Option<String> {
    serde_json::from_slice::<Request>(line)
        .ok()
        .map(|request| request.page)
        .filter(|page| is_an_origin_of_a_page(page))
}

pub fn receive(input: impl Read + Send + 'static) -> io::Result<Received> {
    let signals = signals::hear()?;
    signals.answer_for_the_signal();
    let (teller, told) = mpsc::channel();
    let teller_of_a_signal = teller.clone();
    thread::Builder::new().spawn(move || {
        signals.until_a_signal_came();
        tell(&teller_of_a_signal, Told::End);
    })?;
    thread::Builder::new().spawn(move || line_and_end_of(input, &teller))?;
    let Ok(Told::Line(line)) = told.recv() else {
        return Ok(Received::EndedBeforeALine);
    };
    let Some(page) = page_in(&line) else {
        return Ok(Received::NoOrigin);
    };
    let (ends_with_the_request, told_by_an_end) = mpsc::channel();
    let (answered_for, _nobody_asks) = mpsc::channel();
    thread::Builder::new().spawn(move || {
        let end = told.recv();
        drop((ends_with_the_request, end));
    })?;
    Ok(Received::Page(
        page,
        Heard {
            told_by_an_end,
            answered_for,
        },
    ))
}
