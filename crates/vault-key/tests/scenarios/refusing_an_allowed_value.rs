#![cfg(test)]

use crate::mac_of_two_accounts::IDENTIFIER;
use crate::mac_with_added_keys::{a_value, bearer, of_the, until};
use crate::run_that_asks::ConnectedMac;
use crate::running_an_allowed_value::{a_value_of_a_device, in_the_environment, EndedRunOfAValue};
use crate::server_of_approvals::{Done, Kept, Recorded};
use crate::support::names_of;
use crate::taking_a_copy_of_a_key::IS_OF_A_REQUEST_OF_THE_LOOK;
use std::fs;
use std::path::Path;
use std::time::Duration;
use time::macros::datetime;
use vault_key::added_run::Refused;
use vault_key::keys::Level;
use vault_key::keys_of_a_device::KeyOfADevice;
use vault_key::protocol::Names;
use vault_key::record::Refusal;

const LINE_OF_AN_ENDED_CONNECTION_WITHOUT_A_PRESENCE: &str =
    "이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.";
const MOST_BYTES_OF_A_VALUE: usize = 8192;

impl ConnectedMac {
    fn last_refusal_of_the_record(&self) -> Option<Refusal> {
        self.world.first_lines().pop().unwrap().refused
    }

    fn refuses_before_it_starts(&self, names: Names) -> String {
        let ended = self.starts_a_run_of(names).ended();
        assert!(!ended.started.exists());
        ended.status.unwrap_err()
    }
}

fn is_told_as_no_key(ended: &EndedRunOfAValue) {
    let refused = ended.refusal();
    assert!(matches!(refused, Refused::NoAddedKey { .. }));
    assert!(refused.is_of_the_form_of_the_run());
    assert!(refused.to_string().contains("허용한 키도 아닙니다"));
}

fn is_told_as_a_server_that_is_away(ended: &EndedRunOfAValue) {
    let refused = ended.refusal();
    assert!(matches!(refused, Refused::ServerNotReached { .. }));
    assert!(!refused.is_of_the_form_of_the_run());
    let message = refused.to_string();
    assert!(message.contains("서버에 연결하지 못해"), "{message}");
    assert!(!message.contains("아닙니다"), "{message}");
}

fn put_a_folder_in_the_place_of(file: &Path) {
    if file.exists() {
        fs::remove_file(file).unwrap();
    }
    fs::create_dir(file).unwrap();
}

#[test]
fn a_run_with_one_variable_refuses_an_allowed_key_of_a_service() {
    let mac = ConnectedMac::new();
    mac.may_use("first");

    let ended = mac.gives(names_of(&["first"]));

    let refused = ended.refusal();
    assert!(refused.is_of_the_form_of_the_run());
    let message = refused.to_string();
    for word in ["first", "bearer", "<주소 변수> <토큰 변수>"] {
        assert!(message.contains(word), "{word} in {message}");
    }
    assert_eq!(
        mac.last_refusal_of_the_record(),
        Some(Refusal::FormNotOfTheScheme)
    );
    mac.asked_nobody();
}

#[test]
fn a_run_with_two_variables_refuses_an_allowed_value_before_it_asks_for_another_key() {
    for names in [vec!["database"], vec!["second", "database"]] {
        let mac = ConnectedMac::with_the_database();

        let message = mac.refuses_before_it_starts(names_of(&names));

        for word in ["database", "variable", "<변수>"] {
            assert!(message.contains(word), "{word} in {message}");
        }
        assert_eq!(
            mac.last_refusal_of_the_record(),
            Some(Refusal::FormNotOfTheScheme)
        );
        mac.asked_nobody();
    }
}

#[test]
fn a_run_with_one_variable_refuses_an_allowed_value_beside_another_key() {
    let mac = ConnectedMac::with_the_database();
    mac.may_use("first");

    let ended = mac.gives(names_of(&["database", "first"]));

    let refused = ended.refusal();
    assert!(matches!(refused, Refused::FormOfAValue { .. }));
    assert!(refused.to_string().contains("--then"));
    assert_eq!(
        mac.last_refusal_of_the_record(),
        Some(Refusal::FormNotOfTheScheme)
    );
}

