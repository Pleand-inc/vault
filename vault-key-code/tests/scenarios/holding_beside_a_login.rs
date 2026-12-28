#![cfg(test)]

use crate::asking_a_device::{ServerThatRefusesEachApproval, ASKING_DEVICE};
use crate::home_of_the_user::{parts_without_a_helper, Home, LINE_OF_OPEN_KEYS};
use std::io;
use std::thread::{self, JoinHandle};
use std::time::SystemTime;
use vault_key::agent;
use vault_key::client::{self, State};
use vault_key::login_of_a_device::{HandedLogin, LoginOfADevice};

const PAGE: &str = "https://shop.example.com";
const PASSWORD_OF_THE_LOGIN: &str = "password of the login";
const MINUTES_OF_A_LOGIN: i64 = 15;

fn process_that_holds_the_login_of_the_page(home: &Home) -> JoinHandle<()> {
    let places = home.places();
    let listener = agent::listener_at(&places.socket).unwrap().unwrap();
    let serving = thread::spawn(move || {
        let parts = parts_without_a_helper(places, SystemTime::now);
        agent::serve(&listener, &parts, &mut io::sink()).unwrap();
    });
    home.hand_over_the_login(HandedLogin {
        page: String::from(PAGE),
        login: LoginOfADevice {
            url: String::from(PAGE),
            username: None,
            password: String::from(PASSWORD_OF_THE_LOGIN).into(),
        },
        minutes: MINUTES_OF_A_LOGIN.into(),
        device: String::from(ASKING_DEVICE),
    });
    serving
}

#[test]
fn a_hold_beside_a_held_login_opens_the_keys_and_the_next_press_of_the_icon_adds_an_approval() {
    let home = Home::with_a_vault();
    let server = ServerThatRefusesEachApproval::new();
    home.connect_the_commands_to(&server);
    let serving = process_that_holds_the_login_of_the_page(&home);
    let before = home.last_line_of_a_press_of_the_icon_on(PAGE);
    assert!(before.contains(PASSWORD_OF_THE_LOGIN), "{before}");
    assert!(!server.added_an_approval());
    assert!(matches!(
        client::state(&home.places().socket),
        Ok(State::HeldForALoginAlone)
    ));

    let (_holding, line) = home.holding();

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.errors_of_the_hold(), "");
    serving.join().unwrap();
    assert!(home.keys_are_open());
    let after = home.last_line_of_a_press_of_the_icon_on(PAGE);
    assert!(after.contains("device-refused"), "{after}");
    assert!(server.added_an_approval());
}
