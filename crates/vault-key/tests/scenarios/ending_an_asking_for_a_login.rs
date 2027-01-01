#![cfg(test)]

use crate::asking_that_goes_on::{
    answer_with_the_login_at, line_with_the_error, EndedAsking, PAGE,
};
use crate::older_process::{OlderProcess, REQUESTS_WITH_A_KEY_OF_A_DEVICE};
use crate::run_that_asks::ConnectedMac;
use crate::server_of_the_tests::{Doing, Kept, StateOfAnApproval};
use crate::support::numbered_lines;
use std::fs::{self, Permissions};
use std::os::unix::fs::PermissionsExt;
use time::macros::datetime;
use vault_key::record::{By, LineOfALogin, Refusal, MOST_LINES};

struct EndWithoutALogin {
    ends: fn(&ConnectedMac) -> EndedAsking,
    error: &'static str,
    message: &'static str,
    refused: Refusal,
}

fn ends_by(mac: &ConnectedMac, act: fn(&mut Kept)) -> EndedAsking {
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    mac.server.with(act);
    asking.ended()
}

fn ends_too_soon_after_a_refusal(mac: &ConnectedMac) -> EndedAsking {
    let ended = mac.presses_the_icon_on(PAGE).ended();
    mac.server.with(Kept::forget_the_refusal);
    ended
}

fn ends_by_a_lock_of_the_screen(mac: &ConnectedMac) -> EndedAsking {
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    mac.screen.locks();
    let ended = asking.ended();
    mac.screen.unlocks();
    mac.server
        .with(|kept| kept.waiting().unwrap().state = StateOfAnApproval::Ended);
    ended
}

fn ends_beside_an_older_process(mac: &ConnectedMac) -> EndedAsking {
    let _older = OlderProcess::that_ends_at_once(REQUESTS_WITH_A_KEY_OF_A_DEVICE)
        .holds_the_keys_at(&mac.world.places().socket);
    let ended = mac.presses_the_icon_on(PAGE).ended();
    mac.lock();
    fs::remove_file(mac.world.places().socket).unwrap();
    ended
}

fn ends_without_the_server(mac: &ConnectedMac) -> EndedAsking {
    mac.server.does(|_request| Doing::NotReached);
    let ended = mac.presses_the_icon_on(PAGE).ended();
    mac.server.does(|_request| Doing::AsAlways);
    ended
}

fn ends_after_the_connection(mac: &ConnectedMac) -> EndedAsking {
    mac.presses_the_icon_on(PAGE).ended()
}

