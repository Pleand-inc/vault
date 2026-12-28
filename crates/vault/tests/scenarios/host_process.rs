#![cfg(test)]

use crate::support::{fields_in, wait_for_the_end_of, Fields, World, LONGEST_WAIT, PROGRAM};
use std::io::Read;
use std::io::Write;
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread;

pub const ORIGIN: &str = "chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/";

pub fn length_of(length: u32) -> Vec<u8> {
    length.to_ne_bytes().to_vec()
}

pub fn framed(message: &str) -> Vec<u8> {
    let mut bytes = length_of(u32::try_from(message.len()).unwrap());
    bytes.extend_from_slice(message.as_bytes());
    bytes
}

fn tell_each_message(mut output: ChildStdout, told: &Sender<String>) {
    let mut length = [0; 4];
    while output.read_exact(&mut length).is_ok() {
        let mut message = vec![0; usize::try_from(u32::from_ne_bytes(length)).unwrap()];
        output.read_exact(&mut message).unwrap();
        told.send(String::from_utf8(message).unwrap()).unwrap();
    }
}

pub struct HostProcess {
    program: Child,
    input: Option<ChildStdin>,
    messages: Receiver<String>,
}

impl Drop for HostProcess {
    fn drop(&mut self) {
        if self.program.try_wait().unwrap().is_none() {
            self.program.kill().unwrap();
            self.program.wait().unwrap();
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct End {
    pub status: i32,
    pub messages: Vec<String>,
    pub error: String,
}

pub fn end_with(status: i32, sentence: &str) -> End {
    End {
        status,
        messages: Vec::new(),
        error: if sentence.is_empty() {
            String::new()
        } else {
            format!("vault: {sentence}\n")
        },
    }
}

impl HostProcess {
    pub fn started_by(command: &mut Command) -> Self {
        let mut program = command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let input = program.stdin.take();
        let output = program.stdout.take().unwrap();
        let (told, messages) = mpsc::channel();
        thread::spawn(move || tell_each_message(output, &told));
        Self {
            program,
            input,
            messages,
        }
    }

    pub fn in_the_world(world: &World) -> Self {
        Self::of_the_program(PROGRAM, world)
    }

    pub fn of_the_program(program: &str, world: &World) -> Self {
        let mut command = Command::new(program);
        world.surround(&mut command);
        Self::started_by(command.arg(ORIGIN))
    }

    pub fn write(&mut self, bytes: &[u8]) {
        self.input.as_mut().unwrap().write_all(bytes).unwrap();
    }

    pub fn next_text(&self) -> String {
        self.messages.recv_timeout(LONGEST_WAIT).unwrap()
    }

    pub fn next(&self) -> Fields {
        fields_in(&self.next_text())
    }

    pub fn ask_for_the_text(&mut self, request: &str) -> String {
        self.write(&framed(request));
        self.next_text()
    }

    pub fn ask(&mut self, request: &str) -> Fields {
        fields_in(&self.ask_for_the_text(request))
    }

    pub fn wait_for_its_end(&mut self) -> End {
        wait_for_the_end_of(&mut self.program);
        let mut error = String::new();
        self.program
            .stderr
            .take()
            .unwrap()
            .read_to_string(&mut error)
            .unwrap();
        End {
            status: self.program.wait().unwrap().code().unwrap(),
            messages: self.messages.iter().collect(),
            error,
        }
    }

    #[cfg(target_os = "macos")]
    pub fn end_with_its_group(&mut self) {
        let group = format!("-{}", self.program.id());
        let ended = Command::new("/bin/kill")
            .args(["-KILL", "--", &group])
            .status()
            .unwrap();
        assert!(ended.success());
        self.program.wait().unwrap();
    }

    pub fn end(mut self) -> End {
        self.input = None;
        self.wait_for_its_end()
    }
}
