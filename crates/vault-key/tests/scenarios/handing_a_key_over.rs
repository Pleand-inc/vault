#![cfg(test)]

use crate::file_of_the_added_keys::{labels_in, value_that_opens_in};
use crate::mac_of_two_accounts::given;
use crate::mac_with_added_keys::{a_value, bearer, of_the};
use crate::offers_of_a_mac::THE_VALUE;
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_key::ok;
use crate::server_of_the_tests::{Doing, Kept};
use crate::support::{names_in, names_of, Recorded, Reply, Service};
use std::fs::{self, Permissions};
use std::mem;
use std::os::unix::fs::PermissionsExt;
use std::time::Duration;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::record::{ActOnAnAddedKey, By, LineOfAnAddedKey};

const LINE_OF_THE_HAND_OVER: &str =
    "records 키는 이제 금고에 있습니다. 이 Mac 에 넣어 둔 것은 뺐습니다.";
const ANOTHER_PERMISSION: &str = "bbbbbbbb-0000-4000-8000-000000000000";
const TIME_OF_A_SLOW_ANSWER: Duration = Duration::from_millis(600);

type Change = fn(KeyOfADevice) -> KeyOfADevice;

fn mac_with_records(service: &Service) -> ConnectedMac {
    let mac = ConnectedMac::for_the(service);
    mac.offers("records");
    mac.is_ten_minutes_later();
    mac
}

impl ConnectedMac {
    fn labels_of_the_added_keys(&self) -> Vec<String> {
        labels_in(&self.world.places().added_keys_file)
    }

    fn holds_no_added_key(&self) {
        assert_eq!(self.labels_of_the_added_keys(), Vec::<String>::new());
    }

    fn is_twenty_minutes_after_the_add(&self) {
        self.world.set_minutes_after_the_start(20);
    }

    fn lines_of_the_added_keys(&self) -> Vec<LineOfAnAddedKey> {
        self.world
            .lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }
}

fn keeps_the_added_key_beside(permission: impl FnOnce(&mut Kept) + Send + 'static) {
    let service = ok();
    let mac = mac_with_records(&service);
    mac.server.with(permission);

    mac.serves("records", (THE_VALUE, &service));

    assert_eq!(mac.labels_of_the_added_keys(), ["records"]);
    assert!(!mac.waits("records"));
}

fn is_of_the_permissions(target: &str) -> bool {
    target.ends_with("/allowed-keys")
}

fn is_of_a_copy(target: &str) -> bool {
    target.contains("/allowed-keys/")
}