#[test]
fn a_run_with_an_added_key_that_it_refuses_does_not_look_for_an_allowed_value() {
    let ended = ConnectedMac::with_the_database();
    ended.world.set_the_time(datetime!(2026-12-26 12:00 UTC));
    ended.adds_the_key(&until("2026-12-26", a_value("database")), "the-value");
    ended.world.set_the_time(datetime!(2026-12-27 12:00 UTC));
    let does_not_open = ConnectedMac::with_the_database();
    does_not_open.adds_the_key(&until("2999-12-31", a_value("database")), "the-value");
    let file = does_not_open.world.places().added_keys_file;
    let changed = fs::read_to_string(&file)
        .unwrap()
        .replace("2999-12-31", "2999-12-30");
    fs::write(file, changed).unwrap();
    let of_a_service = ConnectedMac::with_the_database();
    of_a_service.adds_the_key(
        &bearer("database", &of_a_service.address_of_the_keys),
        "the-value",
    );

    for (mac, word) in [
        (ended, Refusal::AddedKeyEnded),
        (does_not_open, Refusal::AddedKeyNotOpen),
        (of_a_service, Refusal::FormNotOfTheScheme),
    ] {
        mac.gives(names_of(&["database"])).refusal();

        assert_eq!(mac.last_refusal_of_the_record(), Some(word));
        assert!(mac.was_asked_nothing());
    }
}

#[test]
fn a_run_on_a_mac_that_is_not_connected_sends_no_request_for_an_allowed_value() {
    let mac = ConnectedMac::with_the_database();
    mac.forgets_the_first_account();

    is_told_as_no_key(&mac.gives(names_of(&["database"])));

    assert!(mac.was_asked_nothing());
}

#[test]
fn a_run_tells_of_a_server_that_was_away_and_not_of_a_key_that_is_not_allowed() {
    let nothing: fn(&ConnectedMac) = |mac| mac.server.answers_nothing();
    let no_list: fn(&ConnectedMac) =
        |mac| mac.server.answers_with_503(IS_OF_A_REQUEST_OF_THE_LOOK[0]);
    let no_copy: fn(&ConnectedMac) =
        |mac| mac.server.answers_with_503(IS_OF_A_REQUEST_OF_THE_LOOK[1]);
    for is_away in [nothing, no_list, no_copy] {
        let mac = ConnectedMac::with_the_database();
        is_away(&mac);

        is_told_as_a_server_that_is_away(&mac.gives(names_of(&["database"])));

        assert_eq!(
            mac.last_refusal_of_the_record(),
            Some(Refusal::ServerNotReached)
        );
        mac.asked_nobody();
    }
}

#[test]
fn a_run_tells_of_the_server_of_a_further_account_that_was_away() {
    let mac = ConnectedMac::new();
    let further = mac.is_connected_to_an_account_with_a_mailbox();
    further.server.answers_nothing();

    is_told_as_a_server_that_is_away(&mac.gives(names_of(&["mailbox"])));
}

#[test]
fn a_run_tells_of_a_server_that_was_away_beside_a_kept_value_of_another_name() {
    let mac = ConnectedMac::with_the_database();
    mac.gives(names_of(&["database"])).gave("the-address");
    mac.server.answers_nothing();

    is_told_as_a_server_that_is_away(&mac.gives(names_of(&["mistyped"])));
}

#[test]
fn a_run_of_an_allowed_value_that_cannot_be_recorded_does_not_look() {
    let mac = ConnectedMac::with_the_database();
    let record_file = mac.world.places().record_file;
    put_a_folder_in_the_place_of(&record_file);

    let ended = mac.gives(names_of(&["database"]));

    assert_eq!(ended.seen, None);
    let message = ended.status.unwrap_err().to_string();
    assert!(message.contains(&record_file.display().to_string()));
    assert!(mac.was_asked_nothing());
}

#[test]
fn a_run_of_an_allowed_value_whose_line_cannot_be_written_after_its_look_starts_no_command() {
    let mac = ConnectedMac::with_the_database();
    let record_file = mac.world.places().record_file;
    let in_the_way = record_file.clone();
    mac.server.with(move |kept| {
        kept.does = Box::new(move |kept: &mut Kept, request: &Recorded, address: &str| {
            if !in_the_way.is_dir() {
                put_a_folder_in_the_place_of(&in_the_way);
            }
            Some(Done {
                reply: Some(kept.reply_to(request, address)),
                after: Duration::ZERO,
                keeps_the_connection: true,
            })
        });
    });

    let ended = mac.gives(names_of(&["database"]));

    assert_eq!(ended.seen, None);
    let message = ended.status.unwrap_err().to_string();
    assert!(message.contains(&record_file.display().to_string()));
    assert_eq!(mac.server.copies_that_were_read(), 1);
}

