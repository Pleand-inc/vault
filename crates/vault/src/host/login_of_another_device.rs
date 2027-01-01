use super::messages::Message;
use super::vault_of_the_commands::VaultOfTheCommands;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::io::{self, BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Stdio};
use std::sync::mpsc::{self, Sender, SyncSender};
use std::thread;

const PART_THAT_ASKS: [&str; 2] = ["login", "ask"];
const STATUS_OF_A_REFUSED_PAGE: i32 = 2;

#[derive(Serialize)]
struct Asked {
    page: String,
}

#[derive(Deserialize, Serialize)]
pub struct Login {
    username: Option<String>,
    password: String,
}

#[derive(Deserialize)]
enum Waiting {
    #[serde(rename = "login-waits-for-its-turn")]
    ForItsTurn,
    #[serde(rename = "login-waits-for-an-approval")]
    ForAnApproval,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Line {
    Waits { event: Waiting },
    Refused { error: String, message: String },
    Given(Login),
}

type Heard = Sender<Option<Message>>;

struct Asking {
    id: Option<Box<RawValue>>,
    program: Child,
    heard: Heard,
}

pub struct Askings {
    vault: VaultOfTheCommands,
    inputs: Vec<ChildStdin>,
    heard: Heard,
}

fn no_login() -> Message {
    Message::failure("failed", "계정을 받지 못했어요. 다시 눌러 주세요")
}

fn event_of(waiting: &Waiting) -> Message {
    Message::event(match waiting {
        Waiting::ForItsTurn => "login-waits-for-its-turn",
        Waiting::ForAnApproval => "login-waits-for-an-approval",
    })
}

fn started_for(
    page: String,
    vault: &VaultOfTheCommands,
) -> io::Result<(Child, Option<ChildStdin>)> {
    let line = serde_json::to_string(&Asked { page })?;
    let mut program = vault
        .as_the_part(&PART_THAT_ASKS)?
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let mut input = program.stdin.take();
    if let Some(input) = &mut input {
        let _it_may_have_ended_already = writeln!(input, "{line}");
    }
    Ok((program, input))
}

impl Asking {
    fn answer(&mut self) -> io::Result<Message> {
        let mut is_silent = true;
        if let Some(output) = self.program.stdout.take() {
            for line in BufReader::new(output).lines() {
                is_silent = false;
                match serde_json::from_str(&line?) {
                    Ok(Line::Waits { event }) => {
                        let _the_host_may_end = self.heard.send(Some(event_of(&event)));
                    }
                    Ok(Line::Refused { error, message }) => {
                        return Ok(Message::failure(error, message));
                    }
                    Ok(Line::Given(login)) => {
                        return Ok(Message {
                            login: Some(login),
                            ..Message::success()
                        });
                    }
                    Err(_) => {}
                }
            }
        }
        let status = self.program.wait()?.code();
        Ok(if is_silent && status == Some(STATUS_OF_A_REFUSED_PAGE) {
            Message::bad_request()
        } else {
            no_login()
        })
    }

    fn go_on_until_it_ends(mut self) {
        let answer = self.answer().unwrap_or_else(|_cut| no_login());
        let _the_host_may_end = self.heard.send(Some(Message {
            id: self.id,
            ..answer
        }));
        let _it_has_ended = self.program.wait();
    }
}

impl Askings {
    pub fn of(vault: VaultOfTheCommands, said: SyncSender<Message>) -> Self {
        let (heard, messages) = mpsc::channel::<Option<Message>>();
        thread::spawn(move || {
            for message in messages.iter().map_while(|message| message) {
                if said.send(message).is_err() {
                    break;
                }
            }
        });
        Self {
            vault,
            inputs: Vec::new(),
            heard,
        }
    }

    fn answer_without_asking(&self, answer: Message) {
        let _the_host_may_end = self.heard.send(Some(answer));
    }

    pub fn start(&mut self, id: Option<Box<RawValue>>, page: Option<String>) {
        let Some(page) = page else {
            return self.answer_without_asking(Message {
                id,
                ..Message::bad_request()
            });
        };
        let Ok((program, input)) = started_for(page, &self.vault) else {
            return self.answer_without_asking(Message { id, ..no_login() });
        };
        self.inputs.extend(input);
        let heard = self.heard.clone();
        let asking = Asking { id, program, heard };
        thread::spawn(move || asking.go_on_until_it_ends());
    }

    pub fn end(self) {
        drop(self.inputs);
        let _nobody_may_listen = self.heard.send(None);
    }
}
