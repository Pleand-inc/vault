#![cfg(test)]

use crate::asking_device::asking_device;
use crate::device_that_answers::AN_ADDRESS;
use crate::mac_of_two_accounts::IDENTIFIER;
use crate::mac_that_follows::{
    keys_of_two_owners, of_the_type, settings_of, settings_of_a_person, MacThatFollows, OfAnOwner,
};
use crate::support::{key_entry, no_service, parts_in, World};
use std::fs;
use std::thread;
use vault_key::agent;
use vault_key::hold::opened_by;
use vault_key::vault_file::VaultKey;

const KEYS_FROM_8_FOR_THE_TIMES_OF_THE_START: [&str; 2] = [
    "키가 16:00 까지 열려 있습니다.",
    "중요한 키는 08:15 까지 열려 있습니다.",
];

fn each_way_of_opening(mac: &MacThatFollows, tells: impl Fn(&[String])) {
    mac.takes_a_code();
    tells(&mac.words());
    mac.locks_its_keys();
    mac.asks_for_a_presence_for("first");
    tells(&mac.words());
    mac.locks_its_keys();
}

#[test]
fn an_earlier_copy_that_is_put_back_counts() {
    let mac = MacThatFollows::new();
    mac.write_the_copy(&mac.copy_of(&settings_of_a_person(&OfAnOwner::with_usual(30, "day"))));
    let copy = mac.file_of_the_copy();
    let earlier = fs::read(&copy).unwrap();
    mac.person_follows(&OfAnOwner::with_usual(1, "hour"));
    fs::write(copy, earlier).unwrap();

    mac.takes_a_code();

    mac.is_after_days(29);
    mac.asks_nobody_for(&["first"]);
}

#[test]
fn the_end_of_a_connection_takes_its_copy_along_and_an_open_key_keeps_its_end() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_usual(30, "day"));
    mac.takes_a_code();
    let places = mac.world().places().of_the_first_account;
    mac.reaches_its_server();
    mac.mac.server.with(|kept| kept.device_is_ended = true);

    mac.is_after_days(29);
    mac.needs_a_new_code_for("panel");

    assert!(!places.connection_file.exists());
    assert!(!places.settings_of_the_owners_file.exists());
    mac.asks_nobody_for(&["first"]);
    mac.is_after_days(31);
    mac.asks_for_a_presence_for("first");
}

#[test]
fn a_presence_for_an_asked_key_follows_the_copy_that_the_mac_holds_then() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_important(1, "hour"));
    mac.asks_for_a_presence_for("first");
    mac.asks_for_a_presence_for("panel");
    mac.person_follows(&OfAnOwner::with_important(5, "minute"));
    mac.asks_for_a_presence_for("board");

    mac.is_after(6);

    mac.asks_nobody_for(&["panel"]);
    mac.asks_for_a_presence_for("board");
}

#[test]
fn each_opening_follows_the_copy_that_the_mac_holds_then() {
    let mac = MacThatFollows::new();
    each_way_of_opening(&mac, |words| {
        assert_eq!(words[0], "키가 16:00 까지 열려 있습니다.");
    });

    mac.follows(
        &OfAnOwner::with_usual(1, "hour"),
        &OfAnOwner::with_usual(2, "hour"),
    );

    each_way_of_opening(&mac, |words| {
        assert_eq!(
            words[..2],
            [
                "first, meter 키가 09:00 까지 열려 있습니다.",
                "ledger 키가 10:00 까지 열려 있습니다."
            ]
        );
    });
}

#[test]
fn a_code_on_a_mac_without_a_copy_opens_the_usual_keys_for_8_hours_and_the_asked_ones_for_15_minutes(
) {
    let mac = MacThatFollows::new();
    mac.takes_a_code();

    mac.is_after(14);
    mac.asks_nobody_for(&["first"]);
    mac.asks_nobody_for(&["panel"]);
    mac.is_after(479);
    mac.asks_nobody_for(&["first"]);
    mac.needs_a_new_code_for("panel");
}

