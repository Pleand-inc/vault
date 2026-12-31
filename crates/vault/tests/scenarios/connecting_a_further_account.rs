#![cfg(test)]

use crate::connecting_the_commands::{
    bad_request, files_under, status_with, success, ANOTHER_DEVICE,
};
use crate::host_process::HostProcess;
use crate::keeping_the_settings_of_the_owners::settings_for;
use crate::mac_with_commands::{
    answered_to, forget, wrapped_for, Answered, Mac, Offer, DEVICE, KEYS, PERSON, SERVER, STATUS,
};
use crate::support::names_in;
use base64::prelude::{Engine, BASE64_STANDARD};
use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use vault_file::hexadecimal::hexadecimal_of;

const FOLDER_OF_THE_ACCOUNTS: &str = "vault-key-accounts";
const ADDRESS: &str = r#""account":"name@home.example""#;
const LOCK_OF_THE_CONNECTION: &str = ".vault-key-connection.json.lock";

struct AccountHere {
    identifier: Option<[u8; 16]>,
    server: &'static str,
    person: &'static str,
    device: &'static str,
    copy: &'static str,
}

const FIRST: AccountHere = AccountHere {
    identifier: None,
    server: SERVER,
    person: PERSON,
    device: DEVICE,
    copy: r#"{"iv":"AAAAAAAAAAAAAAAA","ct":"AAAAAAAAAAAAAAAAAAAAAA=="}"#,
};
const FURTHER: AccountHere = AccountHere {
    identifier: Some([0x8a, 0x3f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xd1]),
    server: "https://vault.home.example",
    person: "cccccccc-0000-4000-8000-000000000001",
    device: "dddddddd-0000-4000-8000-000000000001",
    copy: r#"{"iv":"BBBBBBBBBBBBBBBB","ct":"AAAAAAAAAAAAAAAAAAAAAA=="}"#,
};
const ANOTHER_FURTHER: AccountHere = AccountHere {
    identifier: Some([0x0b, 0x7c, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xd1]),
    server: "https://vault.club.example",
    person: "cccccccc-0000-4000-8000-000000000002",
    device: "dddddddd-0000-4000-8000-000000000002",
    copy: r#"{"iv":"CCCCCCCCCCCCCCCC","ct":"AAAAAAAAAAAAAAAAAAAAAA=="}"#,
};

fn with(request: &str, field: &str) -> String {
    request.replacen('{', &format!("{{{field},"), 1)
}