const ENDS_WITHOUT_A_LOGIN: [EndWithoutALogin; 9] = [
    EndWithoutALogin {
        ends: |mac| ends_by(mac, Kept::refuse),
        error: "device-refused",
        message: "승인이 거절됐어요",
        refused: Refusal::DeviceRefused,
    },
    EndWithoutALogin {
        ends: ends_too_soon_after_a_refusal,
        error: "device-not-asked",
        message: "승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있어요",
        refused: Refusal::DeviceNotAsked,
    },
    EndWithoutALogin {
        ends: |mac| {
            ends_by(mac, |kept| {
                kept.waiting().unwrap().state = StateOfAnApproval::Ended;
            })
        },
        error: "device-did-not-answer",
        message: "10분 안에 승인을 받지 못했어요. 확장을 열어 둔 뒤 다시 눌러 주세요",
        refused: Refusal::DeviceDidNotAnswer,
    },
    EndWithoutALogin {
        ends: |mac| ends_by(mac, |kept| kept.answer_with(r#"{"notGiven":"no-login"}"#)),
        error: "device-cannot-give",
        message: "답한 기기의 금고에 이 사이트의 계정이 없어요",
        refused: Refusal::DeviceCannotGive,
    },
    EndWithoutALogin {
        ends: |mac| ends_by(mac, |kept| kept.answer_with("{}")),
        error: "answer-not-opened",
        message: "받은 승인을 열 수 없어요. 다시 눌러 승인을 청해 주세요",
        refused: Refusal::AnswerNotOpened,
    },
    EndWithoutALogin {
        ends: ends_without_the_server,
        error: "server-not-reached",
        message: "승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요",
        refused: Refusal::ServerNotReached,
    },
    EndWithoutALogin {
        ends: ends_by_a_lock_of_the_screen,
        error: "screen-locked",
        message: "이 컴퓨터의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못했어요. 화면 잠금을 풀고 다시 눌러 주세요",
        refused: Refusal::ScreenLocked,
    },
    EndWithoutALogin {
        ends: ends_beside_an_older_process,
        error: "older-process",
        message: "업데이트하기 전의 vault가 아직 키를 열어 두고 있어요. 터미널에서 vault key lock을 실행해 키를 닫은 뒤 다시 눌러 주세요",
        refused: Refusal::OlderProcess,
    },
    EndWithoutALogin {
        ends: |mac| ends_by(mac, |kept| kept.device_is_ended = true),
        error: "connection-ended",
        message: "이 컴퓨터의 명령 연결이 끊겼어요. 다시 연결하려면 확장의 회사 계정 페이지를 열어 주세요",
        refused: Refusal::ConnectionEnded,
    },
];

const END_AFTER_THE_CONNECTION: EndWithoutALogin = EndWithoutALogin {
    ends: ends_after_the_connection,
    error: "not-connected",
    message: "이 컴퓨터의 명령 연결이 끊겼어요. 금고를 잠금 해제해 채워 주세요",
    refused: Refusal::NotConnected,
};

fn last_line_of(mac: &ConnectedMac) -> LineOfALogin {
    mac.world.lines_of_logins().pop().unwrap()
}

fn assert_the_last_line_is_that_of_a_refusal(mac: &ConnectedMac, refused: Refusal) {
    let line = last_line_of(mac);
    assert_eq!(line.refused, Some(refused));
    assert_eq!(line.by, None);
    assert_eq!(line.page, PAGE);
}

#[test]
fn an_asking_that_ends_without_a_login_says_why_and_leaves_one_line_with_the_same_word() {
    let mac = ConnectedMac::new();
    let ends = ENDS_WITHOUT_A_LOGIN
        .iter()
        .chain([&END_AFTER_THE_CONNECTION]);
    for (count, end) in ends.enumerate() {
        let ended = (end.ends)(&mac);

        assert_eq!(
            ended.last_line,
            Some(line_with_the_error(end.error, end.message))
        );
        assert_eq!(ended.faults, Vec::<String>::new(), "{}", end.error);
        let lines = mac.world.lines_of_the_record();
        assert_eq!(lines.len(), count + 1, "{}", end.error);
        assert!(lines[count].contains(&format!(r#""refused":"{}""#, end.error)));
        assert_the_last_line_is_that_of_a_refusal(&mac, end.refused);
    }
}

#[test]
fn an_asking_that_reads_minutes_out_of_range_or_no_settings_leaves_one_line() {
    for (settings, refused) in [
        (r#"{"loginMinutes":0}"#, Refusal::MinutesOutOfRange),
        ("no settings", Refusal::Failed),
    ] {
        let mac = ConnectedMac::new();
        mac.world.write_the_settings(settings);

        mac.presses_the_icon_on(PAGE).ended();

        assert_eq!(mac.world.lines_of_the_record().len(), 1);
        assert_the_last_line_is_that_of_a_refusal(&mac, refused);
    }
}

#[test]
fn an_asking_that_is_withdrawn_leaves_one_line_that_says_so() {
    let mac = ConnectedMac::new();

    mac.asks_a_device_for_the_login_of(PAGE);

    assert_eq!(mac.world.lines_of_the_record().len(), 1);
    assert_the_last_line_is_that_of_a_refusal(&mac, Refusal::Withdrawn);
}

#[test]
fn a_connection_that_ends_while_an_asking_waits_is_taken_away() {
    let mac = ConnectedMac::new();

    ends_by(&mac, |kept| kept.device_is_ended = true).assert_it_ended_with("connection-ended");

    assert!(!mac.is_connected());
}

#[test]
fn a_connection_that_ended_before_the_asking_is_taken_away() {
    let mac = ConnectedMac::new();
    mac.server.with(|kept| kept.device_is_ended = true);

    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_ended_with("not-connected");

    assert!(!mac.is_connected());
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn an_asking_on_a_locked_mac_sends_no_request_and_leaves_the_connection() {
    let mac = ConnectedMac::new();
    mac.screen.locks();

    let ended = mac.presses_the_icon_on(PAGE).ended();

    ended.assert_it_ended_with("screen-locked");
    assert_eq!(ended.events, Vec::<String>::new());
    assert_eq!(mac.server.requests(), Vec::<String>::new());
    assert!(mac.is_connected());
}

#[test]
fn an_asking_that_waits_ends_at_a_lock_and_sends_no_request_after_it() {
    let mac = ConnectedMac::new();
    let screen = mac.screen.clone();
    mac.server.does(move |request| {
        if request.method == "GET" {
            screen.locks();
        }
        Doing::AsAlways
    });

    mac.presses_the_icon_on(PAGE)
        .ended()
        .assert_it_ended_with("screen-locked");

    let methods: Vec<String> = mac.server.with(|kept| {
        kept.received
            .iter()
            .map(|received| received.request.method.clone())
            .collect()
    });
    assert_eq!(methods, ["POST", "GET"]);
    assert!(mac.is_connected());
}

#[test]
fn an_asking_that_read_its_answer_ends_at_a_lock_before_it_opens_it() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    let screen = mac.screen.clone();
    mac.server.with(move |kept| {
        kept.answer_with(&answer_with_the_login_at(PAGE));
        kept.does_from_now_on(move |request| {
            if request.method == "GET" {
                screen.locks();
            }
            Doing::AsAlways
        });
    });

    let ended = asking.ended();

    ended.assert_it_ended_with("screen-locked");
    let last_request = mac.server.requests().pop().unwrap();
    assert!(last_request.starts_with("GET "), "{last_request}");
    let state = mac.approvals()[0].state.clone();
    assert!(matches!(state, StateOfAnApproval::Given(_)));
    assert!(mac.has_no_process_that_goes_on());
    assert!(mac.is_connected());
}

#[test]
fn a_login_of_a_device_and_the_same_one_from_the_process_leave_a_line_each() {
    let mac = ConnectedMac::new();
    mac.world.set_the_time(datetime!(2026-12-25 09:00 UTC));
    mac.is_given_the_login_for(PAGE);
    mac.world.set_the_time(datetime!(2026-12-25 09:05 UTC));
    mac.fills_without_a_device(PAGE);

    let lines = mac.world.lines_of_logins();

    assert_eq!(mac.world.lines_of_the_record().len(), 2);
    let told: Vec<_> = lines
        .iter()
        .map(|line| {
            (
                line.time.as_str(),
                line.page.as_str(),
                line.by,
                line.refused,
            )
        })
        .collect();
    assert_eq!(
        told,
        [
            ("2026-12-25T09:00:00Z", PAGE, Some(By::Device), None),
            ("2026-12-25T09:05:00Z", PAGE, Some(By::Held), None),
        ]
    );
    assert_ne!(lines[0].id, lines[1].id);
    assert_eq!(
        mac.world.lines_of_the_record()[1],
        format!(
            r#"{{"act":"login","id":"{}","time":"2026-12-25T09:05:00Z","page":"{PAGE}","by":"held","refused":null}}"#,
            lines[1].id
        )
    );
    for line in lines {
        assert_eq!(line.id.len(), 16);
        assert!(line.id.chars().all(|digit| digit.is_ascii_hexdigit()));
    }
}

#[test]
fn an_asking_keeps_the_newest_10000_lines_and_closes_the_record_file_to_others() {
    let mac = ConnectedMac::new();
    let record_file = mac.world.places().record_file;
    fs::write(&record_file, numbered_lines(1..=MOST_LINES)).unwrap();
    fs::set_permissions(&record_file, Permissions::from_mode(0o644)).unwrap();

    ends_by(&mac, Kept::refuse);

    let lines = mac.world.lines_of_the_record();
    assert_eq!(lines.len(), 10_000);
    assert_eq!(lines[0], "line 2");
    assert_the_last_line_is_that_of_a_refusal(&mac, Refusal::DeviceRefused);
    let mode = fs::metadata(record_file).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);
}

fn make_the_record_file_one_that_cannot_be_written(mac: &ConnectedMac) -> String {
    let record_file = mac.world.places().record_file;
    fs::remove_file(&record_file).unwrap_or_default();
    fs::create_dir(&record_file).unwrap();
    line_with_the_error(
        "not-recorded",
        &format!(
            "기록 파일에 쓰지 못해 계정을 받지 않았어요: {}",
            record_file.display()
        ),
    )
}

#[test]
fn an_asking_that_cannot_be_recorded_asks_no_device_and_gives_no_held_login() {
    for is_held in [false, true] {
        let mac = ConnectedMac::new();
        if is_held {
            mac.is_given_the_login_for(PAGE);
        }
        let requests = mac.server.requests();
        let last_line = make_the_record_file_one_that_cannot_be_written(&mac);

        let ended = mac.presses_the_icon_on(PAGE).ended();

        assert_eq!(ended.last_line, Some(last_line), "{is_held}");
        assert_eq!(mac.server.requests(), requests, "{is_held}");
    }
}

#[test]
fn a_login_whose_line_can_no_longer_be_written_is_neither_given_nor_held() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    let last_line = make_the_record_file_one_that_cannot_be_written(&mac);

    mac.answer_at(&[PAGE], &answer_with_the_login_at(PAGE));

    assert_eq!(asking.ended().last_line, Some(last_line));
    assert!(mac.has_no_process_that_goes_on());
}

#[test]
fn a_refusal_that_cannot_be_recorded_keeps_its_reason_and_names_the_record_file() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    make_the_record_file_one_that_cannot_be_written(&mac);

    mac.server.with(Kept::refuse);

    let ended = asking.ended();
    ended.assert_it_ended_with("device-refused");
    let record_file = mac.world.places().record_file;
    assert_eq!(ended.faults.len(), 1);
    assert!(ended.faults[0].contains(&record_file.display().to_string()));
}
