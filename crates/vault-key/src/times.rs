use crate::keys::KeyOfTheVault;
use crate::places::{self, Places};
use ::vault_file::asked_keys::Importance;
use ::vault_file::settings_of_the_keys::{
    SettingsOfAnOwner, SettingsOfTheOwners, TimeOfAnImportantKey, IMPORTANT_FROM_THE_START,
};
use std::time::Duration;

pub struct TimesOfTheSettingsFile {
    window: Duration,
    approval: Duration,
}

pub enum Times {
    OfTheSettingsFile(TimesOfTheSettingsFile),
    OfTheOwners(SettingsOfTheOwners),
}

pub fn times_of_the_settings_file(
    places: &Places,
) -> Result<TimesOfTheSettingsFile, places::Failure> {
    Ok(TimesOfTheSettingsFile {
        window: places::window(&places.settings_file)?,
        approval: places::time_of_an_approval(&places.settings_file)?,
    })
}

#[must_use]
pub fn settings_for(key: &KeyOfTheVault, owners: &SettingsOfTheOwners) -> SettingsOfAnOwner {
    let settings = owners.of(key.company.as_deref());
    if key.changes_by_itself {
        settings.for_a_key_that_changes_by_itself()
    } else {
        settings
    }
}

#[must_use]
pub fn time_after_a_code(time: TimeOfAnImportantKey) -> Duration {
    match time {
        TimeOfAnImportantKey::EachUse => IMPORTANT_FROM_THE_START,
        TimeOfAnImportantKey::For(time) => time,
    }
}

impl Times {
    #[must_use]
    pub fn of(
        of_the_settings_file: TimesOfTheSettingsFile,
        owners: Option<SettingsOfTheOwners>,
    ) -> Self {
        owners.map_or(
            Self::OfTheSettingsFile(of_the_settings_file),
            Self::OfTheOwners,
        )
    }

    #[must_use]
    pub fn window(&self) -> Option<Duration> {
        match self {
            Self::OfTheSettingsFile(minutes) => Some(minutes.window),
            Self::OfTheOwners(_) => None,
        }
    }

    #[must_use]
    pub fn importance_for(&self, company: Option<&str>) -> Importance {
        match self {
            Self::OfTheSettingsFile(_) => Importance::of_the_six_types(),
            Self::OfTheOwners(owners) => owners.of(company).importance,
        }
    }

    #[must_use]
    pub fn of_a_usual_key(&self, key: &KeyOfTheVault) -> Duration {
        match self {
            Self::OfTheSettingsFile(minutes) => minutes.window,
            Self::OfTheOwners(owners) => settings_for(key, owners).usual,
        }
    }

    #[must_use]
    pub fn of_an_asked_key(&self, key: &KeyOfTheVault) -> TimeOfAnImportantKey {
        match self {
            Self::OfTheSettingsFile(minutes) => TimeOfAnImportantKey::For(minutes.approval),
            Self::OfTheOwners(owners) => settings_for(key, owners).important,
        }
    }
}
