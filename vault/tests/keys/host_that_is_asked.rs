#![cfg(test)]

use crate::commands::Started;
use std::io::{Read, Write};
use std::process::{ChildStdin, ChildStdout, Command, Stdio};

const ORIGIN: &str = "chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/";

pub struct HostThatIsAsked {
    host: Started,
    input: ChildStdin,
    output: ChildStdout,
}

impl HostThatIsAsked {
    pub fn started_by(command: &mut Command) -> Self {
        let mut child = command
            .arg(ORIGIN)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        Self {
            input: child.stdin.take().unwrap(),
            output: child.stdout.take().unwrap(),
            host: Started { child },
        }
    }

    pub fn is_asked(&mut self, request: &str) {
        let length = u32::try_from(request.len()).unwrap();
        self.input.write_all(&length.to_ne_bytes()).unwrap();
        self.input.write_all(request.as_bytes()).unwrap();
    }

    pub fn next_message(&mut self) -> String {
        let mut length = [0; 4];
        self.output.read_exact(&mut length).unwrap();
        let mut message = vec![0; usize::try_from(u32::from_ne_bytes(length)).unwrap()];
        self.output.read_exact(&mut message).unwrap();
        String::from_utf8(message).unwrap()
    }

    pub fn answer_to(&mut self, request: &str) -> String {
        self.is_asked(request);
        self.next_message()
    }

    pub fn errors_until_its_end(self) -> String {
        let Self {
            mut host,
            input,
            output,
        } = self;
        drop(input);
        let mut errors = String::new();
        let mut stderr = host.child.stderr.take().unwrap();
        stderr.read_to_string(&mut errors).unwrap();
        assert!(host.child.wait().unwrap().success());
        drop(output);
        errors
    }
}
