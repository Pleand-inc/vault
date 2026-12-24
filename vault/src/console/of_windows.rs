use super::visible_line::{Typed, VisibleLine};
use super::Failure;
use crossterm_winapi::{ConsoleMode, Handle, HandleType, InputRecord, KeyEventRecord};
use std::collections::VecDeque;
use std::io;
use std::iter;
use winapi_easy::ui::window::WindowHandle;
use zeroize::Zeroizing;

const PROCESSED_INPUT: u32 = 0x0001;
const LINE_INPUT: u32 = 0x0002;
const ECHO_INPUT: u32 = 0x0004;
const VIRTUAL_TERMINAL_INPUT: u32 = 0x0200;
const VIRTUAL_TERMINAL_PROCESSING: u32 = 0x0004;
const KEY_OF_ALT: u16 = 0x12;
const END_OF_THE_INPUT: char = '\u{1a}';

pub struct Console {
    input: crossterm_winapi::Console,
    mode_of_the_input: ConsoleMode,
    output: crossterm_winapi::Console,
    mode_at_the_start: u32,
    typed: VecDeque<u16>,
    bytes: VecDeque<u8>,
    is_shown: bool,
}

fn types_a_character(key: &KeyEventRecord) -> bool {
    key.u_char != 0 && (key.key_down || key.virtual_key_code == KEY_OF_ALT)
}

fn is_the_standard_input() -> bool {
    Handle::new(HandleType::InputHandle).is_ok_and(|input| ConsoleMode::from(input).mode().is_ok())
}

fn line_that_the_console_edited() -> Option<Zeroizing<Vec<u8>>> {
    let mut line = Zeroizing::new(String::new());
    match io::stdin().read_line(&mut line) {
        Ok(0) | Err(_) => None,
        Ok(_length) => Some(Zeroizing::new(
            line.trim_end_matches(['\r', '\n']).as_bytes().to_vec(),
        )),
    }
}

impl Console {
    pub fn open() -> Result<Self, Failure> {
        if WindowHandle::get_console_window().is_none() {
            return Err(Failure::NoTerminal);
        }
        let (Ok(input), Ok(output)) = (Handle::current_in_handle(), Handle::current_out_handle())
        else {
            return Err(Failure::NoTerminal);
        };
        let mode_of_the_input = ConsoleMode::from(input.clone());
        let Ok(mode_at_the_start) = mode_of_the_input.mode() else {
            return Err(Failure::NoTerminal);
        };
        let mode_of_the_output = ConsoleMode::from(output.clone());
        mode_of_the_output
            .mode()
            .and_then(|mode| mode_of_the_output.set_mode(mode | VIRTUAL_TERMINAL_PROCESSING))
            .map_err(Failure::ModeNotSet)?;
        Ok(Self {
            input: crossterm_winapi::Console::from(input),
            mode_at_the_start,
            mode_of_the_input,
            output: crossterm_winapi::Console::from(output),
            typed: VecDeque::new(),
            bytes: VecDeque::new(),
            is_shown: true,
        })
    }

    pub fn hide_what_is_typed(&self) -> Result<(), Failure> {
        let kept = self.mode_at_the_start & !(PROCESSED_INPUT | LINE_INPUT | ECHO_INPUT);
        self.mode_of_the_input
            .set_mode(kept | VIRTUAL_TERMINAL_INPUT)
            .map_err(Failure::ModeNotSet)
    }

    pub fn show_what_is_typed(&self) -> Result<(), Failure> {
        self.mode_of_the_input
            .set_mode(self.mode_at_the_start)
            .map_err(Failure::ModeNotSet)
    }

    fn next_unit(&mut self) -> Option<u16> {
        while self.typed.is_empty() {
            match self.input.read_single_input_event() {
                Ok(InputRecord::KeyEvent(key)) if types_a_character(&key) => {
                    let times = usize::from(key.repeat_count.max(1));
                    self.typed.extend(iter::repeat_n(key.u_char, times));
                }
                Ok(
                    InputRecord::KeyEvent(_)
                    | InputRecord::MouseEvent(_)
                    | InputRecord::WindowBufferSizeEvent(_)
                    | InputRecord::FocusEvent(_)
                    | InputRecord::MenuEvent(_),
                ) => {}
                Err(_) => return None,
            }
        }
        self.typed.pop_front()
    }

    fn next_character(&mut self) -> Option<char> {
        let mut units = vec![self.next_unit()?];
        if char::decode_utf16(units.iter().copied()).any(|read| read.is_err()) {
            units.push(self.next_unit()?);
        }
        char::decode_utf16(units)
            .next()
            .map(|read| read.unwrap_or(char::REPLACEMENT_CHARACTER))
    }

    pub fn next_byte(&mut self) -> Option<u8> {
        if self.bytes.is_empty() {
            let character = self
                .next_character()
                .filter(|character| *character != END_OF_THE_INPUT)?;
            self.bytes.extend(character.to_string().into_bytes());
        }
        self.bytes.pop_front()
    }

    pub fn next_line(&mut self) -> Option<Zeroizing<Vec<u8>>> {
        if is_the_standard_input() && self.typed.is_empty() {
            line_that_the_console_edited()
        } else {
            self.line_that_is_edited_here()
        }
    }

    fn line_that_is_edited_here(&mut self) -> Option<Zeroizing<Vec<u8>>> {
        let mut line = VisibleLine::default();
        loop {
            match line.take(self.next_character()?) {
                Typed::Shows(text) => self.show(&text),
                Typed::EndsTheInput => return None,
                Typed::EndsTheLine => {
                    self.show("\n");
                    return Some(Zeroizing::new(line.text().into_bytes()));
                }
            }
        }
    }

    pub fn show(&mut self, text: &str) {
        if text.is_empty() {
            return;
        }
        self.is_shown = self.is_shown && self.output.write_char_buffer(text.as_bytes()).is_ok();
    }
}
