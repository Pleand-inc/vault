#![cfg(test)]

use crate::permissions_that_are_kept::Permission;
use crate::run_that_asks::ConnectedMac;
use crate::support::names_of;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::Deserialize;

const ALLOWED_BY_THE_EXTENSION: &str =
    include_str!("../fixtures/allowed-key-by-the-extension.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SealedPermission {
    id: String,
    entry: String,
    version: u64,
    description: String,
    sealed_key: String,
}

#[derive(Deserialize)]
struct Allowed {
    permission: SealedPermission,
}

#[test]
fn a_run_takes_the_key_of_a_permission_that_the_extension_sealed_without_asking() {
    let allowed: Allowed = serde_json::from_str(ALLOWED_BY_THE_EXTENSION).unwrap();
    let sealed = allowed.permission;
    let permission = Permission {
        id: sealed.id,
        entry: sealed.entry,
        version: sealed.version,
        description: URL_SAFE_NO_PAD.decode(sealed.description).unwrap(),
        sealed_key: URL_SAFE_NO_PAD.decode(sealed.sealed_key).unwrap(),
    };
    let mac = ConnectedMac::new();
    assert!(mac.asks_a_device_for(names_of(&["first"])));

    mac.server.with(move |kept| kept.allowed.push(permission));

    assert!(!mac.asks_a_device_for(names_of(&["first"])));
}
