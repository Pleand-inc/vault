use crate::address::a_login_of_the_address_fits;
use crate::places::time_of_a_login_of;
use serde::{Deserialize, Serialize};
use serde_json::Number;
use std::fmt;
use std::time::SystemTime;
use zeroize::Zeroizing;

const REASON_OF_A_VAULT_WITHOUT_THE_LOGIN: &str = "no-login";

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct LoginOfADevice {
    pub url: String,
    #[serde(deserialize_with = "Option::deserialize")]
    pub username: Option<Zeroizing<String>>,
    pub password: Zeroizing<String>,
}

#[derive(Clone, Deserialize, Serialize, PartialEq, Eq)]
pub struct LoginToFill {
    pub username: Option<Zeroizing<String>>,
    pub password: Zeroizing<String>,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct HandedLogin {
    pub page: String,
    pub login: LoginOfADevice,
    pub minutes: Number,
    pub device: String,
}

pub enum AnswerWithALogin {
    Login(LoginOfADevice),
    NoLogin,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
enum Plaintext {
    Login(LoginOfADevice),
    NotGiven(String),
}

impl fmt::Debug for LoginToFill {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a login")
    }
}

impl fmt::Debug for HandedLogin {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "a login for {} for {} minutes",
            self.page, self.minutes
        )
    }
}

impl LoginOfADevice {
    fn fits(&self, page: &str) -> bool {
        !self.password.is_empty() && a_login_of_the_address_fits(&self.url, page)
    }

    #[must_use]
    pub fn to_fill(&self) -> LoginToFill {
        LoginToFill {
            username: self.username.clone(),
            password: self.password.clone(),
        }
    }
}

#[must_use]
pub fn answer_to_a_page(opened: &[u8], page: &str) -> Option<AnswerWithALogin> {
    match serde_json::from_slice(opened).ok()? {
        Plaintext::Login(login) => login.fits(page).then_some(AnswerWithALogin::Login(login)),
        Plaintext::NotGiven(reason) => {
            (reason == REASON_OF_A_VAULT_WITHOUT_THE_LOGIN).then_some(AnswerWithALogin::NoLogin)
        }
    }
}

struct HeldLogin {
    page: String,
    device: String,
    login: LoginToFill,
    until: SystemTime,
}

impl HandedLogin {
    fn held_from(self, now: SystemTime) -> Option<HeldLogin> {
        let time = time_of_a_login_of(self.minutes.as_i64()?)?;
        self.login.fits(&self.page).then(|| HeldLogin {
            login: self.login.to_fill(),
            page: self.page,
            device: self.device,
            until: now + time,
        })
    }
}

#[derive(Default)]
pub struct LoginsOfDevices {
    held: Vec<HeldLogin>,
}

impl LoginsOfDevices {
    pub fn hold_when_it_fits(&mut self, handed: HandedLogin, now: SystemTime) -> bool {
        let Some(new) = handed.held_from(now) else {
            return false;
        };
        self.held.retain(|held| held.page != new.page);
        self.held.push(new);
        true
    }

    pub fn drop_those_that_ended(&mut self, now: SystemTime) {
        self.held.retain(|held| now < held.until);
    }

    pub fn drop_those_of_others_than(&mut self, device: Option<&str>) {
        self.held
            .retain(|held| Some(held.device.as_str()) == device);
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.held.is_empty()
    }

    #[must_use]
    pub fn asked_for(&self, page: &str) -> Option<LoginToFill> {
        self.held
            .iter()
            .find(|held| held.page == page)
            .map(|held| held.login.clone())
    }
}
