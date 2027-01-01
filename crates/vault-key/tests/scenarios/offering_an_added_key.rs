#![cfg(test)]

use crate::asking_device::{asking_device, connect_the_commands};
use crate::file_of_the_added_keys::{labels_in, value_that_opens_in};
use crate::mac_of_two_accounts::{
    mac_of_a_further_account_alone, mac_of_two_accounts, LOWER_IDENTIFIER,
};
use crate::mac_with_added_keys::{a_value, bearer, key_of, of_the, until};
use crate::offers_of_a_mac::{is_about_an_offer, EndedAct, THE_VALUE};
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_key::ok;
use crate::server_of_the_tests::Doing;
use crate::support::{names_in, names_of, Recorded, Reply};
use base64::engine::general_purpose::{STANDARD, STANDARD_NO_PAD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::Deserialize;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use std::time::{Duration, Instant};
use vault_key::added_keys::Fields;

const MOST_TIME_OF_AN_ADD: Duration = Duration::from_secs(20);

#[derive(Deserialize)]
struct FileOfAnEarlierVault {
    keys: Vec<KeyOfAnEarlierVault>,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct KeyOfAnEarlierVault {
    name: String,
    environment: Option<String>,
    scheme: String,
    address: Option<String>,
    added: String,
}

impl ConnectedMac {
    fn records(&self) -> Fields {
        bearer("records", &self.address_of_the_keys)
    }

    fn got_the_offers_of(&self, names: &[&str]) {
        let asked: Vec<String> = names
            .iter()
            .map(|name| format!("PUT {}", self.offer_of(name)))
            .collect();
        assert_eq!(self.server.requests_for_offers(), asked);
    }

    fn holds_two_that_wait(&self) {
        self.offers("first");
        self.offers("second");
        self.is_ten_minutes_later();
    }
}

fn says_that_it_waits(ended: &EndedAct) {
    assert!(ended.line.contains("아직 보내지 못했습니다"), "{ended:?}");
    assert_eq!(ended.news, Vec::<String>::new());
}

fn is_a_uuid_in_lower_case(id: &str) -> bool {
    let lengths: Vec<usize> = id.split('-').map(str::len).collect();
    lengths == [8, 4, 4, 4, 12]
        && id
            .chars()
            .all(|sign| sign == '-' || matches!(sign, '0'..='9' | 'a'..='f'))
}

#[test]
fn a_key_that_is_added_waits_for_the_vault_and_serves_runs_meanwhile() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);

    let ended = mac.adds_for_the_vault(&of_the("staging", mac.records()), THE_VALUE);

    for word in ["records", "staging", "금고로 보냈습니다"] {
        assert!(ended.line.contains(word), "{ended:?}");
    }
    assert_eq!(ended.news, Vec::<String>::new());
    let offer = mac.added_key("records").unwrap().offer.unwrap();
    assert!(is_a_uuid_in_lower_case(&offer.id));
    assert_eq!(offer.device, asking_device().device);
    mac.got_the_offers_of(&["records"]);
    mac.serves_the(names_in("staging", &["records"]), (THE_VALUE, &service));
    mac.asked_nobody();
}

#[test]
fn keys_that_stay_on_the_mac_are_never_offered() {
    let mac = ConnectedMac::new();
    let dated = until("2099-01-01", bearer("dated", &mac.address_of_the_keys));

    let acts = [
        mac.adds_only_here(&mac.records(), THE_VALUE),
        mac.adds_for_the_vault(&dated, THE_VALUE),
        mac.adds_only_here(&a_value("database"), THE_VALUE),
    ];
    mac.is_ten_minutes_later();
    mac.runs("records");
    mac.runs("dated");
    mac.gives(names_of(&["database"])).gave(THE_VALUE);
    let other = bearer("other", &mac.address_of_the_keys);
    let last = mac.adds_only_here(&other, THE_VALUE);

    assert_eq!(mac.server.requests_for_offers(), Vec::<String>::new());
    for ended in acts.iter().chain([&last]) {
        assert!(!ended.line.contains("금고"), "{ended:?}");
    }
}