#[test]
fn a_run_takes_no_allowed_value_while_the_screen_is_locked() {
    let mac = ConnectedMac::with_the_database();
    mac.screen.locks();

    let ended = mac.gives(names_of(&["database"]));

    let refused = ended.refusal();
    assert!(matches!(refused, Refused::ScreenLocked { .. }));
    assert!(!refused.is_of_the_form_of_the_run());
    assert!(refused.to_string().contains("화면이 잠겨"));
    assert_eq!(
        mac.last_refusal_of_the_record(),
        Some(Refusal::ScreenLocked)
    );
}

#[test]
fn a_run_takes_an_ended_connection_away_and_announces_no_presence() {
    let mac = ConnectedMac::with_the_database();
    mac.server.with(|kept| kept.device_is_ended = true);

    let ended = mac.gives(names_of(&["database"]));

    assert_eq!(
        ended.lines,
        [LINE_OF_AN_ENDED_CONNECTION_WITHOUT_A_PRESENCE]
    );
    is_told_as_no_key(&ended);
    assert!(!mac.is_connected());
    mac.asked_nobody();
}

#[test]
fn a_run_goes_on_with_a_further_account_after_the_first_connection_ended() {
    let mac = ConnectedMac::new();
    let _further = mac.is_connected_to_an_account_with_a_mailbox();
    mac.server.with(|kept| kept.device_is_ended = true);

    let ended = mac.gives(names_of(&["mailbox"]));

    assert_eq!(
        ended.lines,
        [LINE_OF_AN_ENDED_CONNECTION_WITHOUT_A_PRESENCE]
    );
    ended.gave("the-mailbox");
}

#[test]
fn a_copy_that_is_no_value_of_a_variable_is_given_to_no_command() {
    let database = || a_value_of_a_device("database", "the-address");
    let with_the_value = |value: String| a_value_of_a_device("database", &value);
    for no_value in [
        KeyOfADevice {
            url: String::from("https://api.example.com/"),
            ..database()
        },
        KeyOfADevice {
            username: Some(String::from("a-person")),
            ..database()
        },
        KeyOfADevice {
            kind: String::from("login"),
            ..database()
        },
        KeyOfADevice {
            level: Level::Asked,
            ..database()
        },
        with_the_value(String::new()),
        with_the_value("v".repeat(MOST_BYTES_OF_A_VALUE + 1)),
        with_the_value(String::from("the\0address")),
    ] {
        let mac = ConnectedMac::new();
        mac.server.allow(no_value);

        is_told_as_no_key(&mac.gives(names_of(&["database"])));

        assert_eq!(mac.server.copies_that_were_read(), 1);
    }
}

#[test]
fn the_longest_value_is_given_to_a_command() {
    let mac = ConnectedMac::new();
    let longest = "v".repeat(MOST_BYTES_OF_A_VALUE);
    mac.server.allow(a_value_of_a_device("database", &longest));

    mac.gives(names_of(&["database"])).gave(&longest);
}

#[test]
fn a_refusal_names_the_environments_of_the_added_keys_and_not_those_of_the_allowed() {
    let mac = ConnectedMac::new();
    let further = mac.is_connected_to(IDENTIFIER);
    for (server, environment) in [(&mac.server, "production"), (&further.server, "preview")] {
        let database = a_value_of_a_device("database", "the-address");
        server.allow(in_the_environment(environment, database));
    }
    for environment in ["staging", "development"] {
        let fields = of_the(environment, a_value("database"));
        mac.adds_the_key(&fields, "the-value");
    }

    let ended = mac.gives(names_of(&["database"]));

    is_told_as_no_key(&ended);
    let message = ended.refusal().to_string();
    for (environment, is_named) in [
        ("staging", true),
        ("development", true),
        ("production", false),
        ("preview", false),
    ] {
        assert_eq!(message.contains(environment), is_named, "{environment}");
    }
}
