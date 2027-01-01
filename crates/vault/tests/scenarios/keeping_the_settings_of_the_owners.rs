#![cfg(test)]

use crate::connecting_the_commands::{bad_request, success, ANOTHER_DEVICE};
use crate::host_process::HostProcess;
use crate::mac_with_commands::{
    answered_to, connect, forget, offer_for, wrapped_for, Mac, Offer, DEVICE, KEYS, PERSON,
};
use crate::support::fields_in;
use base64::prelude::{Engine, BASE64_STANDARD};
use std::fs;
use std::os::unix::fs::MetadataExt;

const BYTES_OF_AN_IV: usize = 12;
const FEWEST_BYTES_OF_A_TEXT: usize = 16;

fn copy_with(iv: &str, ct: &str) -> String {
    format!(r#"{{"iv":"{iv}","ct":"{ct}"}}"#)
}

fn of_bytes(count: usize) -> String {
    BASE64_STANDARD.encode(vec![7; count])
}

fn copy_of_bytes(iv: usize, ct: usize) -> String {
    copy_with(&of_bytes(iv), &of_bytes(ct))
}

fn copy() -> String {
    copy_of_bytes(BYTES_OF_AN_IV, FEWEST_BYTES_OF_A_TEXT)
}

pub fn settings_for(device: &str, copy: &str) -> String {
    format!(r#"{{"type":"asking-device-settings","device":"{device}","settings":{copy}}}"#)
}

fn kept_on(mac: &Mac) -> Option<String> {
    fs::read_to_string(mac.settings_of_the_owners_file()).ok()
}

fn connected_mac_that_keeps_a_copy() -> (Mac, HostProcess, String) {
    let (mac, mut host, _keys) = Mac::connected();
    let answered = answered_to(&mut host, &settings_for(DEVICE, &copy()));
    assert_eq!(answered, success());
    let kept = kept_on(&mac).unwrap();
    (mac, host, kept)
}

#[test]
fn the_second_of_two_copies_is_kept_in_a_file_of_its_owner_alone() {
    let (mac, mut host, _first) = connected_mac_that_keeps_a_copy();
    let second = copy_of_bytes(BYTES_OF_AN_IV, 40);

    let answered = answered_to(&mut host, &settings_for(DEVICE, &second));

    assert_eq!(answered, success());
    assert_eq!(fields_in(&kept_on(&mac).unwrap()), fields_in(&second));
    let kept = fs::metadata(mac.settings_of_the_owners_file()).unwrap();
    let owner = fs::metadata(mac.world.home()).unwrap().uid();
    assert_eq!((kept.mode() & 0o777, kept.uid()), (0o600, owner));
}

#[test]
fn a_copy_that_could_not_be_used_is_refused_and_the_one_before_stays() {
    let (mac, mut host, before) = connected_mac_that_keeps_a_copy();
    let of_a_text = of_bytes(FEWEST_BYTES_OF_A_TEXT);

    for request in [
        settings_for(ANOTHER_DEVICE, &copy()),
        format!(
            r#"{{"type":"asking-device-settings","settings":{}}}"#,
            copy()
        ),
        format!(r#"{{"type":"asking-device-settings","device":"{DEVICE}"}}"#),
        settings_for(DEVICE, r#""a text""#),
        settings_for(DEVICE, &copy_of_bytes(11, FEWEST_BYTES_OF_A_TEXT)),
        settings_for(DEVICE, &copy_of_bytes(13, FEWEST_BYTES_OF_A_TEXT)),
        settings_for(DEVICE, &copy_with("no base64 at all", &of_a_text)),
        settings_for(DEVICE, &copy_of_bytes(BYTES_OF_AN_IV, 15)),
        settings_for(
            DEVICE,
            &copy_with(&of_bytes(BYTES_OF_AN_IV), "no base64 at all"),
        ),
    ] {
        assert_eq!(answered_to(&mut host, &request), bad_request(), "{request}");
        assert_eq!(kept_on(&mac).as_ref(), Some(&before), "{request}");
    }
}

#[test]
fn a_mac_without_a_connection_keeps_no_copy() {
    let mac = Mac::new();

    let answered = answered_to(&mut mac.host(), &settings_for(DEVICE, &copy()));

    assert_eq!(answered, bad_request());
    assert_eq!(kept_on(&mac), None);
}

#[test]
fn the_copy_goes_with_the_connection_that_it_came_for() {
    let (mac, mut host, before) = connected_mac_that_keeps_a_copy();

    let of_another = answered_to(&mut host, &forget(ANOTHER_DEVICE));
    let after_the_other = kept_on(&mac);
    let of_its_own = answered_to(&mut host, &forget(DEVICE));

    assert_eq!([of_another, of_its_own], [success(), success()]);
    assert_eq!(after_the_other, Some(before));
    assert_eq!(kept_on(&mac), None);
}

#[test]
fn the_copies_go_when_another_connection_takes_the_place_of_their_own() {
    let (mac, mut host, before) = connected_mac_that_keeps_a_copy();
    fs::write(mac.kept_copies_file(), "{}").unwrap();
    let keys = answered_to(&mut host, KEYS);
    let while_the_keys_wait = kept_on(&mac);
    let another = Offer {
        device: ANOTHER_DEVICE.to_owned(),
        question_key: wrapped_for(
            keys.encryption_public_key.as_ref().unwrap(),
            PERSON,
            ANOTHER_DEVICE,
        ),
        ..offer_for(&keys)
    };

    let answered = connect(&mut host, &another);

    assert_eq!(while_the_keys_wait, Some(before));
    assert_eq!(answered, success());
    assert_eq!(kept_on(&mac), None);
    assert!(!mac.kept_copies_file().exists());
}