#[test]
fn a_run_takes_away_the_key_that_the_vault_took_and_uses_that_of_the_vault() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let records = of_the("staging", bearer("records", &mac.address_of_the_keys));
    mac.adds_for_the_vault(&records, THE_VALUE);
    mac.server.takes_the_offer();
    mac.is_ten_minutes_later();

    let lines = mac.serves_the(names_in("staging", &["records"]), (THE_VALUE, &service));

    assert_eq!(
        lines,
        ["records (staging) 키는 이제 금고에 있습니다. 이 Mac 에 넣어 둔 것은 뺐습니다."]
    );
    mac.holds_no_added_key();
    assert_eq!(mac.keys_of_the_last_line(), [given("records", By::Allowed)]);
    let of_the_hand_over = mac.lines_of_the_added_keys().pop().unwrap();
    assert_eq!(of_the_hand_over.id.len(), 16);
    assert_eq!(
        of_the_hand_over,
        LineOfAnAddedKey {
            id: of_the_hand_over.id.clone(),
            time: mac.world.first_lines().pop().unwrap().time,
            act: ActOnAnAddedKey::HandOver,
            name: String::from("records"),
            environment: Some(String::from("staging")),
            scheme: String::from("bearer"),
            program: None,
        }
    );
    let acts: Vec<bool> = mac
        .world
        .lines_of_the_record()
        .iter()
        .map(|line| line.contains(r#""act":"hand-over""#))
        .collect();
    assert_eq!(acts, [false, true, false, false]);
    mac.asked_nobody();
}

#[test]
fn a_run_takes_the_value_that_was_changed_in_the_vault() {
    let service = ok();
    let mac = mac_with_records(&service);
    mac.server.with(|kept| {
        kept.allow_the_last_offer_as(|key| KeyOfADevice {
            password: String::from("changed-value").into(),
            ..key
        });
    });

    mac.serves("records", ("changed-value", &service));

    mac.holds_no_added_key();
}

#[test]
fn a_run_with_one_variable_takes_away_the_value_that_the_vault_took() {
    let mac = ConnectedMac::new();
    mac.adds_for_the_vault(&a_value("database"), THE_VALUE);
    mac.server.with(|kept| {
        kept.allow_the_last_offer_as(|key| KeyOfADevice {
            password: String::from("changed-value").into(),
            ..key
        });
    });
    mac.is_ten_minutes_later();

    let ended = mac.gives(names_of(&["database"]));

    assert_eq!(
        ended.lines,
        ["database 키는 이제 금고에 있습니다. 이 Mac 에 넣어 둔 것은 뺐습니다."]
    );
    ended.gave("changed-value");
    mac.holds_no_added_key();
    mac.asked_nobody();
}

#[test]
fn a_run_takes_away_a_key_that_the_vault_held_and_allowed_before() {
    let service = ok();
    let mac = mac_with_records(&service);
    let held = KeyOfADevice {
        password: String::from(THE_VALUE).into(),
        ..mac.key_that_is_allowed("records")
    };
    mac.server.allow(held);
    mac.server.with(Kept::end_each_offer);

    mac.serves("records", (THE_VALUE, &service));

    mac.holds_no_added_key();
}

#[test]
fn a_run_with_one_variable_takes_away_a_value_that_the_vault_held_and_allowed_before() {
    let mac = ConnectedMac::with_the_database();
    mac.adds_for_the_vault(&a_value("database"), "the-address");
    mac.server.with(Kept::end_each_offer);
    mac.is_ten_minutes_later();

    mac.gives(names_of(&["database"])).gave("the-address");

    mac.holds_no_added_key();
}

#[test]
fn an_add_takes_away_the_key_that_the_vault_took() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.server.takes_the_offer();
    mac.is_ten_minutes_later();

    let ended = mac.offers("other");

    assert_eq!(ended.news, [LINE_OF_THE_HAND_OVER]);
    assert_eq!(mac.labels_of_the_added_keys(), ["other"]);
}

#[test]
fn a_value_that_is_added_while_a_run_asks_stays() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.server.takes_the_offer();
    mac.is_ten_minutes_later();
    mac.server.does(|request: &Recorded| {
        if is_of_the_permissions(&request.target) {
            Doing::AnsweredAfter(TIME_OF_A_SLOW_ANSWER)
        } else {
            Doing::AsAlways
        }
    });

    let run = mac.starts(&["records"]);
    crate::support::when(|| mac.server.looks_for_permissions() == 1);
    let records = bearer("records", &mac.address_of_the_keys);
    mac.adds_for_the_vault(&records, "second-value");
    run.ended().succeeded();

    let file = mac.world.places().added_keys_file;
    assert_eq!(
        value_that_opens_in(&file, &mac.screen.presence(), ("records", None)).as_deref(),
        Some("second-value")
    );
}

#[test]
fn a_run_without_a_network_uses_the_copy_that_was_kept_at_the_hand_over() {
    let service = ok();
    let mac = mac_with_records(&service);
    mac.server.takes_the_offer();
    mac.adds_the_key(&bearer("other", &mac.address_of_the_keys), "another");
    assert_eq!(mac.runs("other"), [LINE_OF_THE_HAND_OVER]);
    mac.server.answers_nothing();
    mac.world.set_minutes_after_the_start(70);

    mac.serves("records", (THE_VALUE, &service));

    mac.asked_nobody();
}

#[test]
fn a_key_stays_when_its_hand_over_cannot_be_recorded() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.server.takes_the_offer();
    mac.is_ten_minutes_later();
    let record = mac.world.places().record_file;
    fs::set_permissions(&record, Permissions::from_mode(0o400)).unwrap();

    let ended = mac.starts(&["records"]).ended();

    assert!(ended.status.is_err());
    assert!(!ended.started.exists());
    assert!(mac.waits("records"));
}