#[test]
fn a_value_waits_for_the_vault_and_serves_runs_meanwhile() {
    let mac = ConnectedMac::new();

    let ended = mac.adds_for_the_vault(&a_value("database"), THE_VALUE);

    assert!(ended.line.contains("금고로 보냈습니다"), "{ended:?}");
    mac.got_the_offers_of(&["database"]);
    mac.gives(names_of(&["database"])).gave(THE_VALUE);
    mac.asked_nobody();
}

#[test]
fn a_key_that_was_added_before_the_connection_is_not_offered_after_it() {
    let mac = ConnectedMac::new();
    mac.forgets_the_first_account();

    let ended = mac.offers("records");
    connect_the_commands(&mac.world.connection_file(), &mac.server.address());
    mac.is_ten_minutes_later();
    mac.runs("records");

    assert!(!ended.line.contains("금고"), "{ended:?}");
    assert_eq!(mac.server.requests_for_offers(), Vec::<String>::new());
}

#[test]
fn a_value_that_an_earlier_vault_added_is_not_offered() {
    let mac = ConnectedMac::new();
    mac.adds_the_key(&a_value("database"), THE_VALUE);

    mac.gives(names_of(&["database"])).gave(THE_VALUE);
    mac.is_ten_minutes_later();
    mac.offers("records");

    mac.got_the_offers_of(&["records"]);
}

#[test]
fn the_account_that_a_run_asks_first_gets_the_offer() {
    let (mac, further) = mac_of_two_accounts();
    mac.offers("records");

    assert_eq!(mac.server.requests_for_offers().len(), 1);
    assert!(further.was_asked_nothing());

    let (mac, further) = mac_of_a_further_account_alone();
    let lower = mac.is_connected_to(LOWER_IDENTIFIER);
    mac.offers("records");

    assert_eq!(lower.server.requests_for_offers().len(), 1);
    assert!(further.was_asked_nothing());
}

#[test]
fn an_offer_opens_for_the_devices_of_the_person_as_the_key_that_was_added() {
    let mac = ConnectedMac::new();
    let store = Fields {
        access_key_id: Some(String::from("AKIDEXAMPLE")),
        ..key_of("sigv4", "store", "https://api.example.com/")
    };
    let records = bearer("records", "https://api.example.com/");

    mac.adds_for_the_vault(&of_the("staging", records), THE_VALUE);
    mac.adds_for_the_vault(&store, "another-value");

    assert_eq!(
        mac.server.offered_keys(),
        [
            r#"{"name":"records","environment":"staging","scheme":"bearer","url":"https://api.example.com/","username":null,"password":"the-value"}"#,
            r#"{"name":"store","environment":null,"scheme":"sigv4","url":"https://api.example.com/","username":"AKIDEXAMPLE","password":"another-value"}"#,
        ]
    );
}

#[test]
fn an_offer_of_a_value_opens_with_its_lines_and_without_an_address() {
    let mac = ConnectedMac::new();

    mac.adds_for_the_vault(&a_value("database"), "first line\nsecond line");

    assert_eq!(
        mac.server.offered_keys(),
        [
            r#"{"name":"database","environment":null,"scheme":"variable","url":"","username":null,"password":"first line\nsecond line"}"#,
        ]
    );
}

#[test]
fn the_server_gets_nothing_of_the_key_in_the_clear() {
    let mac = ConnectedMac::new();
    mac.adds_for_the_vault(&bearer("records", "https://api.example.com/"), THE_VALUE);

    let (sent, status) = mac.server.with(|kept| {
        let received = kept.received.last().unwrap();
        let body = String::from_utf8(received.request.body.clone()).unwrap();
        let head = format!("{} {:?}", received.request.target, received.request.headers);
        (format!("{head} {body}"), received.status)
    });

    assert_eq!(status, Some(201));
    for word in ["records", "bearer", "api.example.com", THE_VALUE] {
        for hidden in [
            word.to_owned(),
            STANDARD_NO_PAD.encode(word),
            STANDARD.encode(word),
            URL_SAFE_NO_PAD.encode(word),
        ] {
            assert!(!sent.contains(&hidden), "{word}");
        }
    }
}

