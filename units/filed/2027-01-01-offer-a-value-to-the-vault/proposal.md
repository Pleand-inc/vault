# Proposal

## Why

A key that a program adds on a connected computer goes to the vault of the person, except for one of the scheme `variable`, such as the address of a database. Such a value stays on that one computer, is added again on each other one, and a change of it reaches none of them. The vault can hold a value now.

## What Changes

- **`vault key add` sends a value to the vault** as it sends any added key, unless the program gives `--only-here` or `--until`.
- **A run uses the value of the vault** once the vault took it, and the added one goes from the computer.

What this unit does not build:

- An offer of a value that was added before. It is added again.

## Capabilities

### Modified Capabilities

- `added-keys-for-the-vault`: a value waits for the vault too.

## Impact

- `crates/vault-key`: `offers.rs` and the help. `crates/vault`: the help.
- `README.md` and `docs/decisions.md`.
- No change of the server. The extension that takes a value is the one that knows the spec `values-in-the-vault`. An earlier one leaves the offer on the server, and the value goes on serving from the computer.
