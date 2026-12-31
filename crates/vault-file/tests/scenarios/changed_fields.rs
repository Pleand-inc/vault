#![cfg(test)]

use crate::support::{fields_in, json_of, raw, FieldsAsWritten};
use vault_file::fields::Failure;

pub fn with(fields: &FieldsAsWritten, name: &str, value: &str) -> FieldsAsWritten {
    let mut changed = fields.clone();
    changed.insert(name.to_owned(), raw(value));
    changed
}

pub fn without(fields: &FieldsAsWritten, name: &str) -> FieldsAsWritten {
    let mut changed = fields.clone();
    changed.remove(name).unwrap();
    changed
}

pub fn within(
    fields: &FieldsAsWritten,
    name: &str,
    changed: impl FnOnce(&FieldsAsWritten) -> FieldsAsWritten,
) -> FieldsAsWritten {
    let inner = changed(&fields_in(fields[name].get()));
    with(fields, name, &json_of(&inner))
}

pub fn names_the_field(failure: &Failure, name: &str) -> bool {
    match failure {
        Failure::NotAnObject(_) => false,
        Failure::Missing(field) | Failure::Empty(field) | Failure::OfAnotherKind(field, _) => {
            field == name
        }
    }
}
