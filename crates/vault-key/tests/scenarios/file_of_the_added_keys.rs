#![cfg(test)]

use std::path::Path;
use vault_key::added_keys;
use vault_key::enclave::HelperProgram;

pub fn labels_in(file: &Path) -> Vec<String> {
    let mut labels: Vec<String> = added_keys::of_the_form_in(file)
        .each_of_the_form()
        .iter()
        .map(|key| match &key.fields.environment {
            Some(environment) => format!("{} ({environment})", key.fields.name),
            None => key.fields.name.clone(),
        })
        .collect();
    labels.sort();
    labels
}

pub fn value_that_opens_in(
    file: &Path,
    helper: &HelperProgram,
    (name, environment): (&str, Option<&str>),
) -> Option<String> {
    let keys = added_keys::of_the_form_in(file);
    let key = keys.named(name, environment)?;
    key.value_opened_by(helper, keys.key_of_the_mac()?)
        .ok()
        .map(|value| value.to_string())
}
