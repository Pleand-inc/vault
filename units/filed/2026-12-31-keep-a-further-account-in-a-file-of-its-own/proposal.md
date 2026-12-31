# Proposal

## Why

A person who works on one computer can belong to two accounts: that of a company and one of their own. The vault takes one. The extension keeps one connection for the file of the vault, and every entry of the file that names no company belongs to it, so a second account cannot be connected beside the first, and two profiles of the browser at two accounts mix the entries of both in the one file.

After this unit a person connects a further account in the extension, opens the vault once, sees the entries of both, and each entry goes to its own account alone.

## What Changes

- **A further account has a file of its own.** It stands beside the file of the vault, has an identifier and a key of its own, names its account, and is opened by the key of the first file, so that the vault is still opened once. The first file stays as it is.
- **The host lists, reads and writes the further files** with three requests of their own. A host of an earlier version answers that it does not know them, and the extension then offers no further account.
- **The page of the account shows one account at a time**, names the accounts of the device, and has the button `다른 계정 연결하기`.
- **A match runs for each account** with the entries of its own file.
- **The popup, the fill and the sign-in with a passkey use the entries of every file.** A row of a further account that names no company carries the address of that account. The popup says when a further file does not open.
- **`보관할 곳` names the accounts**, for a new entry and for one that moves from one account to the other.

What this unit does not build:

- The commands of a Mac for a further account: its keys, its approvals and its settings of how often a key is asked for. The commands go on with the first account.
- The change of a password or of a key by the vault itself for an entry of a further account.
- A passkey of a service in a further account: a new one goes into the first file.
- A passkey of this vault that wraps the key of a further account. A passkey that another device placed at that account connects it here as it connects a first account.
- An entry that a paired device sends goes into the first file, as today.
- A backup of a further file. Its entries come back from its account.
- The app on a phone.
- Another name for the page `회사 계정`, which the commands and the app on a phone name in their sentences too.

## Capabilities

### New Capabilities

- `accounts-of-a-vault`: what a further file holds and what opens it, how a person connects a further account, which entries go to which account, and what the popup shows of them.

### Modified Capabilities

- `host-of-the-extension`: the three requests for the further files.

## Impact

- `crates/vault-file`: the form of a further file and its place.
- `crates/vault`: the three requests in `host.rs` and `host/file_of_the_vault.rs`.
- `extension/src`: the files of the device in place of the one file, in `store.ts`, `this-device.ts`, `matches.ts` and `background.ts`, the form and the key of a further file in `vault.ts`, and the places of an entry in `places-of-an-entry.ts`.
- `extension/account` and `extension/popup`: the accounts of the page, the list and `보관할 곳`.
- `README.md`, `extension/README.md` and `docs/decisions.md`.
- No change of the first file, no request to the server, no permission of the extension and no dependency.
