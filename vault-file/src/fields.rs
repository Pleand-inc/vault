use crate::sealed::Sealed;
use serde::de::DeserializeOwned;
use serde_json::value::RawValue;
use std::collections::BTreeMap;

#[derive(Debug)]
pub enum Failure {
    NotAnObject(serde_json::Error),
    Missing(String),
    Empty(String),
    OfAnotherKind(String, serde_json::Error),
}

pub struct Fields {
    held: BTreeMap<String, Box<RawValue>>,
}

impl Fields {
    pub fn read(text: &[u8]) -> Result<Self, Failure> {
        serde_json::from_slice(text)
            .map(|held| Self { held })
            .map_err(Failure::NotAnObject)
    }

    #[must_use]
    pub fn raw(&self, name: &str) -> Option<&RawValue> {
        self.held.get(name).map(AsRef::as_ref)
    }

    pub fn value_if_any<Value: DeserializeOwned>(
        &self,
        name: &str,
    ) -> Result<Option<Value>, Failure> {
        self.raw(name)
            .map(|raw| serde_json::from_str(raw.get()))
            .transpose()
            .map_err(|cause| Failure::OfAnotherKind(name.to_owned(), cause))
    }

    pub fn value<Value: DeserializeOwned>(&self, name: &str) -> Result<Value, Failure> {
        self.value_if_any(name)?
            .ok_or_else(|| Failure::Missing(name.to_owned()))
    }

    pub fn text(&self, name: &str) -> Result<String, Failure> {
        let text: String = self.value(name)?;
        if text.is_empty() {
            return Err(Failure::Empty(name.to_owned()));
        }
        Ok(text)
    }

    pub fn object_if_any(&self, name: &str) -> Result<Option<Self>, Failure> {
        self.value_if_any(name)
            .map(|object| object.map(|held| Self { held }))
    }

    pub fn object(&self, name: &str) -> Result<Self, Failure> {
        self.value(name).map(|held| Self { held })
    }

    pub fn sealed(&self) -> Result<Sealed, Failure> {
        Ok(Sealed {
            iv: self.text("iv")?,
            ct: self.text("ct")?,
        })
    }
}
