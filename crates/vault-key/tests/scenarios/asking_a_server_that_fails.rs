#![cfg(test)]

use crate::permissions_that_are_kept::is_of_a_look;
use crate::run_that_asks::{
    as_always, ConnectedMac, EndedRun, LINE_OF_AN_ENDED_CONNECTION, LINE_OF_THE_SERVER,
};
use crate::server_of_approvals::Received;
use crate::server_of_the_tests::{Doing, Kept, ServerOfTheTests};
use crate::support::{names_of, when, Recorded, Reply};
use std::fs;
use std::mem;
use std::time::{Duration, Instant, SystemTime};

const TIME_IN_WHICH_THE_SECOND_REQUEST_COUNTS_AS_UNANSWERED: Duration = Duration::from_secs(20);
const TIME_IN_WHICH_THE_LINE_COMES: Duration = Duration::from_secs(25);
const MESSAGE_OF_A_RUN_THAT_ASKS_TOO_SOON: &str = "키를 열지 못했습니다. 승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있습니다.";

fn assert_it_asked_at_the_mac(mac: &ConnectedMac, ended: &EndedRun) {
    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_THE_SERVER]);
    assert_eq!(mac.world.prompts().len(), 1);
}

fn first_question_of(mac: &ConnectedMac, does: impl Fn() -> Doing + Send + 'static) {
    let mut has_asked = false;
    mac.server.does(move |request| {
        if is_of_a_look(request) || mem::replace(&mut has_asked, true) {
            as_always(request)
        } else {
            does()
        }
    });
}

fn each_request_about_an_approval(mac: &ConnectedMac, does: impl Fn() -> Doing + Send + 'static) {
    mac.server.does(move |request| {
        if is_of_a_look(request) {
            as_always(request)
        } else {
            does()
        }
    });
}

fn first_about_an_approval(kept: &Kept) -> &Received {
    kept.received
        .iter()
        .find(|received| !is_of_a_look(&received.request))
        .unwrap()
}

fn nonces_of(mac: &ConnectedMac) -> Vec<String> {
    mac.server.with(|kept| {
        kept.received
            .iter()
            .filter(|received| received.request.method == "POST")
            .map(|received| received.question().nonce)
            .collect()
    })
}

#[test]
fn a_run_withdraws_the_approval_that_a_run_before_it_left() {
    let mac = ConnectedMac::new();
    mac.leave_an_approval_of(&["first"]);

    mac.is_given(&["second"]);

    let approvals = mac.approvals();
    assert_eq!(approvals.len(), 2);
    assert!(approvals[0].is_withdrawn);
    assert_eq!(approvals[1].names(), ["second"]);
    let mut nonces = nonces_of(&mac);
    nonces.sort_unstable();
    nonces.dedup();
    assert_eq!(nonces.len(), 3);
}

