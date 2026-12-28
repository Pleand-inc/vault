use zeroize::Zeroizing;

const CTRL_C: u8 = 0x03;
const CTRL_D: u8 = 0x04;
const BACKSPACE: u8 = 0x08;
const CTRL_U: u8 = 0x15;
const FIRST_THAT_CONTROLS_NOTHING: u8 = 0x20;
const DELETE: u8 = 0x7f;
const BYTES_AT_THE_START: usize = 256;

pub enum Key {
    EndsTheLine,
    Cancels,
    Edits,
}

pub fn key_of(byte: u8) -> Key {
    match byte {
        b'\r' | b'\n' => Key::EndsTheLine,
        CTRL_C | CTRL_D => Key::Cancels,
        _ => Key::Edits,
    }
}

fn goes_on_with_a_character(byte: u8) -> bool {
    byte & 0b1100_0000 == 0b1000_0000
}

pub struct SecretLine {
    bytes: Zeroizing<Vec<u8>>,
}

impl SecretLine {
    pub fn new() -> Self {
        Self {
            bytes: Zeroizing::new(Vec::with_capacity(BYTES_AT_THE_START)),
        }
    }

    fn drop_the_last_character(&mut self) {
        while self.bytes.pop().is_some_and(goes_on_with_a_character) {}
    }

    pub fn edit(&mut self, byte: u8) {
        match byte {
            BACKSPACE | DELETE => self.drop_the_last_character(),
            CTRL_U => self.bytes.clear(),
            FIRST_THAT_CONTROLS_NOTHING.. => self.bytes.push(byte),
            _ => {}
        }
    }

    pub fn text(&self) -> Result<Zeroizing<String>, std::str::Utf8Error> {
        std::str::from_utf8(&self.bytes).map(|text| Zeroizing::new(text.to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::SecretLine;

    fn line_of(typed: &[u8]) -> SecretLine {
        let mut line = SecretLine::new();
        for byte in typed {
            line.edit(*byte);
        }
        line
    }

    #[test]
    fn a_line_is_what_is_left_after_its_corrections() {
        for (typed, left) in [
            ("correct 말 🔑", "correct 말 🔑"),
            ("말금\u{7f}", "말"),
            ("a🔑\u{8}b", "ab"),
            ("\u{7f}a", "a"),
            ("wrong\u{15}right", "right"),
            ("a\tb\u{1}c\0", "abc"),
            ("a\u{1b}[D", "a[D"),
        ] {
            assert_eq!(
                line_of(typed.as_bytes()).text().unwrap().as_str(),
                left,
                "{typed:?}"
            );
        }
    }

    #[test]
    fn bytes_that_are_no_text_give_no_text() {
        assert!(line_of(&[b'a', 0xff]).text().is_err());
    }
}