#[test]
fn a_copy_that_does_not_open_to_settings_leaves_those_of_the_start() {
    let mac = MacThatFollows::new();
    let month = OfAnOwner::with_usual(30, "day");
    let settings = settings_of_a_person(&month);
    let vault = mac.world().id.clone();
    let device = asking_device().device;
    let copy = mac.copy_of(&settings);
    let changed = copy.replacen(r#""ct":""#, r#""ct":"AAAA"#, 1);

    for copy in [
        changed,
        mac.copy_bound_to((&vault, "another-asking-device"), &settings),
        mac.copy_bound_to(("another-vault", &device), &settings),
        settings,
        mac.copy_of(&settings_of(&month, &OfAnOwner::with_usual(0, "hour"))),
    ] {
        mac.write_the_copy(&copy);
        mac.takes_a_code();
        assert_eq!(
            mac.words(),
            KEYS_FROM_8_FOR_THE_TIMES_OF_THE_START,
            "{copy}"
        );
        mac.locks_its_keys();
    }
}

#[test]
fn a_company_that_the_copy_does_not_name_has_the_settings_of_the_start() {
    let mac = MacThatFollows::new();
    mac.follows_the_settings(&settings_of_a_person(&OfAnOwner::with_usual(30, "day")));

    mac.takes_a_code();

    assert_eq!(
        mac.words()[..2],
        [
            "ledger 키가 16:00 까지 열려 있습니다.",
            "first, meter 키가 2027-02-14 08:00 까지 열려 있습니다."
        ]
    );
}

fn is_connected_to_a_further_account_with_an_hour(mac: &MacThatFollows) {
    let further = mac.mac.is_connected_to(IDENTIFIER);
    let an_hour = settings_of_a_person(&OfAnOwner::with_usual(1, "hour"));
    let copy = mac.copy_bound_to((&mac.world().id, &further.device), &an_hour);
    fs::write(further.places.settings_of_the_owners_file, copy).unwrap();
}

#[test]
fn the_keys_of_the_first_file_follow_no_copy_beside_a_further_connection_alone() {
    let mac = MacThatFollows::new();
    is_connected_to_a_further_account_with_an_hour(&mac);
    mac.mac.forgets_the_first_account();
    mac.world().write_the_settings(r#"{"keyMinutes":120}"#);

    mac.takes_a_code();

    assert_eq!(mac.words()[0], "키가 10:00 까지 열려 있습니다.");
}

#[test]
fn the_keys_of_the_first_file_follow_the_copy_of_the_first_account_beside_a_further_one() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(30, "day"));
    is_connected_to_a_further_account_with_an_hour(&mac);

    mac.takes_a_code();

    assert_eq!(mac.words()[0], "키가 2027-02-14 08:00 까지 열려 있습니다.");
}

#[test]
fn the_keys_of_another_file_of_the_vault_follow_the_settings_of_the_start() {
    let mac = MacThatFollows::new();
    mac.both_follow(&OfAnOwner::with_usual(30, "day"));
    let another = World::with_keys(&keys_of_two_owners(AN_ADDRESS));
    let mut parts = parts_in(mac.world().folder.clone(), no_service());
    parts.places.vault_file = another.places().vault_file;
    let key = VaultKey::from_bytes(&another.vault_key).unwrap();

    let open = opened_by(&key, &parts).unwrap();

    let listener = agent::listener_at(&parts.places.socket).unwrap().unwrap();
    let words = thread::scope(|process| {
        process.spawn(|| agent::hold(&listener, open, &parts).unwrap());
        let words = mac.words();
        mac.mac.lock();
        words
    });
    assert_eq!(words, KEYS_FROM_8_FOR_THE_TIMES_OF_THE_START);
}