fn refusals_for(reason: &str, beside: &str) -> [String; 3] {
    let error = format!(r#""error":{{"code":"{reason}","message":"The request is refused."}}"#);
    let reason = format!(r#""reason":"{reason}""#);
    [
        format!("{{{reason},{beside}}}"),
        format!("{{{error},{beside}}}"),
        format!("{{{error},{reason},{beside}}}"),
    ]
}

#[test]
fn a_run_withdraws_the_approval_that_a_refusal_names_in_each_of_its_forms() {
    for refusal in refusals_for("another-state", r#""id":"one-that-waits""#) {
        let mac = ConnectedMac::new();
        let body = refusal.clone();
        first_question_of(&mac, move || Doing::Instead(Reply::of(409, &body)));

        mac.is_given(&["first"]);

        let requests = mac.server.requests_about_approvals();
        assert_eq!(
            requests[..3],
            [
                "POST /api/approvals",
                "DELETE /api/approvals/one-that-waits",
                "POST /api/approvals",
            ],
            "{refusal}"
        );
        assert_eq!(mac.world.prompts(), Vec::<String>::new());
    }
}

#[test]
fn a_run_withdraws_nothing_after_a_refusal_for_another_reason_in_each_of_its_forms() {
    for refusal in refusals_for("keys-are-taken", r#""id":"one-that-waits""#) {
        let mac = ConnectedMac::new();
        let body = refusal.clone();
        first_question_of(&mac, move || Doing::Instead(Reply::of(409, &body)));

        let ended = mac.starts(&["first"]).ended();

        assert_it_asked_at_the_mac(&mac, &ended);
        assert_eq!(
            mac.server.requests_about_approvals(),
            ["POST /api/approvals"],
            "{refusal}"
        );
    }
}

#[test]
fn a_run_signs_once_more_with_the_time_that_a_refusal_gives_in_each_of_its_forms() {
    let ten_minutes = Duration::from_secs(600);
    let time = {
        let mac = ConnectedMac::new();
        mac.server.with(move |kept| kept.is_behind_by = ten_minutes);
        time_of_the_server(&mac)
    };
    for refusal in refusals_for("not-recognized", &format!(r#""time":{time}"#)) {
        let mac = ConnectedMac::new();
        mac.server.with(move |kept| kept.is_behind_by = ten_minutes);
        let body = refusal.clone();
        first_question_of(&mac, move || Doing::Instead(Reply::of(401, &body)));

        mac.is_given(&["first"]);

        let requests = times_of_the_requests(&mac, |request| !is_of_a_look(request));
        assert_eq!(requests[1].0, time.to_string(), "{refusal}");
        assert_eq!(mac.server.count_of("POST"), 2);
    }
}

#[test]
fn a_run_asks_at_the_mac_when_a_withdrawal_is_not_answered() {
    let mac = ConnectedMac::new();
    mac.leave_an_approval_of(&["first"]);
    mac.server.does(|request| match request.method.as_str() {
        "DELETE" => Doing::Held,
        _another => Doing::AsAlways,
    });

    let ended = mac.starts(&["first"]).ended();

    assert_it_asked_at_the_mac(&mac, &ended);
    assert_eq!(mac.server.count_of("POST"), 2);
    let withdrawn_at = mac.server.with(|kept| kept.received.last().unwrap().at);
    assert!(withdrawn_at.elapsed() < Duration::from_secs(15));
}

#[test]
fn a_run_asks_twice_with_two_questions_when_no_answer_comes_and_then_at_the_mac() {
    let mac = ConnectedMac::new();
    each_request_about_an_approval(&mac, || Doing::Held);
    let started_at = Instant::now();

    let ended = mac.starts(&["first"]).ended();

    let since_the_start = started_at.elapsed();
    let first_at = mac.server.with(|kept| first_about_an_approval(kept).at);
    let passed = first_at.elapsed();
    assert_it_asked_at_the_mac(&mac, &ended);
    assert!(
        since_the_start >= TIME_IN_WHICH_THE_SECOND_REQUEST_COUNTS_AS_UNANSWERED,
        "{since_the_start:?}"
    );
    assert!(passed < TIME_IN_WHICH_THE_LINE_COMES, "{passed:?}");
    let nonces = nonces_of(&mac);
    assert_eq!(nonces.len(), 2);
    assert_ne!(nonces[0], nonces[1]);
}

#[test]
fn a_run_takes_an_approval_that_the_server_tells_after_9_seconds() {
    let mac = ConnectedMac::new();
    first_question_of(&mac, || Doing::AnsweredAfter(Duration::from_secs(9)));

    let run = mac.starts(&["first"]);
    mac.press_yes_at(&["first"]);
    let ended = run.ended();

    ended.succeeded();
    assert_eq!(mac.server.count_of("POST"), 1);
    assert!(!ended.lines.contains(&LINE_OF_THE_SERVER.to_owned()));
}

#[test]
fn a_run_asks_once_more_when_its_first_request_or_the_answer_to_it_was_lost() {
    for (is_the_answer_lost, each_is_removed) in [(false, vec![true]), (true, vec![true, true])] {
        let mac = ConnectedMac::new();
        first_question_of(&mac, move || {
            if is_the_answer_lost {
                Doing::DoneAndCut
            } else {
                Doing::NotReached
            }
        });
        let run = mac.starts(&["first"]);
        let last = each_is_removed.len();
        when(|| mac.approvals().len() == last && mac.names_that_wait() == ["first"]);

        mac.press_yes();

        run.ended().succeeded();
        assert_eq!(mac.world.prompts(), Vec::<String>::new());
        let removed: Vec<bool> = mac
            .approvals()
            .iter()
            .map(|approval| approval.is_withdrawn)
            .collect();
        assert_eq!(removed, each_is_removed);
    }
}

#[test]
fn an_approval_that_no_run_knows_of_waits_until_the_next_run_withdraws_it() {
    let mac = ConnectedMac::new();
    mac.world.refuse_the_next_prompts();
    mac.server.does(|_request| Doing::DoneAndCut);
    assert!(mac.starts(&["first"]).ended().status.is_err());
    assert_eq!(mac.names_that_wait(), ["first"]);

    mac.server.does(as_always);
    let run = mac.starts(&["second"]);
    mac.until_an_approval_of(&["second"]);

    assert!(mac.approvals()[0].is_withdrawn);
    run.cut();
}

#[test]
fn a_run_asks_at_the_mac_after_an_answer_that_it_has_no_behavior_for() {
    let elsewhere = ServerOfTheTests::with_the_clock(SystemTime::now);
    let address = elsewhere.address();
    let another_state = r#"{"reason":"another-state","id":"one-that-waits"}"#;
    let replies: [(u16, &str, &[&str]); 5] = [
        (503, r#"{"reason":"a-service-is-away"}"#, &["POST"]),
        (404, "", &["POST"]),
        (201, r#"{"endsAt":"2100-01-01T00:00:00Z"}"#, &["POST"]),
        (409, another_state, &["POST", "DELETE", "POST"]),
        (307, "", &["POST"]),
    ];
    for (status, body, requests) in replies {
        let mac = ConnectedMac::new();
        let location = (String::from("location"), format!("{address}/api/approvals"));
        mac.server
            .does(move |request| match request.method.as_str() {
                "POST" => Doing::Instead(Reply {
                    headers: vec![location.clone()],
                    ..Reply::of(status, body)
                }),
                _another => Doing::AsAlways,
            });

        let ended = mac.starts(&["first"]).ended();

        assert_it_asked_at_the_mac(&mac, &ended);
        let methods: Vec<String> = mac.server.with(|kept| {
            kept.received
                .iter()
                .filter(|received| !is_of_a_look(&received.request))
                .map(|received| received.request.method.clone())
                .collect()
        });
        assert_eq!(methods, requests, "{status}");
    }
    assert_eq!(elsewhere.requests(), Vec::<String>::new());
}

#[test]
fn a_run_that_can_ask_neither_its_server_nor_at_the_mac_names_the_enrollment() {
    let mac = ConnectedMac::new();
    fs::remove_file(mac.world.places().presence_file).unwrap();
    mac.server.does(|_request| Doing::NotReached);

    let ended = mac.starts(&["first"]).ended();

    assert_eq!(ended.lines, [LINE_OF_THE_SERVER]);
    assert!(ended.status.unwrap_err().contains("vault key enroll"));
    assert!(!ended.started.exists());
}

#[test]
fn a_run_right_after_a_refusal_ends_and_says_when_it_may_ask() {
    let mac = ConnectedMac::new();
    let refused = mac.starts(&["first"]);
    mac.press_no_at(&["first"]);
    assert!(refused.ended().status.is_err());
    mac.world.set_minutes_after_the_start(1);

    let ended = mac.starts(&["first"]).ended();

    ended.failed_with(MESSAGE_OF_A_RUN_THAT_ASKS_TOO_SOON);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(mac.approvals().len(), 1);
}

#[test]
fn a_run_whose_asking_device_ended_asks_at_the_mac_and_the_next_one_asks_no_server() {
    let mac = ConnectedMac::new();
    mac.server.with(|kept| kept.device_is_ended = true);

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_AN_ENDED_CONNECTION]);
    assert_eq!(mac.world.prompts().len(), 1);
    assert_eq!(mac.server.looks_for_permissions(), 1);
    mac.lock();
    mac.starts(&["first"]).ended().succeeded();
    assert_eq!(mac.server.requests().len(), 1);
}

fn times_of_the_requests(
    mac: &ConnectedMac,
    counts: fn(&Recorded) -> bool,
) -> Vec<(String, Option<u16>)> {
    mac.server.with(move |kept| {
        kept.received
            .iter()
            .filter(|received| counts(&received.request))
            .map(|received| (received.request.header("vault-time"), received.status))
            .collect()
    })
}

fn time_of_the_server(mac: &ConnectedMac) -> u64 {
    mac.server
        .with(|kept| kept.now())
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

#[test]
fn a_run_with_a_wrong_clock_learns_that_its_asking_device_ended_from_the_second_answer() {
    let mac = ConnectedMac::new();
    mac.server.with(|kept| {
        kept.device_is_ended = true;
        kept.is_behind_by = Duration::from_secs(600);
    });

    let ended = mac.starts(&["first"]).ended();

    ended.succeeded();
    assert_eq!(ended.lines, [LINE_OF_AN_ENDED_CONNECTION]);
    let requests = times_of_the_requests(&mac, is_of_a_look);
    assert_eq!(requests.len(), 2);
    assert_eq!(requests[1].0, time_of_the_server(&mac).to_string());
    assert_eq!(mac.server.looks_for_permissions(), 2);
    assert_eq!(mac.world.prompts().len(), 1);
    assert!(!mac.is_connected());
}

#[test]
fn a_run_with_a_wrong_clock_signs_once_more_and_then_always_with_the_time_of_the_server() {
    let mac = ConnectedMac::new();
    mac.server
        .with(|kept| kept.is_behind_by = Duration::from_secs(600));

    mac.is_given(&["first"]);

    let requests = times_of_the_requests(&mac, |request| !is_of_a_look(request));
    let time = time_of_the_server(&mac).to_string();
    assert_eq!(requests[0].1, Some(401));
    assert!(requests.len() >= 4);
    for (time_of_the_request, status) in &requests[1..] {
        assert_eq!(time_of_the_request, &time);
        assert_ne!(*status, Some(401));
    }
}

#[test]
fn a_run_whose_asking_device_ends_while_it_waits_ends() {
    let mac = ConnectedMac::new();
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);

    mac.server.with(|kept| kept.device_is_ended = true);

    run.ended().failed_with("키를 열지 못했습니다. 이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.");
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert!(!mac.is_connected());
}

#[test]
fn a_signal_before_the_approval_is_known_ends_the_run_and_the_next_one_withdraws_it() {
    let mac = ConnectedMac::new();
    each_request_about_an_approval(&mac, || Doing::DoneAndHeld);
    let run = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let signaled_at = Instant::now();

    let ended = run.cut();

    assert!(signaled_at.elapsed() < Duration::from_secs(5));
    assert!(ended.status.is_err());
    assert!(!ended.started.exists());
    assert_eq!(
        mac.server.requests_about_approvals(),
        ["POST /api/approvals"]
    );
    mac.server.does(as_always);
    mac.ask_and_withdraw(names_of(&["second"]));
    assert!(mac.approvals()[0].is_withdrawn);
}

#[test]
fn a_run_follows_no_redirect_while_it_waits_and_when_it_removes_its_approval() {
    let elsewhere = ServerOfTheTests::with_the_clock(SystemTime::now);
    let address = elsewhere.address();
    let mac = ConnectedMac::new();
    let mut redirects_left = 5;
    let mut redirects = move |request: &Recorded| {
        if request.method == "GET" && redirects_left == 0 || request.method == "POST" {
            return Doing::AsAlways;
        }
        if request.method == "GET" {
            redirects_left -= 1;
        }
        Doing::Instead(Reply {
            headers: vec![(
                String::from("location"),
                format!("{address}{}", request.target),
            )],
            ..Reply::of(307, "")
        })
    };
    mac.server.does(move |request| redirects(request));

    mac.is_given(&["first"]);

    assert!(mac.server.count_of("GET") >= 6);
    assert_eq!(mac.server.count_of("DELETE"), 1);
    assert_eq!(elsewhere.requests(), Vec::<String>::new());
}
