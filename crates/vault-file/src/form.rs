use crate::fields::{self, Fields};
use crate::indent::indented;
use crate::passkeys;
use crate::purpose::{FORMAT, VERSION};
use crate::sealed::Sealed;
use crate::slots::{self, PasswordSlot, RecoverySlot};
use serde::Serialize;
use serde_json::value::RawValue;

#[derive(Debug)]
pub enum Failure {
    NotAnObject(fields::Failure),
    NoFormat(fields::Failure),
    AnotherFormat(String),
    NoVersion(fields::Failure),
    AnotherVersion(i64),
    Field(fields::Failure),
    Slot(slots::Failure),
    Passkeys(passkeys::Failure),
    NoPasswordAndNoPasskey,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Vault {
    pub(crate) format: String,
    pub(crate) version: u32,
    pub(crate) id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) created_at: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) updated_at: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) connected_at: Option<Box<RawValue>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) password: Option<PasswordSlot>,
    pub(crate) recovery: RecoverySlot,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) passkeys: Option<Box<RawValue>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) data: Option<Sealed>,
}

impl Vault {
    #[must_use]
    pub fn id(&self) -> &str {
        &self.id
    }

    #[must_use]
    pub fn has_a_master_password(&self) -> bool {
        self.password.is_some()
    }

    pub fn text(&self) -> Result<String, serde_json::Error> {
        serde_json::to_string(self).map(|text| format!("{}\n", indented(&text)))
    }
}

pub(crate) fn check_the_format(fields: &Fields) -> Result<(), Failure> {
    let format = fields.text("format").map_err(Failure::NoFormat)?;
    if format != FORMAT {
        return Err(Failure::AnotherFormat(format));
    }
    let version: i64 = fields.value("version").map_err(Failure::NoVersion)?;
    if version != i64::from(VERSION) {
        return Err(Failure::AnotherVersion(version));
    }
    Ok(())
}

fn password_slot_in(fields: &Fields) -> Result<Option<PasswordSlot>, Failure> {
    let slot = fields
        .object_if_any("password")
        .and_then(|slot| slot.as_ref().map(PasswordSlot::read).transpose())
        .map_err(Failure::Field)?;
    if let Some(slot) = &slot {
        slot.check().map_err(Failure::Slot)?;
    }
    Ok(slot)
}

fn recovery_slot_in(fields: &Fields) -> Result<RecoverySlot, Failure> {
    let slot = fields
        .object("recovery")
        .and_then(|slot| RecoverySlot::read(&slot))
        .map_err(Failure::Field)?;
    slot.check().map_err(Failure::Slot)?;
    Ok(slot)
}

fn count_of_the_passkeys_in(fields: &Fields) -> Result<usize, Failure> {
    fields
        .raw("passkeys")
        .map_or(Ok(0), passkeys::count_of_the_slots_in)
        .map_err(Failure::Passkeys)
}

pub fn read(text: &[u8]) -> Result<Vault, Failure> {
    let fields = Fields::read(text).map_err(Failure::NotAnObject)?;
    check_the_format(&fields)?;
    let password = password_slot_in(&fields)?;
    if count_of_the_passkeys_in(&fields)? == 0 && password.is_none() {
        return Err(Failure::NoPasswordAndNoPasskey);
    }
    Ok(Vault {
        format: FORMAT.to_owned(),
        version: VERSION,
        id: fields.text("id").map_err(Failure::Field)?,
        created_at: fields.value_if_any("createdAt").map_err(Failure::Field)?,
        updated_at: fields.value_if_any("updatedAt").map_err(Failure::Field)?,
        connected_at: fields.raw("connectedAt").map(ToOwned::to_owned),
        password,
        recovery: recovery_slot_in(&fields)?,
        passkeys: fields.raw("passkeys").map(ToOwned::to_owned),
        data: fields
            .object_if_any("data")
            .and_then(|data| data.as_ref().map(Fields::sealed).transpose())
            .map_err(Failure::Field)?,
    })
}
