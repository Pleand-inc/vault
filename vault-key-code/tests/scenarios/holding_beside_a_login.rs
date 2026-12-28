#![cfg(test)]

use crate::home_of_the_user::{parts_without_a_helper, Home, LINE_OF_OPEN_KEYS};
use std::fs;
use std::io;
use std::thread::{self, JoinHandle};
use std::time::SystemTime;
use vault_key::agent;
use vault_key::asking_keys::{AskingKey, AskingKeys};
use vault_key::client::{self, State};
use vault_key::connection::Connection;
use vault_key::login_of_a_device::{HandedLogin, LoginOfADevice};

const PAGE: &str = "https://shop.example.com";
const ASKING_DEVICE: &str = "0b9f6d51-2f0c-4f43-9a53-000000000001";
const MINUTES_OF_A_LOGIN: i64 = 15;

fn connect_the_commands_of(home: &Home) {
    let no_key = || AskingKey {
        key: String::new(),
        public_key: String::new(),
    };
    let connection = Connection {
        server: String::from("https://server.example"),
        person: String::from("0b9f6d51-2f0c-4f43-9a53-000000000002"),
        device: String::from(ASKING_DEVICE),
        question_key: String::new(),
        keys: AskingKeys {
            encryption: no_key(),
            signature: no_key(),
        },
    };
    let text = serde_json::to_vec(&connection).unwrap();
    fs::write(home.places().connection_file, text).unwrap();
}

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
            password: String::from("password of the login").into(),
        },
        minutes: MINUTES_OF_A_LOGIN.into(),
        device: String::from(ASKING_DEVICE),
    });
    serving
}

#[test]
fn a_hold_beside_a_held_login_and_no_key_opens_the_keys_and_the_login_is_held_no_more() {
    let home = Home::with_a_vault();
    connect_the_commands_of(&home);
    let serving = process_that_holds_the_login_of_the_page(&home);
    assert!(home.holds_a_login_of(PAGE));
    assert!(matches!(
        client::state(&home.places().socket),
        Ok(State::HeldForALoginAlone)
    ));

    let (_holding, line) = home.holding();

    assert_eq!(line, LINE_OF_OPEN_KEYS);
    assert_eq!(home.errors_of_the_hold(), "");
    serving.join().unwrap();
    assert!(home.keys_are_open());
    assert!(!home.holds_a_login_of(PAGE));
}
