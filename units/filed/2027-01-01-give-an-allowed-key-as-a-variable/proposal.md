# Proposal

## Why

Some tools take a secret as the value of a variable and not through an address: the address of a database, a token of a command line tool. `vault key run <name> <variable>` gives such a value, and takes it from the added keys of one computer alone. A person who works on several computers puts the same value into each of them by hand, and again after each change. A key with an address no longer needs that, because it can be allowed to a computer.

## What Changes

- **A run with one variable also takes an allowed key.** When the name is no added key, it looks for a key that the person allowed to this computer, as a run with an address and a token does. It asks nobody. While the server is away, it uses the copy that an earlier run kept, for less than a day.
- **A copy can hold a key of the scheme `variable`**, which has no address and no user name.
- **A form that does not fit the scheme is refused before a person is asked**, for an allowed key as for an added one.
- **A run that finds no key and could not reach a server says so**, and does not say that the key is not allowed.
- **A run whose connection was ended says so without the announcement of a presence**, because it asks for none.
- **The record names such a run** with `allowed-as-a-value`.

What this unit does not build:

- Entries of the scheme `variable` in the extension. No device seals such a copy until the extension knows the scheme, and no command writes such an entry into the file of the vault.
- An approval for one run of such a key. A run with one variable takes an added or an allowed key and asks nobody.
- `vault key stand` and `vault key list` with allowed keys.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `keys-allowed-to-a-computer`: a run with one variable, the copy of a key of the scheme `variable`, the forms that do not fit, and a server that is away.
- `keys-that-a-program-adds`: what a run with one variable says of a name that is no added key.
- `keys-for-commands`: the word of the record.

## Impact

- `crates/vault-key/src`: `added_run.rs`, `allowed_keys.rs`, `asking.rs`, `added_keys.rs`, `news.rs` and `record.rs`.
- `README.md` and `docs/decisions.md`.
- No change of the server, of the extension, of the file of the vault and of the messages between the extension and the host.