#[test]
fn an_add_that_cannot_write_its_file_offers_nothing() {
    let mac = ConnectedMac::new();
    mac.offers("first");
    let offer = mac.asker().new_offer_of(&mac.records());
    let set_the_mode =
        |mode| fs::set_permissions(&mac.world.folder, Permissions::from_mode(mode)).unwrap();

    set_the_mode(0o500);
    let ended = mac.ends_an_add(offer.as_ref(), (&mac.records(), THE_VALUE));
    set_the_mode(0o700);

    assert!(!ended.unwrap_err().is_a_misuse());
    mac.got_the_offers_of(&["first"]);
}

#[test]
fn an_offer_that_stands_already_counts_as_sent() {
    let mac = ConnectedMac::new();
    mac.server
        .does(|_request| Doing::Instead(Reply::of(200, "{}")));

    let ended = mac.offers("records");

    assert!(ended.line.contains("금고로 보냈습니다"), "{ended:?}");
}

#[test]
fn an_add_ends_well_and_says_that_its_offer_did_not_arrive() {
    let refused = |status, reason: &str| {
        let reply = Reply::of(status, &format!(r#"{{"error":{{"code":"{reason}"}}}}"#));
        Some(reply)
    };
    for reply in [
        None,
        refused(404, "not-found"),
        refused(409, "too-many-offers"),
        refused(429, "asked-too-often"),
        refused(503, "away"),
    ] {
        let mac = ConnectedMac::new();
        mac.server
            .does(move |_request| reply.clone().map_or(Doing::NotReached, Doing::Instead));

        let ended = mac.offers("records");

        says_that_it_waits(&ended);
        assert!(mac.waits("records"));
        assert_eq!(mac.runs("records"), Vec::<String>::new());
    }
}

#[test]
fn an_add_does_not_wait_for_a_server_that_takes_the_offer_and_gives_no_answer() {
    let mac = ConnectedMac::new();
    mac.server.does(|_request| Doing::Held);
    let start = Instant::now();

    let ended = mac.offers("records");

    assert!(start.elapsed() < MOST_TIME_OF_AN_ADD);
    says_that_it_waits(&ended);
}

#[test]
fn a_run_sends_the_offer_again_after_a_server_that_was_away() {
    let mac = ConnectedMac::new();
    mac.server.answers_nothing();
    mac.offers("records");
    mac.server.answers_again();
    mac.adds_the_key(&bearer("other", &mac.address_of_the_keys), THE_VALUE);
    mac.world.set_minutes_after_the_start(5);

    let lines = mac.runs("other");

    assert_eq!(lines, Vec::<String>::new());
    mac.got_the_offers_of(&["records"]);
}

#[test]
fn a_run_sends_the_offer_of_each_waiting_key_and_ends_as_its_command() {
    let mac = ConnectedMac::new();
    mac.server.answers_nothing();
    mac.holds_two_that_wait();
    mac.server.answers_again();
    mac.adds_the_key(&bearer("other", &mac.address_of_the_keys), THE_VALUE);

    let ended = mac.starts_a_script(names_of(&["other"]), "exit 7").ended();

    assert_eq!(ended.status, Ok(7));
    mac.got_the_offers_of(&["first", "second"]);
}

#[test]
fn an_add_sends_the_offers_of_the_keys_before_it_every_five_minutes() {
    let mac = ConnectedMac::new();
    mac.server.answers_nothing();
    mac.offers("first");
    mac.server.answers_again();
    mac.world.set_minutes_after_the_start(1);

    mac.offers("second");
    mac.got_the_offers_of(&["second"]);
    mac.world.set_minutes_after_the_start(5);
    mac.offers("third");

    mac.got_the_offers_of(&["second", "first", "second", "third"]);
}

#[test]
fn a_run_within_five_minutes_sends_no_offer() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.world.set_minutes_after_the_start(4);

    mac.runs("records");

    mac.got_the_offers_of(&["records"]);
}

#[test]
fn a_run_sends_the_offers_after_the_clock_was_set_back() {
    let mac = ConnectedMac::new();
    mac.world.set_minutes_after_the_start(24 * 60);
    mac.offers("records");
    mac.world.set_minutes_after_the_start(0);

    mac.runs("records");

    mac.got_the_offers_of(&["records", "records"]);
}

#[test]
fn one_of_two_runs_that_start_at_one_time_sends_the_offer() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.is_ten_minutes_later();

    let runs = [mac.starts(&["records"]), mac.starts(&["records"])];
    for run in runs {
        run.ended().succeeded();
    }

    mac.got_the_offers_of(&["records", "records"]);
}

