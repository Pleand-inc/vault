#![cfg(test)]

use crate::mac_of_two_accounts::{
    given_by_the_further_account, mac_of_two_accounts, FurtherAccount,
};
use crate::run_that_asks::{ConnectedMac, EndedRun};
use crate::server_of_the_tests::{Doing, Kept, StateOfAnApproval};
use crate::support::Reply;

const LINE_THAT_IT_WAITS: &str = "name@home.example 계정: private의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.";
const LINE_OF_THE_SERVER: &str = "name@home.example 계정: 승인을 청할 서버에 연결하지 못했습니다. 이 컴퓨터의 인증으로 키를 엽니다.";
const LINE_OF_THE_END: &str = "name@home.example 계정: 이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.";
const ANSWER_WITH_SEVERAL_KEYS: &str =
    r#"{"notGiven":[{"name":"private","environment":null,"reason":"two-keys"}]}"#;

fn mac_whose_further_account_gave_private() -> (ConnectedMac, FurtherAccount) {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    (mac, further)
}

#[test]
fn each_line_that_goes_on_about_a_further_account_begins_with_its_address() {
    let (mac, further) = mac_whose_further_account_gave_private();
    let run = mac.starts(&["private"]);
    further.press_yes_at(&["private"]);
    assert_eq!(run.ended().lines, [LINE_THAT_IT_WAITS]);
    mac.lock();

    further.server.does(|_request| Doing::NotReached);
    assert_eq!(mac.starts(&["private"]).ended().lines, [LINE_OF_THE_SERVER]);

    further.server.does(|_request| Doing::AsAlways);
    further.server.with(|kept| kept.device_is_ended = true);
    let mut run = mac.starts(&["private"]);
    run.until_it_told(LINE_OF_THE_END);
    mac.until_an_approval_of(&["private"]);
    run.cut();
}

fn ends_by((mac, further): (&ConnectedMac, &FurtherAccount), act: fn(&mut Kept)) -> EndedRun {
    let run = mac.starts(&["private"]);
    further.until_an_approval_of(&["private"]);
    further.server.with(act);
    run.ended()
}

struct EndOfAnApproval {
    comes_by: fn(&mut Kept),
    sentence: &'static str,
}

const ENDS_OF_AN_APPROVAL: [EndOfAnApproval; 5] = [
    EndOfAnApproval {
        comes_by: |kept| {
            kept.refuse();
            kept.forget_the_refusal();
        },
        sentence: "승인이 거절됐습니다.",
    },
    EndOfAnApproval {
        comes_by: |kept| kept.waiting().unwrap().state = StateOfAnApproval::Ended,
        sentence: "10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요.",
    },
    EndOfAnApproval {
        comes_by: |kept| kept.answer_with("no JSON"),
        sentence: "받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요.",
    },
    EndOfAnApproval {
        comes_by: |kept| kept.answer_with(ANSWER_WITH_SEVERAL_KEYS),
        sentence: "답한 기기의 금고에 여러 개 있는 키입니다: private. 하나만 남기세요. 그 뒤에 다시 실행하세요.",
    },
    EndOfAnApproval {
        comes_by: |kept| kept.device_is_ended = true,
        sentence: "이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.",
    },
];

#[test]
fn each_line_of_an_end_about_a_further_account_begins_with_its_address() {
    let (mac, further) = mac_whose_further_account_gave_private();
    for EndOfAnApproval { comes_by, sentence } in ENDS_OF_AN_APPROVAL {
        ends_by((&mac, &further), comes_by).failed_with(&format!(
            "name@home.example 계정: 키를 열지 못했습니다. {sentence}"
        ));
    }
}

#[test]
fn the_line_that_a_further_account_may_not_be_asked_yet_begins_with_its_address() {
    let (mac, further) = mac_whose_further_account_gave_private();
    further
        .server
        .does(|_request| Doing::Instead(Reply::of(429, r#"{"reason":"asked-too-often"}"#)));

    mac.starts(&["private"]).ended().failed_with(
        "name@home.example 계정: 키를 열지 못했습니다. 승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있습니다.",
    );
}

#[test]
fn no_line_about_the_first_account_beside_a_further_one_names_an_account() {
    let (mac, _further) = mac_of_two_accounts();
    let refused = mac.starts(&["first"]);
    mac.press_no_at(&["first"]);
    let refused = refused.ended();
    mac.server.with(Kept::forget_the_refusal);

    mac.server.does(|_request| Doing::NotReached);
    let not_reached = mac.starts(&["first"]).ended();
    mac.lock();

    mac.server.does(|_request| Doing::AsAlways);
    mac.server.with(|kept| kept.device_is_ended = true);
    let after_its_end = mac.starts(&["first"]).ended();

    let lines = [refused.lines, not_reached.lines, after_its_end.lines].concat();
    assert_eq!(lines.len(), 3);
    for line in lines.iter().chain(&refused.status.err()) {
        assert!(!line.contains("계정: "), "{line}");
    }
}

#[test]
fn the_line_of_a_key_that_no_account_has_names_no_account() {
    let (mac, further) = mac_of_two_accounts();
    let run = mac.starts(&["absent"]);

    mac.press_yes_at(&["absent"]);
    further.press_yes_at(&["absent"]);

    run.ended().failed_with(
        "키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.",
    );
}
