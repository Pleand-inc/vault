use super::failure::Failure;
use super::session::{Session, Unlocked};
use vault_file::asked_keys::Importance;
use vault_file::entry::Entry;
use vault_file::settings_of_the_keys::SettingsOfTheOwners;

pub struct ImportanceHere {
    of_a_connected_mac: Option<SettingsOfTheOwners>,
}

impl ImportanceHere {
    pub fn read(session: &Session, unlocked: &Unlocked) -> Result<Self, Failure> {
        settings_of_a_connected_mac(session, unlocked)
            .map(|of_a_connected_mac| Self { of_a_connected_mac })
    }

    pub fn for_the(&self, key: &Entry) -> Importance {
        self.of_a_connected_mac
            .as_ref()
            .map_or_else(Importance::of_the_six_types, |owners| {
                owners.of(key.company()).importance
            })
    }
}

#[cfg(unix)]
fn settings_of_a_connected_mac(
    session: &Session,
    unlocked: &Unlocked,
) -> Result<Option<SettingsOfTheOwners>, Failure> {
    use vault_key::connection::settings_that_count;
    use vault_key::places::places_with;

    let Ok(folders) = session.folders() else {
        return Ok(None);
    };
    let places = places_with(session.file.clone(), &folders.home).of_the_first_account;
    settings_that_count(&places, (unlocked.vault.id(), &unlocked.key))
        .map_err(|cause| Failure::ConnectionNotRead(cause.to_string()))
}

#[cfg(not(unix))]
fn settings_of_a_connected_mac(
    _session: &Session,
    _unlocked: &Unlocked,
) -> Result<Option<SettingsOfTheOwners>, Failure> {
    Ok(None)
}
