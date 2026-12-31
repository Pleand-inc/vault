use serde::de::DeserializeOwned;
use serde_json::value::RawValue;
use vault_file::fields::{Failure, Fields};

const NOTHING: &str = "null";

pub struct Request {
    pub kind: String,
    pub vault: Option<Box<RawValue>>,
    pub base_revision: Option<String>,
    pub further_vault: Option<String>,
    pub account: Option<String>,
    pub address: String,
    pub port: i64,
    pub data: String,
    pub milliseconds_to_wait: i64,
    pub name: String,
    pub id_of_a_device: String,
    pub asks_again: bool,
    pub server: String,
    pub person: String,
    pub asking_device: String,
    pub question_key: String,
    pub settings: Option<Box<RawValue>>,
    pub page: Option<String>,
}

fn value_or_none<Value: DeserializeOwned>(
    fields: &Fields,
    name: &str,
) -> Result<Option<Value>, Failure> {
    fields.value_if_any(name).map(Option::flatten)
}

fn value_or_default<Value: DeserializeOwned + Default>(
    fields: &Fields,
    name: &str,
) -> Result<Value, Failure> {
    value_or_none(fields, name).map(Option::unwrap_or_default)
}

fn raw_or_none(fields: &Fields, name: &str) -> Option<Box<RawValue>> {
    fields
        .raw(name)
        .filter(|value| value.get() != NOTHING)
        .map(ToOwned::to_owned)
}

impl Request {
    pub fn read(fields: &Fields) -> Result<Self, Failure> {
        Ok(Self {
            kind: value_or_default(fields, "type")?,
            vault: raw_or_none(fields, "vault"),
            base_revision: value_or_none(fields, "baseRevision")?,
            further_vault: value_or_none(fields, "furtherVault")?,
            account: value_or_none(fields, "account")?,
            address: value_or_default(fields, "addr")?,
            port: value_or_default(fields, "port")?,
            data: value_or_default(fields, "data")?,
            milliseconds_to_wait: value_or_default(fields, "waitMs")?,
            name: value_or_default(fields, "name")?,
            id_of_a_device: value_or_default(fields, "deviceId")?,
            asks_again: value_or_default(fields, "refresh")?,
            server: value_or_default(fields, "server")?,
            person: value_or_default(fields, "person")?,
            asking_device: value_or_default(fields, "device")?,
            question_key: value_or_default(fields, "questionKey")?,
            settings: raw_or_none(fields, "settings"),
            page: value_or_none(fields, "page")?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::Request;
    use vault_file::fields::{Failure, Fields};

    fn read(text: &str) -> Result<Request, Failure> {
        Request::read(&Fields::read(text.as_bytes()).unwrap())
    }

    #[test]
    fn a_field_that_is_null_counts_as_one_that_is_not_there() {
        let request = read(
            r#"{"type":null,"vault":null,"baseRevision":null,"furtherVault":null,"account":null,"addr":null,"port":null,"data":null,"waitMs":null,"name":null,"deviceId":null,"refresh":null,"server":null,"person":null,"device":null,"questionKey":null,"settings":null,"page":null}"#,
        )
        .unwrap();

        assert!(request.vault.is_none());
        assert!(request.settings.is_none());
        assert_eq!(
            [
                request.base_revision,
                request.further_vault,
                request.account,
                request.page
            ],
            [const { None }; 4]
        );
        assert_eq!((request.port, request.milliseconds_to_wait), (0, 0));
        assert!(!request.asks_again);
        assert_eq!(
            [
                request.kind,
                request.address,
                request.data,
                request.name,
                request.id_of_a_device,
                request.server,
                request.person,
                request.asking_device,
                request.question_key
            ],
            [const { String::new() }; 9]
        );
    }

    #[test]
    fn a_field_of_another_kind_is_refused_in_each_request() {
        for (name, value) in [
            ("type", "5"),
            ("baseRevision", "true"),
            ("furtherVault", "[]"),
            ("account", "7"),
            ("addr", "[]"),
            ("port", "1.5"),
            ("data", "{}"),
            ("waitMs", "\"300\""),
            ("name", "1"),
            ("deviceId", "false"),
            ("refresh", "\"yes\""),
            ("server", "[]"),
            ("person", "1"),
            ("device", "{}"),
            ("questionKey", "true"),
            ("page", "7"),
        ] {
            let read = read(&format!("{{\"{name}\":{value}}}"));

            assert!(
                matches!(&read, Err(Failure::OfAnotherKind(told, _)) if told == name),
                "{name}"
            );
        }
    }
}
