use std::path::Path;

fn as_one_argument(text: &str) -> String {
    let mut written = String::from("\"");
    let mut backslashes = 0;
    for character in text.chars() {
        if character == '\\' {
            backslashes += 1;
            continue;
        }
        let kept = if character == '"' {
            backslashes * 2 + 1
        } else {
            backslashes
        };
        written.push_str(&"\\".repeat(kept));
        written.push(character);
        backslashes = 0;
    }
    written.push_str(&"\\".repeat(backslashes * 2));
    written.push('"');
    written
}

pub fn arguments_for_the_administrator(file: &Path, latest_json: &Path) -> String {
    let [file, latest_json] =
        [file, latest_json].map(|path| as_one_argument(&path.to_string_lossy()));
    format!("update --apply {file} {latest_json}")
}

pub fn arguments_of_the_installer(record: &Path) -> String {
    format!(
        "/SILENT /SUPPRESSMSGBOXES /NORESTART /FORCECLOSEAPPLICATIONS /LOG=\"{}\"",
        record.display()
    )
}

#[cfg(test)]
mod tests {
    use super::{arguments_for_the_administrator, arguments_of_the_installer};
    use std::iter::Peekable;
    use std::path::Path;
    use std::str::Chars;

    fn backslashes_in(characters: &mut Peekable<Chars<'_>>) -> usize {
        let mut count = 0;
        while characters.next_if_eq(&'\\').is_some() {
            count += 1;
        }
        count
    }

    fn arguments_by_the_rules_of_windows(line: &str) -> Vec<String> {
        let mut characters = line.chars().peekable();
        let mut arguments = vec![String::new()];
        let mut is_quoted = false;
        while characters.peek().is_some() {
            let backslashes = backslashes_in(&mut characters);
            let argument = arguments.last_mut().unwrap();
            if characters.peek() == Some(&'"') {
                characters.next();
                argument.push_str(&"\\".repeat(backslashes / 2));
                if backslashes % 2 == 1 {
                    argument.push('"');
                } else {
                    is_quoted = !is_quoted;
                }
                continue;
            }
            argument.push_str(&"\\".repeat(backslashes));
            match characters.next() {
                Some(' ') if !is_quoted => arguments.push(String::new()),
                Some(character) => argument.push(character),
                None => {}
            }
        }
        arguments
    }

    #[test]
    fn windows_reads_each_path_as_it_was() {
        for folder in [
            r"C:\Users\A B\",
            r#"C:\a "quoted" \\" folder\\"#,
            r#"C:\ends with\""#,
        ] {
            let file = format!("{folder}vault setup.exe");

            let line = arguments_for_the_administrator(Path::new(&file), Path::new(folder));

            assert_eq!(
                arguments_by_the_rules_of_windows(&line),
                ["update", "--apply", &file, folder],
                "{line}"
            );
        }
    }

    #[test]
    fn the_installer_asks_nothing_and_writes_its_record() {
        assert_eq!(
            arguments_of_the_installer(Path::new(r"C:\Program Files\vault\update\1\setup.log")),
            r#"/SILENT /SUPPRESSMSGBOXES /NORESTART /FORCECLOSEAPPLICATIONS /LOG="C:\Program Files\vault\update\1\setup.log""#
        );
    }
}
