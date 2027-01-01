#![cfg(test)]

use crate::mac_of_two_accounts::{given_by_the_further_account, mac_of_two_accounts};
use crate::permissions_that_are_kept::is_of_a_look;
use crate::run_that_asks::{as_always, ConnectedMac, LINE_OF_ANOTHER_RUN, LINE_OF_THE_SERVER};
use crate::server_of_the_tests::{Doing, StateOfAnApproval};
use crate::support::{when, Reply};
use std::fs::{File, TryLockError};
use std::thread;
use std::time::Duration;

const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(400);
const MESSAGE_OF_A_WAIT_THAT_WAS_TOO_LONG: &str = "키를 열지 못했습니다. 이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝난 뒤 다시 실행하세요.";

fn a_run_has_its_turn(mac: &ConnectedMac) -> bool {
    let turn = File::open(mac.world.places().turn_file).unwrap();
    matches!(turn.try_lock(), Err(TryLockError::WouldBlock))
}

#[test]
fn three_runs_of_one_key_ask_once_and_two_of_them_say_once_that_they_wait() {
    let mac = ConnectedMac::new();
    let mut runs = [(); 3].map(|()| mac.starts(&["first"]));
    mac.until_an_approval_of(&["first"]);
    when(|| {
        let mut waiting = 0;
        for run in &mut runs {
            waiting += usize::from(run.has_told(LINE_OF_ANOTHER_RUN));
        }
        waiting == 2
    });

    mac.press_yes();

    let mut lines_of_waiting = Vec::new();
    for run in runs {
        let ended = run.ended();
        ended.succeeded();
        let count = ended
            .lines
            .iter()
            .filter(|line| *line == LINE_OF_ANOTHER_RUN)
            .count();
        lines_of_waiting.push(count);
    }
    lines_of_waiting.sort_unstable();
    assert_eq!(lines_of_waiting, [0, 1, 1]);
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn a_run_adds_its_approval_after_that_of_the_run_before_it_was_given() {
    let mac = ConnectedMac::new();
    let first = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut second = mac.starts(&["second"]);
    second.until_it_told(LINE_OF_ANOTHER_RUN);
    assert_eq!(mac.server.count_of("POST"), 1);

    mac.press_yes();
    mac.press_yes_at(&["second"]);

    first.ended().succeeded();
    second.ended().succeeded();
    assert_eq!(mac.server.names_of_each_question(), [["first"], ["second"]]);
}

#[test]
fn a_run_waits_for_another_that_asks_a_different_account() {
    let (mac, further) = mac_of_two_accounts();
    mac.has_recorded_a_run_with(given_by_the_further_account("private"));
    let first = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut second = mac.starts(&["private"]);
    second.until_it_told(LINE_OF_ANOTHER_RUN);
    assert!(further.was_asked_for_no_approval());

    mac.press_yes();
    further.press_yes_at(&["private"]);

    first.ended().succeeded();
    second.ended().succeeded();
}

#[test]
fn a_run_that_waited_for_another_asks_at_the_mac_when_the_connection_ended_meanwhile() {
    let mac = ConnectedMac::new();
    let first = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut second = mac.starts(&["second"]);
    second.until_it_told(LINE_OF_ANOTHER_RUN);

    mac.server.with(|kept| kept.device_is_ended = true);

    assert!(first.ended().status.is_err());
    second.ended().succeeded();
    assert_eq!(mac.server.count_of("POST"), 1);
    let prompts = mac.world.prompts();
    assert_eq!(prompts.len(), 1);
    assert!(prompts[0].contains("second"));
}

#[test]
fn a_run_outlasts_the_prompt_of_the_run_before_it_and_asks_when_it_ended() {
    let mac = ConnectedMac::new();
    mac.let_the_process_of_the_keys_start_slowly();
    mac.world.hold_the_next_prompts();
    let mut has_answered = false;
    mac.server.does(move |request| {
        if is_of_a_look(request) || std::mem::replace(&mut has_answered, true) {
            return as_always(request);
        }
        Doing::InsteadAfter(
            Duration::from_secs(2),
            Reply::of(503, r#"{"reason":"a-service-is-away"}"#),
        )
    });
    let mut first = mac.starts(&["first"]);
    when(|| mac.server.count_of("POST") == 1);
    let mut second = mac.starts(&["second"]);
    second.until_it_told(LINE_OF_ANOTHER_RUN);
    first.until_it_told(LINE_OF_THE_SERVER);
    when(|| mac.world.prompts().len() == 1);
    when(|| a_run_has_its_turn(&mac));

    mac.world.set_minutes_after_the_start(11);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(second.goes_on());
    assert_eq!(mac.server.count_of("POST"), 1);
    mac.world.refuse_the_next_prompts();
    mac.world.let_the_held_prompts_end();

    assert!(first.ended().status.is_err());
    mac.press_yes_at(&["second"]);
    second.ended().succeeded();
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_run_gives_up_after_it_waited_10_minutes_for_the_other_runs() {
    let mac = ConnectedMac::new();
    let nobody_answers = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut waiting = Vec::new();
    for (minutes, name) in [(1, "second"), (2, "third")] {
        mac.world.set_minutes_after_the_start(minutes);
        let mut run = mac.starts(&[name]);
        run.until_it_told(LINE_OF_ANOTHER_RUN);
        waiting.push((name, minutes, run));
    }

    mac.world.set_minutes_after_the_start(10);
    assert!(nobody_answers.ended().status.is_err());
    when(|| !mac.names_that_wait().is_empty());
    let asking = mac.names_that_wait();
    let place = usize::from(asking == ["second"]);
    let (_name, began_after, gives_up) = waiting.remove(place);
    let (_name, _began_after, still_asks) = waiting.remove(0);
    mac.world
        .set_seconds_after_the_start((began_after + 10) * 60 - 1);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(gives_up.goes_on());
    mac.world.set_minutes_after_the_start(began_after + 10);

    gives_up
        .ended()
        .failed_with(MESSAGE_OF_A_WAIT_THAT_WAS_TOO_LONG);
    assert_eq!(mac.server.count_of("POST"), 2);
    assert_eq!(mac.world.prompts(), Vec::<String>::new());
    assert_eq!(mac.names_that_wait(), asking);
    still_asks.cut();
}

#[test]
fn a_signal_ends_a_run_that_waits_for_another_and_that_one_goes_on_asking() {
    let mac = ConnectedMac::new();
    let first = mac.starts(&["first"]);
    mac.until_an_approval_of(&["first"]);
    let mut second = mac.starts(&["second"]);
    second.until_it_told(LINE_OF_ANOTHER_RUN);

    let ended = second.cut();

    assert!(ended.status.is_err());
    assert!(!ended.started.exists());
    assert_eq!(mac.server.count_of("POST"), 1);
    assert_eq!(mac.server.count_of("DELETE"), 0);
    assert_eq!(mac.approvals()[0].state, StateOfAnApproval::Waits);
    mac.press_yes();
    first.ended().succeeded();
}
