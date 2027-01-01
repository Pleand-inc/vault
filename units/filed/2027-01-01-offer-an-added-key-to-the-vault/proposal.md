# Proposal

## Why

A program that gets a new key puts it into the computer that it runs on with `vault key add`. The key stays there: each other computer of the person needs it added once more, and a change of its value in the vault does not reach it. The server takes an offered key from a connected computer, and the extension takes it into the vault and allows it to that computer. No command makes an offer yet.

## What Changes

- **A key that is added on a connected computer is also offered to the vault of the person.** The program that added it can use it at once, as today. The computer keeps its own copy until the vault has the key.
- **An offer that did not reach the server is sent again** by a later `vault key run` or `vault key add`, at the most once in five minutes.
- **The computer takes its own copy away once the vault took the offer and gives it the key**, and says so. From then on it uses the key of the vault, with each later value.
- **A key that is replaced or removed before the vault took it takes its offer back.**
- **`--only-here` keeps a key on the one computer.** So do an end day and the scheme `variable`, which the vault has no place for yet.
- **`vault key list` says which keys wait for the vault.**

What this unit does not build:

- A way to offer a key that was added before, or without a connection.
- `vault key stand` and `vault key list` with allowed keys. A key for a standing address is added with `--only-here`.
- A choice between several accounts. The key goes to the one that a run asks first.
- A new value for a key that the vault has already. Its offer waits on the server, and the computer uses the value that was added on it.
- The taking back of an offer whose key an earlier `vault` replaces or removes. The vault takes that key.
- A going over to the key of the vault when it is allowed to the computer after the offer ended without that. `vault key remove` on the computer does it.

## Capabilities

### New Capabilities

- `added-keys-for-the-vault`: which added keys are offered, the offer and its repetition, when the computer takes its own copy away, and how an offer is taken back.

### Modified Capabilities

- `keys-that-a-program-adds`: the option `--only-here`, and the word of `vault key list` for a key that waits.
- `keys-for-commands`: `--only-here` before `key`.
- `commands-of-the-vault`: `--only-here` in the help.

## Impact

- `crates/vault/src/command_line.rs`, which reads `--only-here` before `key`.
- `crates/vault-key/src`: a new module for the offers, and `added_keys.rs`, `adding.rs`, `added_run.rs`, `approvals.rs`, `allowed_keys.rs`, `acts.rs`, `command.rs`, `news.rs` and `record.rs`.
- The file of the added keys gets fields that an earlier `vault` passes over.
- `README.md` and `docs/decisions.md`.
- No change of the server, of the extension and of the file of the vault.
