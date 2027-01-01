#![cfg(test)]

use crate::device_that_answers::{key_from_a_device, AN_ADDRESS, LINE_OF_THE_SERVER};
use crate::mac_of_two_accounts::{
    given, mac_of_two_accounts, value_in_the_further_account, FurtherAccount,
    ADDRESS_OF_THE_PERSON, IDENTIFIER,
};
use crate::permissions_of_a_mac::value_that_is_allowed;
use crate::run_that_asks::{as_always, ConnectedMac};
use crate::running_an_allowed_key::ok;
use crate::server_of_the_tests::{Doing, Kept, ServerOfTheTests};
use crate::support::{names_in, names_of, when, Recorded, Reply};
use crate::taking_a_copy_of_a_key::IS_OF_A_REQUEST_OF_THE_LOOK;
use std::fs;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};
use vault_key::connection::{self, key_of_the_questions, KeyOfTheQuestions};
use vault_key::kept_copies;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::places::PlacesOfAConnection;
use vault_key::protocol::Names;
use vault_key::record::By;

const LINE_OF_THE_KEPT_FIRST: &str = "서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: first";
pub const MINUTES_OF_AN_HOUR: u64 = 60;
pub const MINUTES_OF_A_DAY: u64 = 24 * MINUTES_OF_AN_HOUR;

type Change = fn(&mut Kept);

impl ServerOfTheTests {
    pub fn is_away(&self) {
        self.does(|_request| Doing::NotReached);
    }

    fn answers_a_request_of_the_look(
        &self,
        is_asked: fn(&str) -> bool,
        mut doing: impl FnMut() -> Doing + Send + 'static,
    ) {
        self.does(move |request| {
            if is_asked(&request.target) {
                doing()
            } else {
                Doing::AsAlways
            }
        });
    }
}

impl ConnectedMac {
    fn places_of_its_account(&self) -> PlacesOfAConnection {
        self.world.places().of_the_first_account
    }

    pub fn file_of_the_kept_copies(&self) -> PathBuf {
        self.places_of_its_account().kept_copies_file
    }

    pub fn ran(&self, names: &[&str]) {
        let prompts = self.world.prompts().len();
        self.starts(names).ended().succeeded();
        assert_eq!(self.world.prompts().len(), prompts, "{names:?}");
    }

    pub fn with_a_kept_first() -> Self {
        let mac = Self::new();
        mac.may_use("first");
        mac.ran(&["first"]);
        mac
    }

    fn asks_at_the_mac_for(&self, names: Names) -> bool {
        let prompts = self.world.prompts().len();
        self.starts_a_run_of(names).ended().succeeded();
        self.world.prompts().len() > prompts
    }

    fn asks_without_its_server_for(&self, name: &str) -> bool {
        self.server.is_away();
        self.asks_at_the_mac_for(names_of(&[name]))
    }

    fn key_of_its_questions(&self) -> KeyOfTheQuestions {
        let connection = connection::of_the_commands(&self.places_of_its_account())
            .unwrap()
            .unwrap();
        key_of_the_questions(&connection, &self.screen.presence()).unwrap()
    }
}

fn first() -> KeyOfADevice {
    key_from_a_device("first", AN_ADDRESS)
}

fn asks_for_the_first_after_a_later_list_with(change: Change) -> bool {
    let mac = ConnectedMac::new();
    mac.may_use("second");
    mac.may_use("first");
    mac.ran(&["first"]);
    mac.server.with(change);
    mac.ran(&["second"]);
    mac.asks_without_its_server_for("first")
}

fn gives_the_permission_for(kept: &mut Kept, (id, entry): (&str, &str)) {
    let before = kept.allowed.pop().unwrap();
    let permission = kept
        .device
        .permission_of(&first(), (id, entry, before.version));
    kept.allowed.push(permission);
}

fn another_entry(kept: &mut Kept) {
    let id = kept.allowed[1].id.clone();
    gives_the_permission_for(kept, (&id, "eeeeeeee-0000-4000-8000-00000000000f"));
}

fn another_id(kept: &mut Kept) {
    let entry = kept.allowed[1].entry.clone();
    gives_the_permission_for(kept, ("aaaaaaaa-0000-4000-8000-00000000000f", &entry));
}

