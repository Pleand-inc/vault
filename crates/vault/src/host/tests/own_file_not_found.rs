#![cfg(test)]

use super::support::{fields_in, HostHere};
use std::env;
use std::ffi::OsString;

const REASON_OF_A_REFUSED_PART: &str = if cfg!(unix) {
    "vault 파일의 위치를 찾지 못했습니다"
} else {
    "entity not found"
};

fn vault_file_that_is_not_there(variable: &str) -> Option<OsString> {
    (variable == "VAULT_FILE").then(|| env::temp_dir().join("no-vault-of-a-host.json").into())
}

#[test]
fn the_host_serves_the_vault_file_and_refuses_what_needs_a_part() {
    let mut host = HostHere::that_does_not_find_its_own_file(vault_file_that_is_not_there);

    let read = host.ask(r#"{"type":"read"}"#);
    let status = host.ask(r#"{"type":"asking-device-status"}"#);
    let of_the_parts = [
        r#"{"type":"asking-device-keys"}"#,
        r#"{"type":"asking-device-connect"}"#,
        r#"{"type":"asking-device-settings"}"#,
        r#"{"type":"asking-device-forget"}"#,
    ]
    .map(|request| host.ask(request));
    let login = host.ask(r#"{"type":"login-ask","page":"https://shop.example.com"}"#);
    let after_them = host.ask(r#"{"type":"read"}"#);

    assert_eq!(read["ok"], "true", "{read:?}");
    assert_eq!(read["vault"], "null", "{read:?}");
    assert_eq!(status["ok"], "true", "{status:?}");
    assert_eq!(status["installed"], "false", "{status:?}");
    for refused in of_the_parts {
        assert_eq!(refused["ok"], "false", "{refused:?}");
        assert_eq!(refused["error"], "\"asking-device\"", "{refused:?}");
        let message = &refused["message"];
        assert!(message.contains(REASON_OF_A_REFUSED_PART), "{message}");
    }
    assert_eq!(
        login,
        fields_in(
            r#"{"ok":false,"error":"failed","message":"계정을 받지 못했어요. 다시 눌러 주세요"}"#
        )
    );
    assert_eq!(after_them, read);
    assert_eq!(host.end(), []);
}