#[test]
fn four_of_the_six_types_are_important_from_the_start() {
    let types = [
        ("mail", "sending-and-malls"),
        ("people", "customer-data"),
        ("server", "server-secrets"),
        ("wiki", "team-internal"),
    ]
    .map(|(name, word)| of_the_type(word, &key_entry(name, AN_ADDRESS, "bearer")));
    let mac =
        MacThatFollows::with_the_keys(&[&keys_of_two_owners(AN_ADDRESS)[..], &types].concat());
    mac.asks_for_a_presence_for("first");

    for important in ["panel", "mail", "people", "server"] {
        mac.asks_for_a_presence_for(important);
    }
    for usual in ["meter", "wiki"] {
        mac.asks_nobody_for(&[usual]);
    }
}

#[test]
fn the_minutes_of_the_settings_file_change_the_time_of_no_key() {
    for minutes in [
        r#"{"keyMinutes":1440,"askedMinutes":480}"#,
        r#"{"keyMinutes":5,"askedMinutes":1}"#,
    ] {
        let mac = MacThatFollows::new();
        mac.world().write_the_settings(minutes);

        mac.takes_a_code();
        assert_eq!(mac.words(), KEYS_FROM_8_FOR_THE_TIMES_OF_THE_START);
        mac.locks_its_keys();

        mac.asks_for_a_presence_for("panel");
        assert_eq!(
            mac.words(),
            [
                "키가 16:00 까지 열려 있습니다.",
                "panel 키가 08:15 까지 열려 있습니다."
            ]
        );
    }
}

#[test]
fn minutes_outside_their_range_open_no_key() {
    for (minutes, words) in [
        (r#"{"keyMinutes":0}"#, ["keyMinutes", "1 에서 1440"]),
        (r#"{"askedMinutes":481}"#, ["askedMinutes", "1 에서 480"]),
    ] {
        let mac = MacThatFollows::new();
        mac.world().write_the_settings(minutes);
        let key = VaultKey::from_bytes(&mac.world().vault_key).unwrap();
        let parts = parts_in(mac.world().folder.clone(), no_service());

        let of_a_run = mac.mac.starts(&["first"]).ended().status.unwrap_err();
        let of_a_code = opened_by(&key, &parts).map(drop).unwrap_err().to_string();

        for word in words {
            assert!(of_a_run.contains(word), "{of_a_run}");
            assert!(of_a_code.contains(word), "{of_a_code}");
        }
        assert_eq!(mac.world().prompts(), Vec::<String>::new());
    }
}

#[test]
fn the_types_that_are_important_are_those_of_the_owner_of_the_key() {
    let mac = MacThatFollows::new();
    mac.person_follows(&OfAnOwner::with_types(&["usage-fees"]));
    mac.asks_for_a_presence_for("first");

    mac.asks_for_a_presence_for("meter");
    mac.asks_for_a_presence_for("site");
    mac.asks_nobody_for(&["panel"]);
}

#[test]
fn a_type_that_became_important_while_the_keys_are_open_counts_from_the_next_opening() {
    let mac = MacThatFollows::new();
    mac.takes_a_code();
    mac.person_follows(&OfAnOwner::with_types(&[
        "service-management",
        "usage-fees",
    ]));

    mac.is_after(20);
    mac.asks_nobody_for(&["meter"]);
    mac.locks_its_keys();
    mac.asks_for_a_presence_for("first");
    mac.asks_for_a_presence_for("meter");
}

#[test]
fn a_presence_for_a_usual_key_that_ended_follows_the_types_that_the_copy_holds_then() {
    let mac = MacThatFollows::new();
    let company = OfAnOwner::with_usual(1, "hour");
    mac.company_follows(&company);
    mac.asks_for_a_presence_for("first");
    mac.follows(
        &OfAnOwner::with_types(&["service-management", "usage-fees"]),
        &company,
    );

    mac.is_after(120);

    mac.asks_nobody_for(&["meter"]);
    mac.asks_for_a_presence_for("ledger");
    mac.asks_for_a_presence_for("meter");
}
