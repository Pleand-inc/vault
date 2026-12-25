#![cfg(test)]

use crate::connected_mac::asking_device;
use crate::run_that_asks::ConnectedMac;
use crate::support::{asker_in, start_agent_in, when, SurroundingsOfARun, ToldOfARun, World};
use std::os::unix::net::UnixStream;
use std::sync::mpsc::{self, Receiver, Sender as Teller};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use vault_key::asking_a_device::Asker;
use vault_key::login_of_a_device::{HandedLogin, LoginOfADevice};
use vault_key::protocol::{Answer, Ask};
use vault_key::record::LineOfALogin;
use vault_key::sender::Sender;
use vault_key::signals::Heard;

pub const PAGE: &str = "https://shop.example.com";
pub const USER_NAME: &str = "main@shop.example.com";
pub const PASSWORD_OF_THE_LOGIN: &str = "password of 본점 5ecret";
pub const EVENT_OF_THE_TURN: &str = r#"{"event":"login-waits-for-its-turn"}"#;
pub const EVENT_OF_THE_APPROVAL: &str = r#"{"event":"login-waits-for-an-approval"}"#;
pub const LINE_WITH_THE_LOGIN: &str =
    r#"{"ok":true,"username":"main@shop.example.com","password":"password of 본점 5ecret"}"#;
const TIME_IN_WHICH_AN_ASKING_ENDS: Duration = Duration::from_secs(40);
const PAUSE_BETWEEN_LOOKS: Duration = Duration::from_millis(5);

pub fn answer_with_the_login_at(address: &str) -> String {
    format!(
        r#"{{"login":{{"url":"{address}","username":"{USER_NAME}","password":"{PASSWORD_OF_THE_LOGIN}"}}}}"#
    )
}

pub fn line_with_the_error(error: &str, message: &str) -> String {
    format!(r#"{{"ok":false,"error":"{error}","message":"{message}"}}"#)
}

pub struct AskingThatGoesOn {
    asking: JoinHandle<(Option<String>, Vec<String>)>,
    told: Receiver<ToldOfARun>,
    events: Vec<String>,
    ends: Teller<()>,
}

pub struct EndedAsking {
    pub events: Vec<String>,
    pub last_line: Option<String>,
    pub faults: Vec<String>,
}

impl EndedAsking {
    pub fn assert_it_gave_the_login(&self) {
        assert_eq!(self.last_line.as_deref(), Some(LINE_WITH_THE_LOGIN));
        assert_eq!(self.faults, Vec::<String>::new());
    }

    pub fn assert_it_ended_with(&self, error: &str) {
        let last_line = self.last_line.as_deref().unwrap();
        let start = format!(r#"{{"ok":false,"error":"{error}","#);
        assert!(last_line.starts_with(&start), "{last_line}");
    }
}

impl AskingThatGoesOn {
    pub fn goes_on(&self) -> bool {
        !self.asking.is_finished()
    }

    pub fn until_it_told(&mut self, event: &str) {
        when(|| {
            self.events
                .extend(self.told.try_iter().map(|told| told.text()));
            self.events.iter().any(|told| told == event)
        });
    }

    pub fn ended(self) -> EndedAsking {
        let deadline = Instant::now() + TIME_IN_WHICH_AN_ASKING_ENDS;
        while self.goes_on() {
            assert!(Instant::now() < deadline, "the asking goes on");
            thread::sleep(PAUSE_BETWEEN_LOOKS);
        }
        let (last_line, faults) = self.asking.join().unwrap();
        let told = self.told.try_iter().map(|told| told.text());
        EndedAsking {
            events: self.events.into_iter().chain(told).collect(),
            last_line,
            faults,
        }
    }

    pub fn withdrawn(mut self) -> EndedAsking {
        self.ends = mpsc::channel().0;
        let ended = self.ended();
        assert_eq!(ended.last_line, None);
        ended
    }
}

impl ConnectedMac {
    pub fn presses_the_icon_on(&self, page: &str) -> AskingThatGoesOn {
        let folder = self.world.folder.clone();
        let helper = self.screen.presence();
        let roots = self.roots.clone();
        let page = page.to_owned();
        let (ends, told_by_an_end) = mpsc::channel();
        let (answered_for, _nobody_asks) = mpsc::channel();
        let (tells, told) = mpsc::channel();
        let asking = thread::spawn(move || {
            let start = || {
                start_agent_in(folder.clone(), Sender::with_roots(roots.clone()).unwrap());
                Ok(())
            };
            let asker = Asker {
                helper,
                ..asker_in(&folder)
            };
            let heard = Heard {
                told_by_an_end,
                answered_for,
            };
            let end = asker
                .ask_for_the_login_of(&page, (&SurroundingsOfARun { start, told: tells }, heard));
            let last_line = end
                .last_line
                .map(|line| serde_json::to_string(&line).unwrap());
            (last_line, end.faults)
        });
        AskingThatGoesOn {
            asking,
            told,
            events: Vec::new(),
            ends,
        }
    }

    pub fn is_given_the_login_for(&self, page: &str) {
        let asking = self.presses_the_icon_on(page);
        self.answer_at(&[page], &answer_with_the_login_at(page));
        asking.ended().assert_it_gave_the_login();
    }

    pub fn fills_without_a_device(&self, page: &str) {
        let requests = self.server.requests();
        self.presses_the_icon_on(page)
            .ended()
            .assert_it_gave_the_login();
        assert_eq!(self.server.requests(), requests);
    }

    pub fn asks_a_device_for_the_login_of(&self, page: &str) {
        let asked = self.server.count_of("POST");
        let asking = self.presses_the_icon_on(page);
        self.until_an_approval_of(&[page]);
        assert_eq!(self.server.count_of("POST"), asked + 1);
        asking.withdrawn();
    }

    pub fn has_no_process_that_goes_on(&self) -> bool {
        UnixStream::connect(self.world.places().socket).is_err()
    }
}

pub fn handed_login(address: &str, page: &str, minutes: i64) -> HandedLogin {
    HandedLogin {
        page: page.to_owned(),
        login: LoginOfADevice {
            url: address.to_owned(),
            username: Some(USER_NAME.to_owned().into()),
            password: PASSWORD_OF_THE_LOGIN.to_owned().into(),
        },
        minutes: minutes.into(),
        device: asking_device().device,
    }
}

pub fn give_login(page: &str) -> Ask {
    Ask::GiveLogin {
        page: page.to_owned(),
    }
}

impl World {
    pub fn hold_the_login_of(&self, page: &str) {
        let answer = self.ask(&Ask::TakeLogin(handed_login(page, page, 15)));
        assert_eq!(answer, Answer::LoginHeld);
    }

    pub fn holds_the_login_of(&self, page: &str) -> bool {
        self.ask(&give_login(page)) != Answer::NoLoginHeld
    }

    pub fn lines_of_logins(&self) -> Vec<LineOfALogin> {
        self.lines_of_the_record()
            .iter()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }
}
