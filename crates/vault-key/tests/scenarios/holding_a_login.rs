#![cfg(test)]

use crate::asking_that_goes_on::{
    answer_with_the_login_at, give_login, handed_login, PAGE, PASSWORD_OF_THE_LOGIN, USER_NAME,
};
use crate::connected_mac::{asking_device, connect_the_commands};
use crate::key_of_a_device::{handed, key_from_a_device};
use crate::keys_of_devices_in_the_process::words_of_the_state;
use crate::process_before_the_logins::ProcessBeforeTheLogins;
use crate::run_that_asks::{ConnectedMac, AN_ADDRESS, LINE_OF_THE_SERVER};
use crate::server_of_the_tests::Doing;
use crate::standing::standing_of;
use crate::support::{
    ask_on, names_of, no_service, service, text_of_the_answer_to, when, Reply, World,
};
use std::fs;
use std::thread;
use std::time::{Duration, Instant};
use vault_key::client::{self, State};
use vault_key::login_of_a_device::{HandedLogin, LoginToFill};
use vault_key::protocol::{Answer, Ask};
use vault_key::record::By;

const TIME_TO_GIVE_UP: Duration = Duration::from_secs(15);
const TIME_IN_WHICH_NOTHING_HAPPENS: Duration = Duration::from_millis(400);

fn login_to_fill() -> LoginToFill {
    LoginToFill {
        username: Some(USER_NAME.to_owned().into()),
        password: PASSWORD_OF_THE_LOGIN.to_owned().into(),
    }
}

fn connected_world() -> World {
    let world = World::new();
    connect_the_commands(&world.places().connection_file, "https://server.example");
    world.start_agent(no_service());
    world
}

#[test]
fn the_process_gives_a_login_that_it_took_to_each_program_for_its_origin_alone() {
    let world = connected_world();
    let page = "https://www.shop.example.com";
    let mut connection = world.connect();

    let handed = Ask::TakeLogin(handed_login(PAGE, page, 15));
    let taken = text_of_the_answer_to(&mut connection, &serde_json::to_string(&handed).unwrap());
    let given = ask_on(&mut connection, &give_login(page));
    let of_its_address = ask_on(&mut connection, &give_login(PAGE));
    drop(connection);
    let given_to_a_second_program = world.ask(&give_login(page));

    assert_eq!(taken, "{\"answer\":\"login-held\"}\n");
    assert_eq!(given, Answer::Login(login_to_fill()));
    assert_eq!(given_to_a_second_program, Answer::Login(login_to_fill()));
    assert_eq!(of_its_address, Answer::NoLoginHeld);
    assert_eq!(world.prompts(), Vec::<String>::new());
    assert_eq!(world.lines_of_the_record().len(), 2);
    let lines = world.lines_of_logins();
    assert_eq!(lines.len(), 2);
    for line in lines {
        assert_eq!((line.page.as_str(), line.by), (page, Some(By::Held)));
        assert_eq!(line.refused, None);
    }
}

#[test]
fn a_login_that_does_not_fit_or_has_minutes_out_of_range_is_not_taken() {
    let world = connected_world();
    let mut connection = world.connect();
    let of_a_part_of_a_minute = HandedLogin {
        minutes: serde_json::from_str("1.5").unwrap(),
        ..handed_login(PAGE, PAGE, 1)
    };
    for handed in [
        handed_login("https://bank.example.com", PAGE, 15),
        handed_login(PAGE, PAGE, 0),
        handed_login(PAGE, PAGE, 481),
        of_a_part_of_a_minute,
    ] {
        let described = format!("{handed:?}");

        let answer = ask_on(&mut connection, &Ask::TakeLogin(handed));

        assert_eq!(answer, Answer::LoginNotTaken, "{described}");
        assert_eq!(
            ask_on(&mut connection, &give_login(PAGE)),
            Answer::NoLoginHeld,
            "{described}"
        );
    }
}

#[test]
fn a_request_to_take_a_login_may_be_longer_than_64_kib() {
    let world = connected_world();
    let mut handed = handed_login(PAGE, PAGE, 15);
    handed.login.password = "p".repeat(100 * 1024).into();

    assert_eq!(world.ask(&Ask::TakeLogin(handed)), Answer::LoginHeld);
}