#[test]
fn a_key_whose_offer_ended_without_a_permission_waits_no_longer() {
    let service = ok();
    let mac = mac_with_records(&service);
    let before = mac.server.requests_for_offers().len();
    mac.server.with(Kept::end_each_offer);

    assert_eq!(
        mac.serves("records", (THE_VALUE, &service)),
        Vec::<String>::new()
    );
    mac.is_twenty_minutes_after_the_add();
    mac.serves("records", (THE_VALUE, &service));

    assert!(!mac.waits("records"));
    assert_eq!(mac.server.requests_for_offers().len(), before + 1);
    mac.asked_nobody();
}

#[test]
fn a_key_that_waits_no_longer_stays_when_the_vault_allows_one_of_its_name_later() {
    let service = ok();
    let mac = mac_with_records(&service);
    mac.server.with(Kept::end_each_offer);
    mac.runs("records");
    mac.may_use("records");
    mac.is_twenty_minutes_after_the_add();

    mac.serves("records", (THE_VALUE, &service));
}

#[test]
fn a_copy_of_another_name_or_environment_takes_nothing_away() {
    let changes: [Change; 2] = [
        |key| KeyOfADevice {
            name: String::from("another"),
            ..key
        },
        |key| KeyOfADevice {
            environment: Some(String::from("staging")),
            ..key
        },
    ];
    for change in changes {
        keeps_the_added_key_beside(move |kept| kept.allow_the_last_offer_as(change));
    }
}

#[test]
fn a_copy_of_another_permission_that_is_not_the_same_key_takes_nothing_away() {
    let changes: [Change; 4] = [
        |key| KeyOfADevice {
            scheme: String::from("basic"),
            ..key
        },
        |key| KeyOfADevice {
            url: String::from("https://localhost:2/"),
            ..key
        },
        |key| KeyOfADevice {
            username: Some(String::from("AKIDEXAMPLE")),
            ..key
        },
        |key| KeyOfADevice {
            password: String::from("another-value").into(),
            ..key
        },
    ];
    for change in changes {
        keeps_the_added_key_beside(move |kept| {
            kept.allow_the_last_offer_under(ANOTHER_PERMISSION, change);
        });
    }
}

#[test]
fn a_copy_that_does_not_open_takes_nothing_away() {
    let service = ok();
    let mac = mac_with_records(&service);
    mac.server.with(|kept| {
        kept.allow_the_last_offer_as(|key| key);
        let permission = kept.allowed.last_mut().unwrap();
        *permission.sealed_key.last_mut().unwrap() ^= 1;
    });

    mac.serves("records", (THE_VALUE, &service));

    assert_eq!(mac.labels_of_the_added_keys(), ["records"]);
}

#[test]
fn a_key_waits_on_while_the_server_is_away_for_its_permission() {
    for is_asked in [is_of_the_permissions, is_of_a_copy] {
        let service = ok();
        let mac = ConnectedMac::for_the(&service);
        let held = KeyOfADevice {
            password: String::from(THE_VALUE).into(),
            ..mac.key_that_is_allowed("records")
        };
        mac.server.allow(held);
        mac.runs("records");
        mac.offers("records");
        mac.server.with(Kept::end_each_offer);
        mac.is_ten_minutes_later();
        mac.server.answers_with_503(is_asked);

        mac.serves("records", (THE_VALUE, &service));
        assert!(mac.waits("records"));
        mac.server.answers_again();
        mac.is_twenty_minutes_after_the_add();
        let lines = mac.serves("records", (THE_VALUE, &service));

        assert_eq!(lines, [LINE_OF_THE_HAND_OVER]);
        mac.holds_no_added_key();
    }
}

#[test]
fn a_device_that_ended_at_the_look_for_the_permission_is_told_once() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.is_ten_minutes_later();
    mac.server.with(|kept| {
        kept.end_each_offer();
        let mut is_the_first = true;
        kept.does_from_now_on(move |_request| {
            if mem::take(&mut is_the_first) {
                Doing::AsAlways
            } else {
                Doing::Instead(Reply::of(
                    401,
                    r#"{"reason":"not-recognized","time":1800000600}"#,
                ))
            }
        });
    });

    let lines = mac.runs("records");

    assert_eq!(lines.len(), 1, "{lines:?}");
    assert!(!mac.is_connected());
    assert!(!mac.waits("records"));
}
