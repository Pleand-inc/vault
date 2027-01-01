# Proposal

## Why

A key that is allowed to a Mac is a copy that one device of the account sealed for that Mac. The server cannot open it, so nobody but a device of the account can bring it up to date. Without that, a Mac would go on with the old value after a key was changed, by a person or by the vault itself, and each command on it would fail. A key that a person marks as important would stay usable without an approval.

## What Changes

- **A changed key is sealed again for each Mac that it is allowed to**, in the match that sends the change, or in the next match of any other device of the account.
- **The permission ends by itself** when its key becomes one that is to be asked each time, a maker of keys, or one that no command can use.
- **A device knows its own permissions.** It seals a key again only for a permission that carries the seal of a device of the account. A server that lists a permission which no device made gets no copy of a key for it.
- **A match without a permission stays as it was**, with one more request when the vault holds a key.

What this unit does not build:

- The screen on which a person allows a key to a Mac and ends that. Until it is there nobody can allow a key, and the devices find no permission.
- Keys of a company. The server takes permissions for the entries of a person alone.
- A memory of the permissions that ended. A server that gives back a permission which a device of the account made and which has ended is not found out.

## Capabilities

### New Capabilities

- `permissions-of-the-extension`: what a connected device does for the allowed keys of its person.

### Modified Capabilities

- `account-of-a-device`: the background script sends the requests for the permissions too.
- `settings-of-the-keys`: a match that found a permission reads the settings.

## Impact

- `extension/src`: the new `server-of-allowed-keys.ts`, `seal-of-a-permission.ts`, `copy-for-an-asking-device.ts` and `match-of-the-permissions.ts`; `match.ts`, `keys-for-an-approval.ts` and `server.ts`.
- `GET /api/allowed-keys` of the server has to give the `description` of each permission. A device takes an answer without it as none.
- `docs/requests-of-the-server.md`, `docs/decisions.md` and `extension/README.md`.
- No change of the file of the vault, of the host and of the commands.
