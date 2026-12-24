use std::ops::RangeInclusive;

const BACKSPACE: char = '\u{8}';
const CTRL_U: char = '\u{15}';
const CTRL_Z: char = '\u{1a}';
const DELETE: char = '\u{7f}';
const ONE_CELL_BACK: &str = "\u{8} \u{8}";
const CHARACTERS_OF_TWO_CELLS: [RangeInclusive<char>; 9] = [
    '\u{1100}'..='\u{115f}',
    '\u{2e80}'..='\u{303e}',
    '\u{3041}'..='\u{a4cf}',
    '\u{ac00}'..='\u{d7a3}',
    '\u{f900}'..='\u{faff}',
    '\u{fe30}'..='\u{fe6f}',
    '\u{ff00}'..='\u{ff60}',
    '\u{1f300}'..='\u{1faff}',
    '\u{20000}'..='\u{3fffd}',
];

#[derive(Debug, PartialEq, Eq)]
pub enum Typed {
    Shows(String),
    EndsTheLine,
    EndsTheInput,
}

#[derive(Default)]
pub struct VisibleLine {
    text: String,
}

fn cells_of(character: char) -> usize {
    if CHARACTERS_OF_TWO_CELLS
        .iter()
        .any(|range| range.contains(&character))
    {
        2
    } else {
        1
    }
}

impl VisibleLine {
    pub fn take(&mut self, character: char) -> Typed {
        match character {
            '\r' | '\n' => Typed::EndsTheLine,
            CTRL_Z => Typed::EndsTheInput,
            BACKSPACE | DELETE => {
                let cells = self.text.pop().map_or(0, cells_of);
                Typed::Shows(ONE_CELL_BACK.repeat(cells))
            }
            CTRL_U => {
                let cells = self.text.drain(..).map(cells_of).sum();
                Typed::Shows(ONE_CELL_BACK.repeat(cells))
            }
            _ if character.is_control() => Typed::Shows(String::new()),
            _ => {
                self.text.push(character);
                Typed::Shows(character.to_string())
            }
        }
    }

    pub fn text(self) -> String {
        self.text
    }
}

#[cfg(test)]
mod tests {
    use super::{Typed, VisibleLine};

    #[test]
    fn a_line_shows_what_is_typed_and_takes_away_each_cell_of_what_is_corrected() {
        for (typed, shown, text) in [
            ("a말\u{8}b", "a말\u{8} \u{8}\u{8} \u{8}b", "ab"),
            ("\u{7f}a", "a", "a"),
            ("a🔑\u{15}b", "a🔑\u{8} \u{8}\u{8} \u{8}\u{8} \u{8}b", "b"),
            ("a\tb\u{1b}", "ab", "ab"),
        ] {
            let mut line = VisibleLine::default();
            let mut seen = String::new();
            for character in typed.chars() {
                match line.take(character) {
                    Typed::Shows(shown) => seen.push_str(&shown),
                    Typed::EndsTheLine | Typed::EndsTheInput => panic!("{typed:?}"),
                }
            }

            assert_eq!(seen, shown, "{typed:?}");
            assert_eq!(line.text(), text, "{typed:?}");
        }
    }

    #[test]
    fn enter_ends_the_line_and_ctrl_z_the_input() {
        for (typed, end) in [
            ('\r', Typed::EndsTheLine),
            ('\n', Typed::EndsTheLine),
            ('\u{1a}', Typed::EndsTheInput),
        ] {
            assert_eq!(VisibleLine::default().take(typed), end);
        }
    }
}