impl AccountHere {
    fn about_it(&self, request: &str) -> String {
        self.identifier.map_or_else(
            || request.to_owned(),
            |identifier| {
                let further_vault = BASE64_STANDARD.encode(identifier);
                with(request, &format!(r#""furtherVault":"{further_vault}""#))
            },
        )
    }

    fn folder(&self, mac: &Mac) -> PathBuf {
        let folder = mac.folder_of_the_settings();
        self.identifier.map_or_else(
            || folder.clone(),
            |identifier| {
                folder
                    .join(FOLDER_OF_THE_ACCOUNTS)
                    .join(hexadecimal_of(&identifier))
            },
        )
    }

    fn connection_and_copy(&self, mac: &Mac) -> [Option<Vec<u8>>; 2] {
        [
            "vault-key-connection.json",
            "vault-key-settings-of-the-owners.json",
        ]
        .map(|name| fs::read(self.folder(mac).join(name)).ok())
    }

    fn offer_without_an_address(&self, keys: &Answered) -> String {
        let encryption = keys.encryption_public_key.as_ref().unwrap();
        let offer = Offer {
            kind: "asking-device-connect",
            server: self.server.to_owned(),
            person: self.person.to_owned(),
            device: self.device.to_owned(),
            question_key: wrapped_for(encryption, self.person, self.device),
        };
        self.about_it(&serde_json::to_string(&offer).unwrap())
    }

    fn offer(&self, keys: &Answered) -> String {
        let offer = self.offer_without_an_address(keys);
        if self.identifier.is_some() {
            return with(&offer, ADDRESS);
        }
        offer
    }

    fn keys_that_wait(&self, host: &mut HostProcess) -> Answered {
        answered_to(host, &self.about_it(KEYS))
    }

    fn connects(&self, host: &mut HostProcess) {
        let keys = self.keys_that_wait(host);
        assert_eq!(answered_to(host, &self.offer(&keys)), success());
    }

    fn settings(&self) -> String {
        self.about_it(&settings_for(self.device, self.copy))
    }

    fn connects_and_gets_its_settings(&self, host: &mut HostProcess) {
        self.connects(host);
        assert_eq!(answered_to(host, &self.settings()), success());
    }

    fn status(&self) -> Answered {
        status_with([Some(self.server), Some(self.person), Some(self.device)])
    }
}

fn mac_of_two_accounts() -> (Mac, HostProcess) {
    let mac = Mac::new();
    let mut host = mac.host();
    FIRST.connects_and_gets_its_settings(&mut host);
    FURTHER.connects_and_gets_its_settings(&mut host);
    (mac, host)
}

#[test]
fn the_connection_of_a_further_account_changes_none_of_the_first_and_each_status_tells_its_own() {
    let mac = Mac::new();
    let mut host = mac.host();
    FIRST.connects_and_gets_its_settings(&mut host);
    let before = FIRST.connection_and_copy(&mac);

    FURTHER.connects(&mut host);

    let statuses = [
        STATUS.to_owned(),
        with(STATUS, r#""furtherVault":null"#),
        FURTHER.about_it(STATUS),
    ]
    .map(|request| answered_to(&mut host, &request));
    assert_eq!(statuses, [FIRST.status(), FIRST.status(), FURTHER.status()]);
    assert_eq!(FIRST.connection_and_copy(&mac), before);
}

#[test]
fn a_new_connection_of_the_first_account_changes_none_of_a_further_one() {
    let (mac, mut host) = mac_of_two_accounts();
    let before = FURTHER.connection_and_copy(&mac);

    AccountHere {
        device: ANOTHER_DEVICE,
        ..FIRST
    }
    .connects(&mut host);

    assert_eq!(FURTHER.connection_and_copy(&mac), before);
}

#[test]
fn keys_wait_for_two_accounts_at_one_time() {
    let mac = Mac::new();
    let mut host = mac.host();
    let of_the_first = FIRST.keys_that_wait(&mut host);
    let of_the_further = FURTHER.keys_that_wait(&mut host);

    let answers = [FIRST.offer(&of_the_first), FURTHER.offer(&of_the_further)]
        .map(|offer| answered_to(&mut host, &offer));

    assert_eq!(answers, [success(), success()]);
}

#[test]
fn the_settings_of_a_further_account_are_taken_for_its_own_device_and_leave_those_of_the_first() {
    let mac = Mac::new();
    let mut host = mac.host();
    FIRST.connects_and_gets_its_settings(&mut host);
    FURTHER.connects(&mut host);
    let before = FIRST.connection_and_copy(&mac);

    let for_the_first_device = FURTHER.about_it(&settings_for(FIRST.device, FURTHER.copy));
    assert_eq!(answered_to(&mut host, &for_the_first_device), bad_request());
    assert_eq!(FURTHER.connection_and_copy(&mac)[1], None);
    assert_eq!(answered_to(&mut host, &FURTHER.settings()), success());

    assert_eq!(FIRST.connection_and_copy(&mac), before);
}

#[test]
fn the_settings_of_the_first_account_leave_those_of_a_further_one() {
    let mac = Mac::new();
    let mut host = mac.host();
    FIRST.connects(&mut host);
    FURTHER.connects_and_gets_its_settings(&mut host);
    let before = FURTHER.connection_and_copy(&mac);

    for request in [
        FIRST.settings(),
        with(&FIRST.settings(), r#""furtherVault":null"#),
    ] {
        assert_eq!(answered_to(&mut host, &request), success(), "{request}");
        assert_eq!(FURTHER.connection_and_copy(&mac), before, "{request}");
    }
}

#[test]
fn an_end_takes_away_the_connection_and_the_copy_of_its_account_alone() {
    for (request, are_left) in [
        (FURTHER.about_it(&forget(FURTHER.device)), [true, false]),
        (forget(FURTHER.device), [true, true]),
        (forget(FIRST.device), [false, true]),
    ] {
        let (mac, mut host) = mac_of_two_accounts();
        let before = [FIRST, FURTHER].map(|account| account.connection_and_copy(&mac));

        assert_eq!(answered_to(&mut host, &request), success(), "{request}");

        for ((account, before), is_left) in [FIRST, FURTHER].iter().zip(before).zip(are_left) {
            let expected = if is_left { before } else { [None, None] };
            assert_eq!(account.connection_and_copy(&mac), expected, "{request}");
        }
    }
}

#[test]
fn the_end_of_one_of_two_further_accounts_leaves_the_two_others() {
    let (_mac, mut host) = mac_of_two_accounts();
    ANOTHER_FURTHER.connects(&mut host);

    let ended = answered_to(&mut host, &FURTHER.about_it(&forget(FURTHER.device)));

    let statuses = [FIRST, FURTHER, ANOTHER_FURTHER]
        .map(|account| answered_to(&mut host, &account.about_it(STATUS)));
    assert_eq!(ended, success());
    assert_eq!(
        statuses,
        [
            FIRST.status(),
            status_with([None; 3]),
            ANOTHER_FURTHER.status()
        ]
    );
}

#[test]
fn a_further_account_is_connected_on_a_mac_without_a_file_of_it() {
    let mac = Mac::new();
    assert_eq!(files_under(&mac.world.home()), Vec::<PathBuf>::new());
    let mut host = mac.host();

    FURTHER.connects(&mut host);

    let status = answered_to(&mut host, &FURTHER.about_it(STATUS));
    assert_eq!(status, FURTHER.status());
}

fn files_with_their_bytes(folder: &Path) -> Vec<(PathBuf, Vec<u8>)> {
    let mut files: Vec<_> = files_under(folder)
        .into_iter()
        .map(|file| (file.clone(), fs::read(file).unwrap()))
        .collect();
    files.sort();
    files
}

#[test]
fn what_is_no_identifier_is_refused_in_each_message_and_makes_no_file() {
    let mac = Mac::new();
    let mut host = mac.host();
    FIRST.connects_and_gets_its_settings(&mut host);
    let keys = FIRST.keys_that_wait(&mut host);
    let before = files_with_their_bytes(&mac.folder_of_the_settings());

    for no_identifier in [
        String::new(),
        BASE64_STANDARD.encode([7; 15]),
        String::from("no base64 at all"),
    ] {
        for request in [
            STATUS.to_owned(),
            KEYS.to_owned(),
            with(&FIRST.offer(&keys), ADDRESS),
            FIRST.settings(),
            forget(FIRST.device),
        ] {
            let request = with(&request, &format!(r#""furtherVault":"{no_identifier}""#));
            assert_eq!(answered_to(&mut host, &request), bad_request(), "{request}");
        }
    }

    assert_eq!(
        files_with_their_bytes(&mac.folder_of_the_settings()),
        before
    );
    assert!(!mac
        .folder_of_the_settings()
        .join(FOLDER_OF_THE_ACCOUNTS)
        .exists());
}

#[test]
fn what_is_no_address_of_a_person_is_refused_and_the_connection_before_stays() {
    let mac = Mac::new();
    let mut host = mac.host();
    FURTHER.connects(&mut host);
    let before = FURTHER.connection_and_copy(&mac);
    let keys = FURTHER.keys_that_wait(&mut host);
    let without_an_address = FURTHER.offer_without_an_address(&keys);
    let refused = [
        "null",
        "7",
        r#""""#,
        r#""name""#,
        r#""@home.example""#,
        r#""name@""#,
        r#""name@home@example""#,
        r#""na me@home.example""#,
        r#""name@home.example\n""#,
        r#""name@home.example\u001b""#,
    ]
    .map(|account| with(&without_an_address, &format!(r#""account":{account}"#)));

    for request in [&without_an_address].into_iter().chain(&refused) {
        assert_eq!(answered_to(&mut host, request), bad_request(), "{request}");
        assert_eq!(FURTHER.connection_and_copy(&mac), before, "{request}");
    }

    let with_an_address = with(&without_an_address, ADDRESS);
    assert_eq!(answered_to(&mut host, &with_an_address), success());
}

#[test]
fn the_connection_of_the_first_account_keeps_no_address() {
    let mac = Mac::new();
    let mut host = mac.host();
    let keys = FIRST.keys_that_wait(&mut host);

    let offer = with(&FIRST.offer(&keys), r#""account":"name@company.example""#);

    assert_eq!(answered_to(&mut host, &offer), success());
    let kept = String::from_utf8(mac.bytes_of_the_connection()).unwrap();
    assert!(!kept.contains("name@company.example"), "{kept}");
}

fn mode_of(path: &Path) -> u32 {
    fs::metadata(path).unwrap().mode() & 0o777
}

fn assert_it_holds_alone(mac: &Mac, names: &[&str]) {
    let folder = FURTHER.folder(mac);
    let of_the_accounts = mac.folder_of_the_settings().join(FOLDER_OF_THE_ACCOUNTS);
    assert_eq!(names_in(&folder), names);
    for name in names {
        assert_eq!(mode_of(&folder.join(name)), 0o600, "{name}");
    }
    assert_eq!(
        [&folder, &of_the_accounts].map(|path| mode_of(path)),
        [0o700; 2]
    );
    assert_eq!(names_in(&of_the_accounts).len(), 1);
    assert_eq!(
        names_in(&mac.folder_of_the_settings()),
        [FOLDER_OF_THE_ACCOUNTS]
    );
}

#[test]
fn the_files_of_a_further_account_stand_in_a_folder_of_their_own_under_the_names_of_the_first() {
    let mac = Mac::new();
    let mut host = mac.host();

    FURTHER.keys_that_wait(&mut host);
    assert_it_holds_alone(
        &mac,
        &[LOCK_OF_THE_CONNECTION, "vault-key-waiting-keys.json"],
    );

    FURTHER.connects_and_gets_its_settings(&mut host);
    assert_it_holds_alone(
        &mac,
        &[
            LOCK_OF_THE_CONNECTION,
            "vault-key-connection.json",
            "vault-key-settings-of-the-owners.json",
        ],
    );
}
