# Proposal

## Why

A device can hold two accounts and approves for each of them. The commands of a Mac did not follow: they are connected to one account. The page of a further account offers no connection of the commands, and a run asks the devices of the first account alone. A key that stands in the further account can be used by no command of that Mac.

After this unit the commands of a Mac are connected to each account by itself, and a run gets a key from the account that holds it.

## What Changes

- **The Mac keeps a connection of the commands for each account.** The page of each account connects, lists and ends its own, and the others stay as they are. The connection of the first account keeps the file that it has.
- **A run asks one account after another.** It starts with the account that gave the key the last time, else with the first account, and goes on when a device answers that the key is not in its vault. What an account did not have is asked for next, so that a run that cannot get all its keys ends before a person approved for nothing. A refusal ends the run as before.
- **The end of one connection leaves the others.** A run whose connection to one account ended goes on with the other accounts.
- **The asking of a login does the same**, and the icon of a locked vault offers it also when the commands are connected to a further account alone.
- **A person can tell the accounts apart.** The lines that a run writes about a further account begin with its address, and the record of the runs names the further account that gave a key or a login.
- **The extension hands the settings of each account to the connection of that account.**

What this unit does not build:

- The keys of a further file at the Mac itself. A presence and a code open the keys of the first file alone, so that nothing on the Mac reads the settings of a further account yet.
- An option with which a run names the account.
- `vault key stand`, which asks no device.
- A way past a server that is not reached. A run asks at the Mac then, as before, and asks no other account.

The further files and this unit go out in one release: no released `vault` holds a further file and passes over the new field of the messages.

## Capabilities

### Modified Capabilities

- `connection-of-the-commands`: a connection for each account.
- `runs-that-ask-another-device`: which account a run asks, and when it goes on with the next one.
- `logins-that-ask-another-device`: the same for a login, and when the icon offers it.
- `accounts-of-a-vault`: the settings of a further account go to its connection.
- `settings-on-a-mac`: the keys of the first file follow the first account alone.

## Impact

- `crates/vault-key/src`: the new `givers.rs`; `places.rs`, `connection.rs`, `asking.rs`, `asking_a_device.rs`, `asking_for_a_login.rs`, `added_run.rs`, `client.rs`, `protocol.rs`, `keys_of_a_device.rs`, `login_of_a_device.rs`, `choosing.rs`, `desk.rs`, `hold.rs`, `opening.rs`, `record.rs`, `news.rs` and `acts.rs`.
- `crates/vault-file/src/further.rs`.
- `crates/vault/src`: `host.rs`, `host/request.rs`, `host/commands_of_the_mac.rs`, `host/further_files.rs` and `commands/importance.rs`.
- `extension/src`: the new `connected-accounts-of-the-mac.ts`; `host.ts`, `commands-of-the-mac.ts`, `connected-macs.ts`, `account.ts`, `further-files.ts`, `settings-for-the-mac.ts`, `approvals.ts`, `approvals-of-this-device.ts`, `askings-of-the-tabs.ts` and `background.ts`; `extension/account/account-of-the-page.ts` and `extension/options`.
- `docs/decisions.md`, `README.md` and `extension/README.md`.
- No request of the server that is new, no permission of the extension and no dependency.
