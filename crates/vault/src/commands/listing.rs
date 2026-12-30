use super::failure::Failure;
use super::importance::ImportanceHere;
use super::naming::{line_of_a_key, line_of_a_login};
use super::session::Session;
use vault_file::entry::{Entry, Field};

const NO_LOGIN: &str = "저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.";
const NO_KEY: &str = "금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.";

fn in_order(mut entries: Vec<Entry>) -> Vec<Entry> {
    entries.sort_by_key(|entry| {
        (
            entry.text(Field::Title).to_lowercase(),
            entry.text(Field::Environment).to_owned(),
        )
    });
    entries
}

fn show_with_their_count(session: &mut Session, lines: &[String]) {
    for line in lines {
        session.terminal.say(line);
    }
    session.terminal.say(&format!("\n{}개", lines.len()));
}

pub fn list_the_logins(session: &mut Session) -> Result<(), Failure> {
    let lines: Vec<String> = in_order(session.unlock()?.entries)
        .iter()
        .filter(|entry| !entry.is_a_key())
        .map(line_of_a_login)
        .collect();
    if lines.is_empty() {
        session.terminal.say(NO_LOGIN);
    } else {
        show_with_their_count(session, &lines);
    }
    Ok(())
}

pub fn list_the_keys(session: &mut Session) -> Result<(), Failure> {
    let unlocked = session.unlock()?;
    let importance = ImportanceHere::read(session, &unlocked)?;
    let lines: Vec<String> = in_order(unlocked.entries)
        .iter()
        .filter(|entry| entry.is_a_key())
        .map(|key| line_of_a_key(key, &importance.for_the(key)))
        .collect();
    if lines.is_empty() {
        session.terminal.say(NO_KEY);
    } else {
        show_with_their_count(session, &lines);
    }
    Ok(())
}
