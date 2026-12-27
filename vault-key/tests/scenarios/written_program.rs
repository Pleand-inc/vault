#![cfg(test)]

use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};

const WRITES_ITS_INPUT_INTO_A_PROGRAM: &str = r#"cat > "$0" && chmod 755 "$0""#;

pub fn write_a_program(program: &Path, script: &str) {
    let mut writer = Command::new("sh")
        .args(["-c", WRITES_ITS_INPUT_INTO_A_PROGRAM])
        .arg(program)
        .stdin(Stdio::piped())
        .spawn()
        .unwrap();
    let mut input = writer.stdin.take().unwrap();
    writeln!(input, "#!/bin/sh\n{script}").unwrap();
    drop(input);
    assert!(writer.wait().unwrap().success());
}
