#![cfg(test)]

use crate::home_of_the_user::{order_of, parts_without_a_helper, Home};
use crate::support::base64_of;
use crate::written_program::write_a_program;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Deserialize;
use std::fs;
use std::io::{self, BufReader, Read};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::{Duration, SystemTime};
use vault_key::asking::{self, AskerOfARun};
use vault_key::asking_a_device::Asker;
use vault_key::asking_keys::{AskingKey, AskingKeys};
use vault_key::client::Surroundings;
use vault_key::connection::Connection;
use vault_key::enclave::HelperProgram;
use vault_key::http::{length_in, read_head, write_an_answer_of_its_own};
use vault_key::news::News;
use vault_key::signals::Heard;

pub const ASKING_DEVICE: &str = "95b44589-d482-4ca4-afbd-728eb4dc3d1e";
const REQUEST_THAT_ADDS_AN_APPROVAL: &str = "POST /api/approvals";
const KEY_WRAPPED_BY_THE_EXTENSION: &str =
    include_str!("../../../vault-key/tests/fixtures/question-key-by-the-extension.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WrappedKey {
    encryption_public_key: String,
    person: String,
    question_key: String,
}

fn wrapped_key() -> WrappedKey {
    serde_json::from_str(KEY_WRAPPED_BY_THE_EXTENSION).unwrap()
}

pub fn public_key_of_the_tests() -> Vec<u8> {
    STANDARD
        .decode(wrapped_key().encryption_public_key)
        .unwrap()
}

pub struct ServerThatRefusesEachApproval {
    address: String,
    requests: Receiver<String>,
}

fn request_answered_on(mut connection: TcpStream) -> String {
    let mut reader = BufReader::new(connection.try_clone().unwrap());
    let head = read_head(&mut reader).unwrap();
    let length = length_in(&head.headers).unwrap().unwrap_or(0);
    io::copy(&mut reader.take(length), &mut io::sink()).unwrap();
    let (status, answer) = match head.method.as_str() {
        "POST" => (201, r#"{"id":"1","endsAt":"2100-01-01T00:00:00Z"}"#),
        "GET" => (200, r#"{"state":"refused","answer":null}"#),
        _ => (200, ""),
    };
    write_an_answer_of_its_own(&mut connection, status, answer).unwrap();
    format!("{} {}", head.method, head.target)
}

impl ServerThatRefusesEachApproval {
    pub fn new() -> Self {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let address = format!("http://{}", listener.local_addr().unwrap());
        let (tells, requests) = mpsc::channel();
        thread::spawn(move || {
            for connection in listener.incoming() {
                if tells
                    .send(request_answered_on(connection.unwrap()))
                    .is_err()
                {
                    return;
                }
            }
        });
        Self { address, requests }
    }

    pub fn added_an_approval(&self) -> bool {
        let time_to_tell = Duration::from_millis(200);
        self.requests
            .recv_timeout(time_to_tell)
            .is_ok_and(|request| request == REQUEST_THAT_ADDS_AN_APPROVAL)
    }
}

struct WaitsForADevice;

impl Surroundings for WaitsForADevice {
    fn start_the_agent(&self) -> io::Result<()> {
        Err(io::Error::other("no process is to be started"))
    }

    fn tell(&self, news: &News) {
        assert!(
            matches!(
                news,
                News::WaitsForAnApproval { .. } | News::LoginWaitsForAnApproval
            ),
            "a request of a device told: {news}"
        );
    }

    fn wait(&self, _pause: Duration, _goes_on: &dyn Fn() -> bool) {}

    fn is_told_to_end(&self) -> bool {
        false
    }
}

impl Home {
    pub fn connect_the_commands_to(&self, server: &ServerThatRefusesEachApproval) {
        let wrapped = wrapped_key();
        let key = || AskingKey {
            key: String::new(),
            public_key: wrapped.encryption_public_key.clone(),
        };
        let connection = Connection {
            server: server.address.clone(),
            person: wrapped.person,
            device: String::from(ASKING_DEVICE),
            question_key: wrapped.question_key,
            keys: AskingKeys {
                encryption: key(),
                signature: key(),
            },
        };
        fs::write(
            self.places().connection_file,
            serde_json::to_vec(&connection).unwrap(),
        )
        .unwrap();
    }

    fn asker(&self) -> Asker {
        let program = self.folder.join("helper-of-the-asking-keys");
        write_a_program(
            &program,
            &format!(
                "/bin/cat > /dev/null\n\
                 case \"$1\" in\n\
                 open) echo '{{\"opened\":\"{}\"}}' ;;\n\
                 sign) echo '{{\"signature\":\"{}\"}}' ;;\n\
                 *) exit 1 ;;\n\
                 esac",
                base64_of(&[9; 32]),
                base64_of(&[9; 64])
            ),
        );
        let places = self.places();
        Asker {
            sender: parts_without_a_helper(self.places(), SystemTime::now).sender,
            places,
            helper: HelperProgram {
                program,
                words: Vec::new(),
            },
            clock: Box::new(SystemTime::now),
        }
    }

    pub fn status_of_a_run_on_a_connected_mac(&self, name: &str) -> Result<u8, asking::Failure> {
        let (_ends, told_by_an_end) = mpsc::channel();
        let (answered_for, _nobody_asks) = mpsc::channel();
        let (gives, heard) = mpsc::channel();
        gives
            .send(Heard {
                told_by_an_end,
                answered_for,
            })
            .unwrap();
        let asker = AskerOfARun {
            asker: self.asker(),
            hear_signals: Box::new(move || Ok(heard.try_recv().unwrap())),
        };
        asker.run(&order_of(name), &WaitsForADevice)
    }

    pub fn last_line_of_a_press_of_the_icon_on(&self, page: &str) -> String {
        let (_ends, told_by_an_end) = mpsc::channel();
        let (answered_for, _nobody_asks) = mpsc::channel();
        let heard = Heard {
            told_by_an_end,
            answered_for,
        };
        let end = self
            .asker()
            .ask_for_the_login_of(page, (&WaitsForADevice, heard));
        serde_json::to_string(&end.last_line).unwrap()
    }
}
