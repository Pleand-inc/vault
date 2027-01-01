# Proposal

## Why

A key for a command that runs without a person has to be added to each Mac by itself with `vault key add`. The value then stands on every one of them, a new value has to be added on every one again, and nobody sees from one place which Mac holds which key. A key in the vault has none of this, but a command gets it only after a person approved.

The server can now hold a key that is allowed to one computer: a copy that is sealed for the asking device of that computer, which the server cannot open. After this unit a run on a connected Mac uses such a key without asking anyone.

## What Changes

- **A run looks for an allowed key before it asks a person.** An added key of the Mac and a key that is open go before it and cost no request.
- **A run takes a copy only when it is the key that it names.** A copy or a description that the server exchanged for that of another key, or that is not of its form, counts as none, and the run asks as before.
- **Each run reads the permission anew.** The end of a permission and a new value count from the next run on. Nothing of an allowed key is kept on the Mac.
- **The record says `allowed`** for such a key, and names the further account that it belongs to.

What this unit does not build:

- The side of the extension that allows a key, seals it again when it changed and ends the permission. Until that is there nobody can allow a key, and a run does what it did, with one more request to each account before it asks.
- The use of an allowed key while the server is not reached. Such a run asks as before.
- `vault key list` and `vault key stand` with allowed keys, and a run that takes a key as the value of one variable.
- Linux under WSL, whose commands are not connected to an account yet.

## Capabilities

### New Capabilities

- `keys-allowed-to-a-computer`: how a run finds, opens and uses an allowed key.

### Modified Capabilities

- `runs-that-ask-another-device`: a run asks for what is not allowed, sends two more requests to its server, which its sentences on requests that are not sent leave out, and learns at the first of them that its asking device ended.
- `keys-for-commands`: the word `allowed` in the line of a run.

## Impact

- `crates/vault-key/src`: the new `allowed_keys.rs`; `asking.rs`, `approvals.rs`, `asking_a_device.rs`, `added_keys.rs`, `added_run.rs`, `choosing.rs`, `desk.rs` and `record.rs`.
- `docs/requests-of-the-server.md` with the requests that the server got, and `docs/decisions.md`. `README.md` gets the allowed keys with the extension, because nobody can allow a key before it.
- No dependency, no file on the Mac and no message between the extension and the host.
