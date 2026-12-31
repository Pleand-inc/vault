# Proposal

## Why

A device can hold two accounts: the first one and a further one with a file of its own. The approvals did not follow. The extension asks the server of the first account alone, so a Mac whose commands are connected to the further account asks for a key and no card appears on a device that holds that key. The person has to look for another device on which that account is the first one.

After this unit a device approves for each account that it is connected to, with the keys, the logins and the settings of that account alone.

## What Changes

- **The background script and the popup ask for the approvals of each connected account.** The icon shows how many wait at all of them together.
- **A card is of one account.** Its keys and its logins come from the file of that account, its settings from the owners of that account, and its answer goes to the server of that account. A card of a further account carries the name of the account.
- **One account does not hold up another.** A server that does not answer, and a connection that ended, change what the device shows of their own account alone.
- **The options page confirms a looser setting for each account**, with the passkey or the master password that opens the vault.

What this unit does not build:

- The commands of a Mac that ask the devices of a further account. They go on with the first one, and the settings of a further account do not reach them.
- The app on a phone.

## Capabilities

### Modified Capabilities

- `accounts-of-a-vault`: the approvals, the icon and the settings of the keys for each account.
- `approvals-in-the-extension`: what of the approvals outlasts a lock.

## Impact

- `extension/src`: `approvals-of-this-device.ts`, `approvals.ts`, `messages-of-the-approvals.ts`, `number-on-the-icon.ts` and `settings-for-the-mac.ts`.
- `extension/popup`: `approvals.ts`, `card-of-an-approval.ts` and `popup.ts`.
- `extension/options`: `card-of-the-changed-settings.ts` and `options.ts`.
- `docs/decisions.md` and `extension/README.md`.
- No change of a file of the vault, no request of the host or of the server that is new, no permission of the extension and no dependency.
