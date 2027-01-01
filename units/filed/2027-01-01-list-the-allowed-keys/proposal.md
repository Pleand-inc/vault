# Proposal

## Why

`vault key list` names the keys that were added on this computer, and no others. Since a key that is added on a connected computer goes over to the vault, such a key leaves that list while runs go on using it. A program that reads the list to learn whether `vault key run` has a key finds it gone, and a person who allowed a key to this computer cannot see here that it arrived.

## What Changes

- **`vault key list` also names the keys that the accounts of this computer allow to it**, after the added keys, each with words that say so. It reads the list of the permissions and no key, and asks no person.
- **While a server is away it names the allowed keys whose kept copies still serve**, and says so beside the list.
- **A connection that was ended, and a locked screen, are said beside the list.** The added keys are named all the same, and the command ends with 0.

What this unit does not build:

- `vault key stand` with allowed keys. No use of it is known.
- The scheme and the host of an allowed key in the list. The permission does not hold them, and the copy of the key would have to be opened for them.
- The offers of this computer that the vault does not take, such as one whose name another key has.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `keys-allowed-to-a-computer`: what `vault key list` says of the allowed keys.
- `keys-that-a-program-adds`: `vault key list` sends the request for the permissions on a connected computer.

## Impact

- `crates/vault-key/src`: `allowed_keys.rs`, `acts.rs`, `adding.rs`, `news.rs` and `command.rs`, and a new `listing.rs`.
- `crates/vault/src/help.txt`, `README.md` and `docs/decisions.md`.
- No change of the server, of the extension, of a file and of a message between the extension and the host.
