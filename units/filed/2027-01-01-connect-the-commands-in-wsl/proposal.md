# Proposal

## Why

A person who works under WSL runs `vault key run` in Linux and Chrome on Windows. The extension talks to the `vault` of Windows, which has no commands of the keys, so that its page offers no connection. The commands in WSL can ask no device of the account and use no key that is allowed to a computer. Each key has to be added to that Linux by hand.

## What Changes

- **On Windows the host of the extension does the acts on a connection by the `vault` in WSL.** The page of the account then offers to connect the commands, and the commands in WSL ask the devices of the account and use allowed keys as those of a Mac do. A locked extension on Windows asks another device for a login through the same `vault`, because the extension offers that wherever the commands are connected.
- **`scripts/install-in-wsl.sh` writes how that `vault` is started**, in a file that the host on Windows reads.

What this unit does not build:

- Other words on the page. It calls each computer a Mac until a unit of its own gives the word.
- Commands of the keys in Windows itself.
- More than one Linux for one user of Windows. The one that was installed last is connected.

## Capabilities

### Modified Capabilities

- `connection-of-the-commands`: what the host on Windows answers, and where it does an act.
- `key-program-under-wsl`: the install writes how the `vault` is started.
- `logins-that-ask-another-device`: which `vault` the host on Windows starts for an asking.

## Impact

- `crates/vault/src/host/commands_of_the_mac.rs` `crates/vault/src/host/login_of_another_device.rs`, and the new `crates/vault/src/host/vault_of_the_commands.rs` and `crates/vault/src/vault_in_wsl.rs`.
- `scripts/install-in-wsl.sh`.
- `docs/decisions.md`.
- No change of the extension, of the server and of the commands. A `vault` in WSL that was installed before has to be installed once more. Without that the page offers no connection, as today.
- A request of the host starts the Linux when it does not run.
