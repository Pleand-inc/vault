#![cfg(test)]

use crate::support::{entries_from, json_of_entries, raw};
use serde::Deserialize;
use serde_json::value::RawValue;
use vault_file::form;
use vault_file::opening::{entries_of, key_from_password, key_from_recovery_key};

const BY_GO_WITHOUT_A_MASTER_PASSWORD: &str =
    include_str!("../../../vault-key/tests/fixtures/made-by-go-without-a-master-password.json");
const ITS_RECOVERY_KEY: &str = "QD50-5XKP-EEWD-RV2C-QJHE-M8HJ-9N7N-98E2";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Beside {
    password: String,
    recovery_key: String,
    entries: Box<RawValue>,
}

#[test]
fn a_file_that_go_or_the_extension_wrote_opens_with_both_secrets_and_holds_its_entries() {
    for (file, beside) in [
        (
            include_str!("../fixtures/by-go.json"),
            include_str!("../fixtures/beside-by-go.json"),
        ),
        (
            include_str!("../fixtures/by-the-extension.json"),
            include_str!("../fixtures/beside-by-the-extension.json"),
        ),
    ] {
        let beside: Beside = serde_json::from_str(beside).unwrap();
        let vault = form::read(file.as_bytes()).unwrap();

        for key in [
            key_from_password(&vault, &beside.password),
            key_from_recovery_key(&vault, &beside.recovery_key),
        ] {
            let entries = entries_of(&vault, &key.unwrap()).unwrap();
            assert_eq!(json_of_entries(&entries), beside.entries.get());
        }
    }
}

#[test]
fn a_file_that_go_wrote_without_a_master_password_opens_with_its_recovery_key() {
    let vault = form::read(BY_GO_WITHOUT_A_MASTER_PASSWORD.as_bytes()).unwrap();

    let key = key_from_recovery_key(&vault, ITS_RECOVERY_KEY).unwrap();

    assert!(!vault.has_a_master_password());
    assert_eq!(entries_of(&vault, &key).unwrap().len(), 2);
}

#[test]
fn a_file_that_go_wrote_has_the_bytes_that_this_crate_gives_it() {
    for file in [
        include_str!("../fixtures/by-go.json"),
        BY_GO_WITHOUT_A_MASTER_PASSWORD,
    ] {
        assert_eq!(form::read(file.as_bytes()).unwrap().text().unwrap(), file);
    }
}

#[test]
fn entries_are_written_as_go_writes_them() {
    let beside: Beside =
        serde_json::from_str(include_str!("../fixtures/beside-by-go.json")).unwrap();

    let written = json_of_entries(&entries_from(beside.entries.get()));

    assert_eq!(raw(&written).get(), beside.entries.get());
}
