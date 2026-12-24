use qrcodegen::{DataTooLong, QrCode, QrCodeEcc};
use std::fmt;

pub const MODULES_OF_THE_QUIET_ZONE: i32 = 4;
pub const START_OF_A_LINE: &str = "\x1b[30;47m";
pub const END_OF_A_LINE: &str = "\x1b[0m\n";

#[derive(Debug)]
pub enum Failure {
    TooLong(DataTooLong),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooLong(cause) => write!(formatter, "QR 코드를 만들지 못했습니다: {cause}"),
        }
    }
}

#[must_use]
pub fn character_of(top_is_dark: bool, bottom_is_dark: bool) -> char {
    match (top_is_dark, bottom_is_dark) {
        (true, true) => '█',
        (true, false) => '▀',
        (false, true) => '▄',
        (false, false) => ' ',
    }
}

#[must_use]
pub fn drawing_of_the_code(code: &QrCode) -> String {
    let span = -MODULES_OF_THE_QUIET_ZONE..code.size() + MODULES_OF_THE_QUIET_ZONE;
    span.clone()
        .step_by(2)
        .fold(String::new(), |mut drawing, y| {
            drawing.push_str(START_OF_A_LINE);
            drawing.extend(
                span.clone()
                    .map(|x| character_of(code.get_module(x, y), code.get_module(x, y + 1))),
            );
            drawing.push_str(END_OF_A_LINE);
            drawing
        })
}

pub fn drawing_of(text: &str) -> Result<String, Failure> {
    QrCode::encode_text(text, QrCodeEcc::Medium)
        .map(|code| drawing_of_the_code(&code))
        .map_err(Failure::TooLong)
}

#[cfg(test)]
mod tests {
    use super::{
        character_of, drawing_of, END_OF_A_LINE, MODULES_OF_THE_QUIET_ZONE, START_OF_A_LINE,
    };
    use qrcodegen::{QrCode, QrCodeEcc};

    fn modules_drawn_in(drawing: &str) -> Vec<Vec<bool>> {
        let pairs = [(true, true), (true, false), (false, true), (false, false)];
        drawing
            .split_inclusive('\n')
            .flat_map(|line| {
                let characters: Vec<(bool, bool)> = line
                    .strip_prefix(START_OF_A_LINE)
                    .unwrap()
                    .strip_suffix(END_OF_A_LINE)
                    .unwrap()
                    .chars()
                    .map(|character| {
                        *pairs
                            .iter()
                            .find(|(top, bottom)| character_of(*top, *bottom) == character)
                            .unwrap()
                    })
                    .collect();
                [
                    characters
                        .iter()
                        .map(|(top, _)| *top)
                        .collect::<Vec<bool>>(),
                    characters.iter().map(|(_, bottom)| *bottom).collect(),
                ]
            })
            .collect()
    }

    #[test]
    fn draws_each_module_of_the_code_with_a_quiet_zone_of_four_modules() {
        let text = "otpauth://totp/vault:dana?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        let code = QrCode::encode_text(text, QrCodeEcc::Medium).unwrap();
        let zone = MODULES_OF_THE_QUIET_ZONE;
        let span = code.size() + 2 * zone;

        let drawn = modules_drawn_in(&drawing_of(text).unwrap());

        let expected: Vec<Vec<bool>> = (-zone..=span - zone)
            .map(|y| {
                (-zone..span - zone)
                    .map(|x| code.get_module(x, y))
                    .collect()
            })
            .collect();
        assert_eq!(drawn, expected);
    }

    #[test]
    fn draws_two_modules_a_character_from_the_top() {
        assert_eq!(character_of(true, true), '█');
        assert_eq!(character_of(true, false), '▀');
        assert_eq!(character_of(false, true), '▄');
        assert_eq!(character_of(false, false), ' ');
    }
}
