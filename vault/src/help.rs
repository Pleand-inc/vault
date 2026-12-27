use crate::command_line::Group;

pub const TEXT: &str = include_str!("help.txt");
const START_OF_A_LINE_ON_A_FORM: &str = "      ";

fn start_of_a_form(group: Group) -> String {
    format!("  vault {} ", group.word())
}

pub fn forms_of(group: Group) -> Vec<&'static str> {
    let start = start_of_a_form(group);
    TEXT.lines()
        .filter(|line| line.starts_with(&start))
        .collect()
}

pub fn lines_of(group: Group) -> Vec<&'static str> {
    let start = start_of_a_form(group);
    TEXT.lines()
        .skip_while(|line| !line.starts_with(&start))
        .take_while(|line| line.starts_with(&start) || line.starts_with(START_OF_A_LINE_ON_A_FORM))
        .collect()
}
