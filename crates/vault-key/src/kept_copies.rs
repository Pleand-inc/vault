use crate::connection::{self, alone_with_the_connection, Failure, KeyOfTheQuestions};
use crate::places::PlacesOfAConnection;
use crate::sealed::{self, Sealed};
use serde::{Deserialize, Serialize};

const NAME_OF_THE_KEPT_COPIES: &str = "pleand-vault/kept-allowed-keys/v1";
const SECONDS_OF_A_KEPT_COPY: u64 = 24 * 60 * 60;

#[derive(Clone, Deserialize, Serialize)]
pub struct Permission {
    pub id: String,
    pub entry: String,
    pub version: u64,
    pub description: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SealedCopy {
    #[serde(flatten)]
    pub permission: Permission,
    pub sealed_key: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeptCopy {
    #[serde(flatten)]
    pub copy: SealedCopy,
    pub unix_time_of_the_look: u64,
}

impl Permission {
    #[must_use]
    pub fn is_the_same_as(&self, another: &Self) -> bool {
        (&self.id, &self.entry, self.version) == (&another.id, &another.entry, another.version)
    }
}

impl KeptCopy {
    #[must_use]
    pub fn serves_at(&self, unix_time: u64) -> bool {
        unix_time
            .checked_sub(self.unix_time_of_the_look)
            .is_some_and(|age| age < SECONDS_OF_A_KEPT_COPY)
    }
}

fn bound_to(key: &KeyOfTheQuestions) -> String {
    [NAME_OF_THE_KEPT_COPIES, &key.person, &key.device].join("\n")
}

#[must_use]
pub fn of_the_account(places: &PlacesOfAConnection, key: &KeyOfTheQuestions) -> Vec<KeptCopy> {
    let sealed: Option<Sealed> = connection::kept_in(&places.kept_copies_file).ok().flatten();
    sealed
        .and_then(|sealed| sealed::open(&key.bytes, &sealed, &bound_to(key)).ok())
        .and_then(|text| serde_json::from_slice(&text).ok())
        .unwrap_or_default()
}

pub fn keep(
    places: &PlacesOfAConnection,
    key: &KeyOfTheQuestions,
    changed: impl FnOnce(Vec<KeptCopy>) -> Vec<KeptCopy>,
) -> Result<(), Failure> {
    alone_with_the_connection(places, || {
        let is_connected = connection::of_the_commands(places)?
            .is_some_and(|connection| connection.device == key.device);
        if !is_connected {
            return Ok(());
        }
        let copies = changed(of_the_account(places, key));
        if copies.is_empty() {
            return connection::take_away(&places.kept_copies_file);
        }
        let text = serde_json::to_vec(&copies).map_err(Failure::NotWrittenAsJson)?;
        let sealed =
            sealed::seal(&key.bytes, &text, &bound_to(key)).map_err(Failure::CopiesNotSealed)?;
        connection::keep(&places.kept_copies_file, &sealed)
    })
}
