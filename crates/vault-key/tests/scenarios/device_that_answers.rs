#![cfg(test)]

use crate::world::{asked, key_entry, key_entry_in, value_of};
use vault_key::keys::Level;
use vault_key::keys_of_a_device::KeyOfADevice;
use zeroize::Zeroizing;

pub const AN_ADDRESS: &str = "https://localhost:1/";
pub const LINE_OF_THE_SERVER: &str =
    "승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.";
pub const LINE_OF_ANOTHER_RUN: &str =
    "이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.";
pub const PAGE: &str = "https://shop.example.com";
pub const USER_NAME: &str = "main@shop.example.com";
pub const PASSWORD_OF_THE_LOGIN: &str = "password of 본점 5ecret";
pub const EVENT_OF_THE_TURN: &str = r#"{"event":"login-waits-for-its-turn"}"#;
pub const EVENT_OF_THE_APPROVAL: &str = r#"{"event":"login-waits-for-an-approval"}"#;
pub const LINE_WITH_THE_LOGIN: &str =
    r#"{"ok":true,"username":"main@shop.example.com","password":"password of 본점 5ecret"}"#;

pub fn answer_with_the_login_at(address: &str) -> String {
    format!(
        r#"{{"login":{{"url":"{address}","username":"{USER_NAME}","password":"{PASSWORD_OF_THE_LOGIN}"}}}}"#
    )
}

pub fn line_with_the_error(error: &str, message: &str) -> String {
    format!(r#"{{"ok":false,"error":"{error}","message":"{message}"}}"#)
}

pub fn value_from_a_device(name: &str) -> String {
    value_of(&format!("{name} from a device"))
}

pub fn key_from_a_device(name: &str, address: &str) -> KeyOfADevice {
    KeyOfADevice {
        name: name.to_owned(),
        environment: None,
        level: Level::Open,
        kind: String::from("key"),
        url: address.to_owned(),
        scheme: String::from("bearer"),
        username: None,
        password: Zeroizing::new(value_from_a_device(name)),
    }
}

pub fn asked_key_from_a_device(environment: &str, name: &str, address: &str) -> KeyOfADevice {
    KeyOfADevice {
        environment: Some(environment.to_owned()),
        level: Level::Asked,
        ..key_from_a_device(name, address)
    }
}

pub fn vault_of_the_mac(address: &str) -> Vec<String> {
    let bearer = |name: &str| key_entry(name, address, "bearer");
    vec![
        bearer("first"),
        bearer("second"),
        asked(&key_entry_in("production", "records", address)),
    ]
}

pub fn vault_of_a_device(address: &str) -> Vec<KeyOfADevice> {
    ["first", "second", "third"]
        .map(|name| key_from_a_device(name, address))
        .into_iter()
        .chain([asked_key_from_a_device("production", "records", address)])
        .collect()
}
