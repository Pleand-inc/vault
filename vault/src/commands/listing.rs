use super::failure::Failure;
use super::naming::line_of;
use super::session::Session;
use vault_file::entry::Field;

pub fn list(session: &mut Session) -> Result<(), Failure> {
    let mut entries = session.unlock()?.entries;
    if entries.is_empty() {
        session
            .terminal
            .say("저장된 항목이 없습니다. vault add <이름> 으로 추가하세요.");
        return Ok(());
    }
    entries.sort_by_key(|entry| {
        (
            entry.text(Field::Title).to_lowercase(),
            entry.text(Field::Environment).to_owned(),
        )
    });
    for entry in &entries {
        session.terminal.say(&line_of(entry));
    }
    session.terminal.say(&format!("\n{}개", entries.len()));
    Ok(())
}
