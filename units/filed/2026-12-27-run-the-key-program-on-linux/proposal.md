# Proposal

## Why

`vault-key` runs in a Linux under WSL since the helper of Windows keeps its keys in the TPM, and nothing of its Rust code is tested on Linux: the CI tests every crate on macOS, and four other crates on Windows.

A run of its tests on a Linux runner of GitHub and in a Debian container on 2026-12-27 built without an error and showed what stands between the tests and Linux:

- One fault of the program. The line of an add and of a removal names the program that started the command, and on Linux `ps -o comm=` gives the first 15 characters of its name.
- Tests that start a tool of macOS: `chflags`, `script` with the arguments of macOS, `lsof` at its place on a Mac, and `ps -E`, which Linux refuses, so that one test searches an empty text and passes.
- A test that writes its certificate to the file that `SSL_CERT_FILE` names. Cargo sets that variable on Linux to the certificates of the system.
- Tests that start a program they just wrote while another thread of the test process still holds it open, which Linux refuses now and then.
- A range of free ports of the tests that reaches into the ports that Linux gives to connections.
- The tests of `vault-key-code` put their folder under `/tmp`, which others can write, and the program refuses such a folder: 53 of its 70 scenarios fail there.

This unit makes Linux a system on which `vault-key` and `vault-key-code` are tested at each push, and mends the line.

## What Changes

- **A job of the CI on Linux.** `ci.yml` gets a job on `ubuntu-latest` that runs `cargo test --locked` for the crate `vault-key`, and for the crate `vault-key-code` with a folder of temporary files that the user alone can write.
- **The program that started a command, on Linux.** The line names that program by the first word of its command line, in its whole length, as on macOS. On Linux `vault-key` reads it from `/proc`.
- **The tests run on both systems.** A test that keeps a file from being replaced, starts a command at a terminal, reads the ports or the variables of a process, or starts a program that it wrote does so in a way that macOS and Linux both have. The test of the roots of the web writes to a file of its own.

What this unit does not build:

- A helper that keeps keys in the hardware of a Linux computer without Windows.
- The words of the commands that name a Mac, such as "이 Mac 에 넣은 키가 없습니다."
- A build of `vault-key` for Windows itself.
- The place of the files of `vault-key` on Linux. It keeps them under `Library/Application Support/vault` of the home folder there too, while `vault` keeps its own under the configuration folder of the user. Giving them that place is a unit of its own, because it moves the files of a computer that has them.

What stays as it is:

- Each command of `vault-key` on macOS, and the jobs of the CI that are there.
- `vault`, the extension, the file of the vault, the server and the app.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `keys-that-a-program-adds`: the line of an add and of a removal names the program that started the command in its whole length on Linux as on macOS.
- `checks-of-the-extension`: the jobs of `ci.yml` also test the two key programs on Linux.
- `logins-that-ask-another-device`: the scenario "Requests of one asking" counts the `GET` of the 60 seconds that the asking waits, as the scenario of a run does, and not the one that reads the answer after them.

## Impact

- `vault-key/src/main.rs`: how the name of the starting program is read.
- `vault-key/tests/scenarios/` and `vault-key-code/tests/scenarios/`: the tests that start a tool of macOS or rest on a property of macOS.
- `.github/workflows/ci.yml`: one job more on a Linux runner, which is free for a public repository.
- No release, no install and no file of a person changes.