fn sealed_again(kept: &mut Kept) {
    kept.seal_again(&first());
}

#[test]
fn a_later_list_takes_away_the_kept_copy_that_it_does_not_confirm() {
    let ended: Change = |kept| drop(kept.allowed.pop());
    let allowed_twice: Change = |kept| kept.allow(&first());
    for (why, change) in [
        ("ended", ended),
        ("another entry", another_entry),
        ("sealed again", sealed_again),
        ("allowed twice", allowed_twice),
    ] {
        assert!(asks_for_the_first_after_a_later_list_with(change), "{why}");
    }
    assert!(!asks_for_the_first_after_a_later_list_with(|_kept| {}));
}

#[test]
fn a_kept_copy_stays_beside_a_permission_of_its_name_in_another_environment() {
    let mac = ConnectedMac::new();
    let in_production = || names_in("production", &["records"]);
    mac.server.allow(KeyOfADevice {
        environment: Some(String::from("production")),
        ..mac.key_that_is_allowed("records")
    });
    mac.starts_a_run_of(in_production()).ended().succeeded();
    mac.may_use("records");
    mac.ran(&["records"]);
    mac.server.is_away();

    assert!(!mac.asks_at_the_mac_for(in_production()));
}

#[test]
fn a_copy_that_the_server_no_longer_gives_is_not_kept() {
    let mac = ConnectedMac::with_a_kept_first();
    let [_of_the_list, of_a_copy] = IS_OF_A_REQUEST_OF_THE_LOOK;
    mac.server
        .answers_a_request_of_the_look(of_a_copy, || Doing::Instead(Reply::of(404, "{}")));
    let run = mac.starts(&["first"]);
    mac.press_no_at(&["first"]);
    assert!(run.ended().status.is_err());

    assert!(mac.asks_without_its_server_for("first"));
}

#[test]
fn a_copy_that_could_not_be_fetched_stays_kept() {
    let mac = ConnectedMac::with_a_kept_first();
    let [_of_the_list, of_a_copy] = IS_OF_A_REQUEST_OF_THE_LOOK;
    mac.server
        .answers_a_request_of_the_look(of_a_copy, || Doing::Instead(Reply::of(503, "")));
    mac.ran(&["first"]);

    assert!(!mac.asks_without_its_server_for("first"));
}

#[test]
fn a_list_for_another_key_moves_the_day_of_a_kept_copy_on() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.world
        .set_minutes_after_the_start(20 * MINUTES_OF_AN_HOUR);
    assert!(mac.asks_a_device_for(names_of(&["third"])));
    mac.world
        .set_minutes_after_the_start(40 * MINUTES_OF_AN_HOUR);

    assert!(!mac.asks_without_its_server_for("first"));
}

#[test]
fn each_account_keeps_its_own_copies() {
    let (mac, further) = mac_of_two_accounts();
    further.allows("private");

    mac.ran(&["private"]);

    assert!(further.places.kept_copies_file.exists());
    assert!(!mac.file_of_the_kept_copies().exists());
}

#[test]
fn a_run_whose_copy_cannot_be_kept_ends_before_its_command() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    fs::create_dir_all(mac.file_of_the_kept_copies().join("in-the-way")).unwrap();

    let ended = mac.starts(&["first"]).ended();

    let message = ended.status.unwrap_err();
    assert!(message.contains("연결 파일을 쓰지 못했습니다"), "{message}");
    assert!(!ended.started.exists());
}

#[test]
fn a_run_sends_the_value_of_its_kept_copy_just_before_the_day_ends() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    mac.ran(&["first"]);
    mac.server.is_away();
    mac.world.set_minutes_after_the_start(MINUTES_OF_A_DAY - 1);

    let command = mac.goes_on_with(&["first"]);

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
}

