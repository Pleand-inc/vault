const INDENT: &str = "  ";

#[derive(Default)]
struct Quotes {
    are_open: bool,
    is_escaped: bool,
}

impl Quotes {
    fn hold(&mut self, character: char) -> bool {
        let were_open = self.are_open;
        if were_open {
            self.are_open = self.is_escaped || character != '"';
            self.is_escaped = !self.is_escaped && character == '\\';
        } else {
            self.are_open = character == '"';
        }
        were_open
    }
}

#[derive(Default)]
struct Written {
    text: String,
    depth: usize,
    has_just_opened: bool,
}

impl Written {
    fn begin_a_line(&mut self) {
        self.text.push('\n');
        self.text.push_str(&INDENT.repeat(self.depth));
    }

    fn close(&mut self, bracket: char) {
        self.depth = self.depth.saturating_sub(1);
        if !self.has_just_opened {
            self.begin_a_line();
        }
        self.has_just_opened = false;
        self.text.push(bracket);
    }

    fn put(&mut self, character: char) {
        if matches!(character, '}' | ']') {
            self.close(character);
            return;
        }
        if self.has_just_opened {
            self.begin_a_line();
            self.has_just_opened = false;
        }
        self.text.push(character);
        match character {
            '{' | '[' => {
                self.depth += 1;
                self.has_just_opened = true;
            }
            ',' => self.begin_a_line(),
            ':' => self.text.push(' '),
            _of_a_text_a_number_or_a_word => {}
        }
    }
}

#[must_use]
pub fn indented(json: &str) -> String {
    let mut quotes = Quotes::default();
    let mut written = Written::default();
    for character in json.chars() {
        if quotes.hold(character) {
            written.text.push(character);
        } else if !character.is_ascii_whitespace() {
            written.put(character);
        }
    }
    written.text
}

#[must_use]
pub fn on_one_line(json: &str) -> String {
    let mut quotes = Quotes::default();
    json.chars()
        .filter(|character| quotes.hold(*character) || !character.is_ascii_whitespace())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::{indented, on_one_line};

    #[test]
    fn on_one_line_the_space_between_the_parts_goes_and_that_in_a_text_stays() {
        assert_eq!(
            on_one_line("{\r\n\t\"a b\" : [ 1.50 , \"c \\\" d\\\\\" ] ,\n \"e\" : { } }"),
            r#"{"a b":[1.50,"c \" d\\"],"e":{}}"#
        );
    }

    #[test]
    fn each_field_and_each_part_of_a_list_gets_a_line_two_spaces_deeper_than_what_holds_it() {
        assert_eq!(
            indented(r#"{"a":[1,{"b":null}],"c":"d"}"#),
            r#"{
  "a": [
    1,
    {
      "b": null
    }
  ],
  "c": "d"
}"#
        );
    }

    #[test]
    fn the_space_between_the_parts_is_taken_away_first() {
        assert_eq!(
            indented("{\r\n\t\"a\" :  1 ,\n \"b\":2 }"),
            "{\n  \"a\": 1,\n  \"b\": 2\n}"
        );
    }

    #[test]
    fn an_empty_object_and_an_empty_list_stay_on_their_line() {
        assert_eq!(
            indented(r#"{"a":{ },"b":[]}"#),
            "{\n  \"a\": {},\n  \"b\": []\n}"
        );
    }

    #[test]
    fn a_text_stays_as_it_is_with_the_marks_and_the_escapes_in_it() {
        for text in [
            r#""{ [ , : ] }""#,
            r#""a \" , b""#,
            r#""ends with a backslash \\""#,
            r#""\u1100 회사""#,
        ] {
            assert_eq!(
                indented(&format!("[{text},1]")),
                format!("[\n  {text},\n  1\n]")
            );
        }
    }

    #[test]
    fn a_number_keeps_its_digits() {
        assert_eq!(
            indented("12345678901234567890.10"),
            "12345678901234567890.10"
        );
    }
}