#[test]
fn a_run_sends_one_request_to_a_server_that_is_away() {
    let mac = ConnectedMac::new();
    mac.holds_two_that_wait();
    let before = mac.server.requests_for_offers().len();
    mac.server
        .answers_with_503(|target| target.contains("/offered-keys/"));

    mac.runs("first");

    assert_eq!(mac.server.requests_for_offers().len(), before + 1);
}

#[test]
fn a_run_sends_no_second_offer_to_a_server_that_gives_no_answer() {
    let mac = ConnectedMac::new();
    mac.holds_two_that_wait();
    let before = mac.server.requests_for_offers().len();
    mac.server.does(|request: &Recorded| {
        if is_about_an_offer(request) {
            Doing::DoneAndCut
        } else {
            Doing::AsAlways
        }
    });

    mac.runs("first");

    assert_eq!(mac.server.requests_for_offers().len(), before + 1);
}

#[test]
fn a_run_with_one_variable_sends_the_offers_too() {
    let mac = ConnectedMac::new();
    mac.offers("records");
    mac.adds_the_key(&a_value("database"), "the-address");
    mac.is_ten_minutes_later();

    mac.gives(names_of(&["database"])).gave("the-address");

    mac.got_the_offers_of(&["records", "records"]);
}

#[test]
fn a_locked_screen_delays_an_offer() {
    let mac = ConnectedMac::new();
    mac.server.answers_nothing();
    mac.offers("records");
    mac.server.answers_again();
    mac.is_ten_minutes_later();
    mac.screen.locks();

    let locked = mac.starts(&["records"]).ended();
    assert!(locked.status.unwrap_err().contains("잠"));
    assert!(mac.waits("records"));
    assert_eq!(mac.server.requests(), Vec::<String>::new());
    mac.screen.unlocks();
    mac.world.set_minutes_after_the_start(20);
    mac.runs("records");

    mac.got_the_offers_of(&["records"]);
}

#[test]
fn an_earlier_vault_reads_a_waiting_key_as_an_added_key() {
    let mac = ConnectedMac::new();
    mac.adds_for_the_vault(&of_the("staging", mac.records()), THE_VALUE);
    let file = mac.world.places().added_keys_file;
    let text = fs::read_to_string(&file).unwrap();

    let read: FileOfAnEarlierVault = serde_json::from_str(&text).unwrap();

    assert_eq!(
        read.keys,
        [KeyOfAnEarlierVault {
            name: String::from("records"),
            environment: Some(String::from("staging")),
            scheme: String::from("bearer"),
            address: Some(mac.address_of_the_keys.clone()),
            added: String::from("2027-01-15"),
        }]
    );
    assert!(text.contains(&mac.offer_of("records")));
    assert_eq!(labels_in(&file), ["records (staging)"]);
    let named = ("records", Some("staging"));
    assert_eq!(
        value_that_opens_in(&file, &mac.screen.presence(), named).as_deref(),
        Some(THE_VALUE)
    );
}

#[test]
fn the_list_of_the_added_keys_marks_a_key_that_waits() {
    let mac = ConnectedMac::new();
    mac.offers("first");
    mac.adds_only_here(&bearer("second", &mac.address_of_the_keys), THE_VALUE);

    let lines = mac.asker().listing_of_the_keys().lines;

    let marked: Vec<bool> = lines
        .iter()
        .map(|line| line.contains("금고가 받기를 기다림"))
        .collect();
    assert_eq!(marked, [true, false]);
}