fn answer_that_breaks_off() -> Reply {
    Reply {
        headers: vec![(String::from("content-length"), String::from("4096"))],
        ..Reply::of(200, r#"{"value":["#)
    }
}

#[test]
fn a_run_uses_its_kept_copy_when_either_request_tells_of_a_server_that_is_away() {
    for is_asked in IS_OF_A_REQUEST_OF_THE_LOOK {
        for doing in [
            || Doing::Instead(Reply::of(429, "{}")),
            || Doing::Instead(Reply::of(500, "")),
            || Doing::Instead(Reply::of(503, "")),
            || Doing::Instead(answer_that_breaks_off()),
            || Doing::NotReached,
        ] {
            let mac = ConnectedMac::with_a_kept_first();
            mac.server.answers_a_request_of_the_look(is_asked, doing);

            let ended = mac.starts(&["first"]).ended();

            ended.succeeded();
            assert_eq!(ended.lines, [LINE_OF_THE_KEPT_FIRST]);
            assert!(mac.approvals().is_empty());
        }
    }
}

#[test]
fn a_run_uses_no_kept_copy_when_the_server_answers_otherwise() {
    let elsewhere = ServerOfTheTests::with_the_clock(SystemTime::now);
    let location = elsewhere.address();
    let redirect = Reply {
        headers: vec![(String::from("location"), location)],
        ..Reply::of(307, "")
    };
    for is_asked in IS_OF_A_REQUEST_OF_THE_LOOK {
        for reply in [
            Reply::of(404, "{}"),
            Reply::of(200, "no JSON"),
            redirect.clone(),
        ] {
            let mac = ConnectedMac::with_a_kept_first();
            mac.server
                .answers_a_request_of_the_look(is_asked, move || Doing::Instead(reply.clone()));

            assert!(mac.asks_a_device_for(names_of(&["first"])));
        }
    }
    assert_eq!(elsewhere.requests(), Vec::<String>::new());
}

#[test]
fn a_run_uses_no_kept_copy_of_another_id_entry_or_version_than_the_list_names() {
    for change in [another_id, another_entry, sealed_again] {
        let mac = ConnectedMac::new();
        mac.may_use("second");
        mac.may_use("first");
        mac.ran(&["first"]);
        mac.server.with(change);
        let [_of_the_list, of_a_copy] = IS_OF_A_REQUEST_OF_THE_LOOK;
        mac.server
            .answers_a_request_of_the_look(of_a_copy, || Doing::Instead(Reply::of(503, "")));

        assert!(mac.asks_a_device_for(names_of(&["first"])));
    }
}

#[test]
fn a_run_without_its_server_asks_for_the_key_of_another_environment() {
    let mac = ConnectedMac::new();
    mac.server.allow(KeyOfADevice {
        environment: Some(String::from("staging")),
        ..mac.key_that_is_allowed("records")
    });
    mac.starts_a_run_of(names_in("staging", &["records"]))
        .ended()
        .succeeded();
    mac.server.is_away();

    assert!(mac.asks_at_the_mac_for(names_in("production", &["records"])));
}

#[test]
fn a_run_tells_of_its_kept_key_before_it_asks_for_the_key_that_is_not_kept() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.may_use("second");
    mac.server.is_away();
    mac.world.hold_the_next_prompts();

    let mut run = mac.starts(&["first", "second"]);
    when(|| mac.world.prompts().len() == 1);

    assert!(run.has_told(LINE_OF_THE_KEPT_FIRST));
    assert!(!run.started.exists());
    mac.world.let_the_held_prompts_end();
    run.ended().succeeded();
}

fn run_on_kept_copies_of_two_accounts(
    names: &[&str],
    allows: impl FnOnce(&ConnectedMac, &FurtherAccount),
) -> (ConnectedMac, Vec<String>) {
    let (mac, further) = mac_of_two_accounts();
    allows(&mac, &further);
    for name in names {
        mac.ran(&[name]);
    }
    mac.server.is_away();
    further.server.is_away();
    let ended = mac.starts(names).ended();
    ended.succeeded();
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    (mac, ended.lines)
}

#[test]
fn a_run_uses_the_kept_copies_of_each_account() {
    let (mac, lines) = run_on_kept_copies_of_two_accounts(&["first", "private"], |mac, further| {
        mac.may_use("first");
        further.allows("private");
    });

    assert_eq!(
        lines,
        [
            LINE_OF_THE_KEPT_FIRST.to_owned(),
            format!(
                "{ADDRESS_OF_THE_PERSON} 계정: 서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: private"
            ),
        ]
    );
    let keys = mac.keys_of_the_last_line();
    assert_eq!(keys[0], given("first", By::Allowed));
    assert_eq!(keys[1].account.as_deref(), Some(ADDRESS_OF_THE_PERSON));
}