#[test]
fn the_answer_with_a_login_holds_its_user_name_and_its_password_and_no_more_of_it() {
    let world = connected_world();
    let handed = handed_login("https://shop.example.com/account", PAGE, 15);
    assert_eq!(world.ask(&Ask::TakeLogin(handed)), Answer::LoginHeld);

    let given = text_of_the_answer_to(
        &mut world.connect(),
        r#"{"ask":"give-login","page":"https://shop.example.com"}"#,
    );

    assert_eq!(
        given,
        format!(
            "{{\"answer\":\"login\",\"username\":\"{USER_NAME}\",\"password\":\"{PASSWORD_OF_THE_LOGIN}\"}}\n"
        )
    );
}

#[test]
fn a_login_that_is_given_anew_takes_the_place_of_the_one_before() {
    let world = connected_world();
    world.hold_the_login_of(PAGE);
    let mut handed = handed_login(PAGE, PAGE, 15);
    handed.login.username = None;

    world.ask(&Ask::TakeLogin(handed));

    let Answer::Login(given) = world.ask(&give_login(PAGE)) else {
        panic!("no login is held");
    };
    assert!(given.username.is_none());
}

#[test]
fn a_login_is_held_for_its_minutes_which_a_press_does_not_lengthen() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    for minutes in [5, 14] {
        mac.world.set_minutes_after_the_start(minutes);
        mac.fills_without_a_device(PAGE);
    }

    mac.world.set_minutes_after_the_start(16);

    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn a_login_is_held_for_the_minutes_of_its_question() {
    let mac = ConnectedMac::new();
    mac.world.write_the_settings(r#"{"loginMinutes":5}"#);
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    mac.world.write_the_settings(r#"{"loginMinutes":60}"#);
    mac.answer_at(&[PAGE], &answer_with_the_login_at(PAGE));
    asking.ended().assert_it_gave_the_login();

    mac.world.set_minutes_after_the_start(6);

    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn the_minutes_in_which_a_mac_sleeps_count_for_a_held_login() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);

    mac.world.set_minutes_after_the_start(20);

    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn a_login_beside_open_keys_and_a_run_leaves_both_as_they_are() {
    let service = service(|_request| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.world.start_agent_for(&service);
    let run = mac.world.grant_of(&names_of(&["first"])).unwrap();
    let window = || match client::state(&mac.world.places().socket).unwrap() {
        State::Open { window, .. } => window.unwrap().unix_time,
        State::Closed
        | State::HeldForALoginAlone
        | State::HeldForARunAlone
        | State::HeldByAnOlderProcess
        | State::HeldByAProcessThatTakesNoKeys(_) => panic!("the keys are not open"),
    };
    let until = window();
    mac.world.set_minutes_after_the_start(10);

    mac.is_given_the_login_for(PAGE);

    assert_eq!(window(), until);
    assert_eq!(run.sends_after_bearer("/v1/models").unwrap().status, 200);
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_held_login_is_given_while_the_screen_is_locked() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    mac.screen.locks();

    mac.fills_without_a_device(PAGE);
}

#[test]
fn a_held_login_is_given_for_no_other_origin() {
    let mac = ConnectedMac::new();
    let page = "https://www.shop.example.com";
    let asking = mac.presses_the_icon_on(page);
    mac.answer_at(&[page], &answer_with_the_login_at(PAGE));
    asking.ended().assert_it_gave_the_login();

    for another in [
        PAGE,
        "https://pay.shop.example.com",
        "https://www.shop.example.com:8443",
    ] {
        mac.asks_a_device_for_the_login_of(another);
    }
    mac.fills_without_a_device(page);
}

#[test]
fn an_asking_of_a_mac_that_is_not_connected_gives_no_held_login() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    fs::remove_file(mac.world.places().connection_file).unwrap();

    let ended = mac.presses_the_icon_on(PAGE).ended();

    ended.assert_it_ended_with("not-connected");
    assert!(!ended.last_line.unwrap().contains(USER_NAME));
}

#[test]
fn an_asking_of_another_asking_device_gets_no_login_of_the_one_before() {
    const ANOTHER_DEVICE: &str = "3f1f7c1e-6d0f-4a2b-8f5c-0a9b8c7d6e5f";
    let mac = ConnectedMac::new();
    let connection_file = mac.world.places().connection_file;
    let connection = fs::read_to_string(&connection_file).unwrap();
    let device = asking_device().device;
    let of_another_device = connection.replace(&device, ANOTHER_DEVICE);
    fs::write(&connection_file, of_another_device).unwrap();
    mac.world.start_agent(no_service());
    let handed = HandedLogin {
        device: ANOTHER_DEVICE.to_owned(),
        ..handed_login(PAGE, PAGE, 15)
    };
    assert_eq!(mac.world.ask(&Ask::TakeLogin(handed)), Answer::LoginHeld);
    assert!(mac.world.holds_the_login_of(PAGE));

    fs::write(&connection_file, connection).unwrap();

    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn a_login_of_a_connection_that_was_away_for_one_request_is_not_held_any_more() {
    let world = connected_world();
    world.hold_the_login_of(PAGE);
    let connection_file = world.places().connection_file;
    let connection = fs::read(&connection_file).unwrap();
    fs::remove_file(&connection_file).unwrap();
    let mut program = world.connect();

    let while_it_is_away = ask_on(&mut program, &give_login(PAGE));
    fs::write(&connection_file, connection).unwrap();
    let after_it_is_back = ask_on(&mut program, &give_login(PAGE));

    assert_eq!(while_it_is_away, Answer::NoLoginHeld);
    assert_eq!(after_it_is_back, Answer::NoLoginHeld);
}

#[test]
fn any_request_drops_a_login_of_another_connection() {
    for line in [r#"{"ask":"state"}"#, "a request that it does not know"] {
        let world = connected_world();
        world.hold_the_login_of(PAGE);
        let connection_file = world.places().connection_file;
        let connection = fs::read(&connection_file).unwrap();
        fs::remove_file(&connection_file).unwrap();
        let mut program = world.connect();

        text_of_the_answer_to(&mut program, line);
        fs::write(&connection_file, connection).unwrap();

        assert_eq!(
            ask_on(&mut program, &give_login(PAGE)),
            Answer::NoLoginHeld,
            "{line}"
        );
    }
}

#[test]
fn a_lock_ends_the_holding_of_a_login() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);

    mac.lock();

    mac.asks_a_device_for_the_login_of(PAGE);
}

#[test]
fn a_login_that_is_given_after_a_lock_is_held_from_then_on() {
    let mac = ConnectedMac::new();
    let asking = mac.presses_the_icon_on(PAGE);
    mac.until_an_approval_of(&[PAGE]);
    mac.lock();
    mac.answer_at(&[PAGE], &answer_with_the_login_at(PAGE));
    asking.ended().assert_it_gave_the_login();

    mac.world.set_minutes_after_the_start(10);

    mac.fills_without_a_device(PAGE);
    assert_eq!(mac.server.count_of("POST"), 1);
}

#[test]
fn a_run_asks_a_device_for_its_key_beside_a_held_login_and_says_nothing_of_it() {
    let mac = ConnectedMac::new();
    mac.is_given_the_login_for(PAGE);
    let run = mac.starts(&["first"]);

    mac.press_yes_at(&["first"]);

    let ended = run.ended();
    ended.succeeded();
    let told = ended.lines.join("\n");
    assert!(!told.contains(PAGE) && !told.contains(USER_NAME), "{told}");
    mac.fills_without_a_device(PAGE);
}

#[test]
fn a_login_is_held_after_the_last_key_of_the_process_closed() {
    let mac = ConnectedMac::new();
    mac.world.write_the_settings(r#"{"keyMinutes":5}"#);
    mac.is_given(&["first"]);
    mac.is_given_the_login_for(PAGE);
    mac.world.set_minutes_after_the_start(10);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);

    mac.fills_without_a_device(PAGE);
    assert!(matches!(
        client::state(&mac.world.places().socket),
        Ok(State::HeldForALoginAlone)
    ));
}

#[test]
fn a_process_whose_last_login_ended_ends() {
    let world = World::new();
    connect_the_commands(&world.places().connection_file, "https://server.example");
    let agent = world.start_agent(no_service());
    world.hold_the_login_of(PAGE);
    thread::sleep(TIME_IN_WHICH_NOTHING_HAPPENS);
    assert!(!agent.is_finished());

    world.set_minutes_after_the_start(15);

    when(|| agent.is_finished());
}

#[test]
fn a_run_at_the_mac_opens_the_keys_beside_a_held_login_and_leaves_it_held() {
    for a_code_started_the_process in [false, true] {
        let mac = ConnectedMac::new();
        if a_code_started_the_process {
            mac.world.start_holding(no_service());
            mac.world.set_minutes_after_the_start(475);
        }
        mac.is_given_the_login_for(PAGE);
        if a_code_started_the_process {
            mac.world.set_minutes_after_the_start(485);
        }
        mac.server.does(|_request| Doing::NotReached);

        let ended = mac.starts(&["first"]).ended();

        ended.succeeded();
        assert_eq!(ended.lines, [LINE_OF_THE_SERVER]);
        assert_eq!(mac.world.prompts().len(), 1);
        mac.fills_without_a_device(PAGE);
    }
}

#[test]
fn a_standing_address_opens_the_keys_beside_a_held_login_and_leaves_it_held() {
    let service = service(|_request| Reply::of(200, ""));
    let mac = ConnectedMac::for_the(&service);
    mac.is_given_the_login_for(PAGE);

    let (stood, watch) = standing_of(&mac.world, &["first"], &service);
    watch.until_it_stands();

    assert_eq!(stood.send_with_the_token("/v1/models").unwrap().status, 200);
    assert_eq!(mac.world.prompts().len(), 1);
    mac.fills_without_a_device(PAGE);
}

#[test]
fn an_asking_waits_for_the_end_of_an_older_process_that_nothing_uses_and_then_asks() {
    let mac = ConnectedMac::new();
    let older = ProcessBeforeTheLogins::that_ends_by_itself_after(Duration::from_secs(8))
        .listens_at(&mac.world.places().socket);
    let asking = mac.presses_the_icon_on(PAGE);
    when(|| older.goes_on_for() > Duration::from_secs(7));
    assert_eq!(mac.server.count_of("POST"), 0);

    mac.until_an_approval_of(&[PAGE]);
    assert!(older.has_ended());
    mac.answer_at(&[PAGE], &answer_with_the_login_at(PAGE));

    asking.ended().assert_it_gave_the_login();
    assert!(!older.was_told_to_close());
}

#[test]
fn an_asking_gives_up_on_an_older_process_that_goes_on_or_holds_an_open_key() {
    for older in [
        ProcessBeforeTheLogins::that_goes_on(),
        ProcessBeforeTheLogins::with_keys_opened_at_the_mac(),
        ProcessBeforeTheLogins::with_a_key_of_a_device(),
    ] {
        let mac = ConnectedMac::new();
        let older = older.listens_at(&mac.world.places().socket);
        let started_at = Instant::now();

        let ended = mac.presses_the_icon_on(PAGE).ended();

        ended.assert_it_ended_with("older-process");
        assert!(started_at.elapsed() < TIME_TO_GIVE_UP);
        assert_eq!(mac.server.requests(), Vec::<String>::new());
        assert!(!older.has_ended());
        assert!(!older.was_told_to_close());
    }
}

#[test]
fn an_asking_fills_beside_an_open_key_of_a_process_of_another_file_and_leaves_its_window() {
    let mac = ConnectedMac::new();
    let mut process = mac.world.a_file_named_vault_key_holds_the_keys();
    let open_first = Ask::Open {
        name: String::from("first"),
    };
    assert_eq!(mac.world.ask(&open_first), Answer::Opened);
    let before = words_of_the_state(&mac.world);

    mac.is_given_the_login_for(PAGE);

    assert!(process.goes_on());
    assert_eq!(words_of_the_state(&mac.world), before);
    mac.world.set_minutes_after_the_start(479);
    let run_of_first = Ask::RunWithoutAPerson {
        names: names_of(&["first"]),
        program: None,
    };
    let answer = mac.world.ask(&run_of_first);
    assert!(matches!(answer, Answer::Run { .. }), "{answer:?}");
    mac.world.set_minutes_after_the_start(481);
    when(|| !process.goes_on());
    assert_eq!(mac.world.prompts().len(), 1);
}

#[test]
fn a_held_login_and_a_key_of_a_device_end_each_at_its_own_time() {
    let world = connected_world();
    world.hold_the_login_of(PAGE);
    world.take(vec![handed(key_from_a_device("first", AN_ADDRESS))]);

    world.set_minutes_after_the_start(15);

    assert!(!world.holds_the_login_of(PAGE));
    let run = Ask::RunWithoutAPerson {
        names: names_of(&["first"]),
        program: None,
    };
    assert!(matches!(world.ask(&run), Answer::Run { .. }));
}
