use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use time::format_description::well_known::Rfc3339;
use time::{Duration, OffsetDateTime};
use vault_file::write::write_whole;

const NAME_OF_THE_FILE: &str = "update-check.json";
const LIFE_OF_A_SUCCESS: Duration = Duration::hours(6);
const LIFE_OF_A_FAILURE: Duration = Duration::minutes(1);

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LastCheck {
    pub checked_at: String,
    pub current: String,
    pub latest: String,
    pub error: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub source: String,
}

fn written(moment: OffsetDateTime) -> String {
    moment
        .truncate_to_second()
        .format(&Rfc3339)
        .unwrap_or_default()
}

impl LastCheck {
    #[must_use]
    pub fn read_in(folder: &Path, source: &str) -> Self {
        fs::read(folder.join(NAME_OF_THE_FILE))
            .ok()
            .and_then(|text| serde_json::from_slice::<Self>(&text).ok())
            .filter(|check| check.source == source)
            .unwrap_or_default()
    }

    #[must_use]
    pub fn now(self) -> Self {
        Self {
            checked_at: written(OffsetDateTime::now_utc()),
            ..self
        }
    }

    #[must_use]
    pub fn still_counts_for(&self, version: &str) -> bool {
        let Ok(checked_at) = OffsetDateTime::parse(&self.checked_at, &Rfc3339) else {
            return false;
        };
        let life = if self.error.is_empty() {
            LIFE_OF_A_SUCCESS
        } else {
            LIFE_OF_A_FAILURE
        };
        let age = OffsetDateTime::now_utc() - checked_at;
        self.current == version && !age.is_negative() && age < life
    }

    pub fn keep_in(&self, folder: &Path) {
        let Ok(text) = serde_json::to_string_pretty(self) else {
            return;
        };
        match write_whole(
            &folder.join(NAME_OF_THE_FILE),
            format!("{text}\n").as_bytes(),
        ) {
            Ok(()) | Err(_) => {}
        }
    }
}