#[test]
fn a_run_uses_the_kept_copy_of_the_first_account_that_has_one() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    let further = mac.is_connected_to(IDENTIFIER);
    further.allows("first");
    mac.ran(&["first"]);
    mac.may_use("first");
    mac.ran(&["first"]);
    mac.server.is_away();
    further.server.is_away();

    let command = mac.goes_on_with(&["first"]);
    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();

    mac.forgets_the_first_account();
    let command = mac.goes_on_with(&["first"]);
    command
        .at
        .sends_with(&value_in_the_further_account("first"), &service);
    command.ends();
}

#[test]
fn a_kept_copy_serves_for_less_than_a_day_after_its_look() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.world.set_minutes_after_the_start(MINUTES_OF_A_DAY);

    assert!(mac.asks_without_its_server_for("first"));
}

#[test]
fn a_kept_copy_does_not_serve_before_the_time_of_its_look() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.world.set_minutes_after_the_start(MINUTES_OF_AN_HOUR);
    mac.ran(&["first"]);
    mac.world.set_minutes_after_the_start(0);

    assert!(mac.asks_without_its_server_for("first"));
}

#[test]
fn a_use_without_the_server_does_not_move_the_day_on() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.world
        .set_minutes_after_the_start(20 * MINUTES_OF_AN_HOUR);
    assert!(!mac.asks_without_its_server_for("first"));
    mac.world
        .set_minutes_after_the_start(40 * MINUTES_OF_AN_HOUR);

    assert!(mac.asks_without_its_server_for("first"));
}

#[test]
fn a_kept_copy_of_an_earlier_day_serves_when_the_list_confirms_it() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.world
        .set_minutes_after_the_start(30 * MINUTES_OF_AN_HOUR);
    let [_of_the_list, of_a_copy] = IS_OF_A_REQUEST_OF_THE_LOOK;
    mac.server
        .answers_a_request_of_the_look(of_a_copy, || Doing::Instead(Reply::of(503, "")));

    mac.ran(&["first"]);

    assert!(mac.approvals().is_empty());
}

#[test]
fn a_command_uses_a_kept_copy_after_the_day_of_the_copy() {
    let service = ok();
    let mac = ConnectedMac::for_the(&service);
    mac.may_use("first");
    mac.ran(&["first"]);
    mac.server.is_away();
    let command = mac.goes_on_with(&["first"]);

    mac.world
        .set_minutes_after_the_start(25 * MINUTES_OF_AN_HOUR);

    command
        .at
        .sends_with(&value_that_is_allowed("first"), &service);
    command.ends();
}

#[test]
fn a_run_names_its_kept_keys_in_its_own_order_and_is_recorded_as_one_of_allowed_keys() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("second");
    mac.ran(&["first", "second"]);
    mac.server.is_away();

    let ended = mac.starts(&["second", "first"]).ended();

    ended.succeeded();
    assert_eq!(
        ended.lines,
        ["서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: second, first"]
    );
    assert_eq!(
        mac.keys_of_the_last_line(),
        [given("second", By::Allowed), given("first", By::Allowed)]
    );
}

#[test]
fn a_run_that_the_server_answers_tells_of_no_kept_key() {
    let mac = ConnectedMac::with_a_kept_first();

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, Vec::<String>::new());
}

#[test]
fn the_file_of_the_kept_copies_names_no_key() {
    let mac = ConnectedMac::with_a_kept_first();

    let text = fs::read_to_string(mac.file_of_the_kept_copies()).unwrap();

    assert!(!text.contains("first"));
}

