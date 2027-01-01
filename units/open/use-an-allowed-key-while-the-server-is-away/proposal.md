# Proposal

## Why

A run on a connected Mac uses a key that a person allowed to it without asking anyone, and reads its copy from the server each time. While the server is away, the same run asks for a person again. A command that works at night then stops at each fault of the server or of the network, although the person allowed the key and nothing about it changed.

## What Changes

- **The Mac keeps the copy that a run took.** It stays sealed for the chip of this Mac, and the file around it is sealed too.
- **A run uses the kept copy while the server is away.** That is when the server gives no answer, one that breaks off, or one that tells a fault of its own. Any other answer goes before the kept copy.
- **A kept copy serves for less than one day** after the server last said that its permission stands. A permission that the person ended, also by ending the connection of the Mac from another device, or a key that changed, can so be used in its earlier state for up to a day on a Mac that does not reach the server. The same holds after two runs that looked at one time: where the permission ended between their lists, the one that writes last decides, until the next run that the server answers.
- **The run says so** in one line on its standard error.
- **The kept copies end with the connection** of the commands.

What this unit does not build:

- A copy of a key that no run on this Mac took. The first run of an allowed key needs the server.
- `vault key list` and `vault key stand` with allowed keys.
- Linux under WSL, whose commands are not connected to an account yet.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `keys-allowed-to-a-computer`: what the Mac keeps, when a run uses it, and when it ends.

## Impact

- `crates/vault-key/src`: a new file for the kept copies; `allowed_keys.rs`, `approvals.rs`, `asking.rs`, `connection.rs`, `news.rs` and `places.rs`.
- `docs/decisions.md`.
- One new file on the Mac in the folder of each connection. No change of the server, of the extension or of the messages between the extension and the host.