#[test]
fn a_file_that_is_not_as_it_was_written_counts_as_one_without_a_copy() {
    let (another, further) = mac_of_two_accounts();
    further.allows("private");
    another.ran(&["private"]);
    let of_another = fs::read_to_string(further.places.kept_copies_file).unwrap();
    let changed = |text: &str| {
        let place = text.find(r#""ct""#).unwrap() + 12;
        let other = if text.as_bytes()[place] == b'A' {
            "B"
        } else {
            "A"
        };
        let mut text = text.to_owned();
        text.replace_range(place..=place, other);
        text
    };
    let each_way_of_writing: [&dyn Fn(&str) -> String; 3] = [
        &changed,
        &|_text: &str| String::from("no JSON"),
        &|_text: &str| of_another.clone(),
    ];
    for written in each_way_of_writing {
        let with_the_file = || {
            let mac = ConnectedMac::with_a_kept_first();
            let file = mac.file_of_the_kept_copies();
            let text = fs::read_to_string(&file).unwrap();
            let written = written(&text);
            assert_ne!(text, written);
            fs::write(file, written).unwrap();
            mac
        };
        assert!(with_the_file().asks_without_its_server_for("first"));
        let mac = with_the_file();
        mac.ran(&["first"]);
        assert!(!mac.asks_without_its_server_for("first"));
    }
}

#[test]
fn the_kept_copies_open_for_their_person_alone() {
    let mac = ConnectedMac::with_a_kept_first();
    let places = mac.places_of_its_account();
    let key = mac.key_of_its_questions();
    assert_eq!(kept_copies::of_the_account(&places, &key).len(), 1);

    let of_another = KeyOfTheQuestions {
        person: String::from("another"),
        ..key
    };

    assert_eq!(kept_copies::of_the_account(&places, &of_another).len(), 0);
}

#[test]
fn two_runs_at_one_time_keep_the_copies_of_both() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("second");
    mac.server
        .does(|_request: &Recorded| Doing::AnsweredAfter(Duration::from_millis(200)));
    let runs = [mac.starts(&["first"]), mac.starts(&["second"])];
    for run in runs {
        run.ended().succeeded();
    }
    mac.server.is_away();

    mac.ran(&["first", "second"]);
}

#[test]
fn the_end_of_a_connection_takes_its_kept_copies_along_alone() {
    let by_the_extension = |mac: &ConnectedMac| {
        let request = format!(r#"{{"device":"{}"}}"#, mac.key_of_its_questions().device);
        connection::forget(&mac.places_of_its_account(), request.as_bytes()).unwrap();
    };
    let by_the_server = |mac: &ConnectedMac| {
        mac.server.with(|kept| kept.device_is_ended = true);
        mac.starts(&["second"]).ended().succeeded();
    };
    let each_end: [&dyn Fn(&ConnectedMac); 2] = [&by_the_extension, &by_the_server];
    for ends in each_end {
        let (mac, further) = mac_of_two_accounts();
        mac.may_use("first");
        further.allows("private");
        further.allows("second");
        mac.ran(&["first", "private"]);
        assert!(mac.file_of_the_kept_copies().exists());

        ends(&mac);

        assert!(!mac.is_connected());
        assert!(!mac.file_of_the_kept_copies().exists());
        assert!(further.places.kept_copies_file.exists());
    }
}

#[test]
fn a_run_keeps_no_copy_after_its_connection_ended() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    let places = mac.places_of_its_account();
    let device = mac.key_of_its_questions().device;
    let [_of_the_list, of_a_copy] = IS_OF_A_REQUEST_OF_THE_LOOK;
    mac.server
        .answers_a_request_of_the_look(of_a_copy, move || {
            connection::take_away_that_of(&device, &places).unwrap();
            Doing::AsAlways
        });

    mac.ran(&["first"]);

    assert!(!mac.is_connected());
    assert!(!mac.file_of_the_kept_copies().exists());
    mac.server.does(as_always);
}

#[test]
fn a_run_asks_a_device_for_the_key_whose_copy_gives_nothing_alone() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.may_use("second");
    let of_the_second = mac
        .server
        .with(|kept| format!("/allowed-keys/{}", kept.allowed[1].id));
    mac.server.does(move |request| {
        if request.target.ends_with(&of_the_second) {
            Doing::Instead(Reply::of(404, "{}"))
        } else {
            Doing::AsAlways
        }
    });

    let run = mac.starts(&["first", "second"]);

    mac.press_yes_at(&["second"]);
    run.ended().succeeded();
}

#[test]
fn a_run_asks_after_the_end_of_a_permission_that_an_earlier_run_used() {
    let mac = ConnectedMac::with_a_kept_first();
    mac.server.with(|kept| kept.allowed.clear());

    assert!(mac.asks_a_device_for(names_of(&["first"])));
}

#[test]
fn a_run_without_a_kept_copy_tells_as_before_that_it_reached_no_server() {
    let mac = ConnectedMac::new();
    mac.may_use("first");
    mac.server.is_away();

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_THE_SERVER]);
}
