# Proposal

## Why

A key that a person allows to a computer is used there without a person. Since then nobody sees such a use: the card of an approval, which showed each one before, does not come any more. The server counts how often a computer got each allowed key. The extension asks for none of it, and its record of uses tells of keys at Neon alone. A person cannot tell whether a computer still uses a key, or whether it uses one that it should not.

## What Changes

- **The record of uses shows the uses at the computers.** The screen `사용 기록` of the popup has a line for each day on which a computer got a key from the vault: the name of the key, the name of the computer, the time, and how often.
- **The edit screen of a key shows its last use, for a key of any service.** Of a use at a computer and one that Neon tells, it shows the later.
- **The record says what is not in it.** A use while the computer could not reach the server is not recorded, and the sentence above the lines says so.
- **The record does not look empty while it is not known.** It says that the uses are being read, and when they could not be read.

What this unit does not build:

- A notice of a use that looks wrong, and an act of the vault on its own.
- The uses of a key that a person approved each time. The record of the page of the account holds the approvals.
- A mark in the list of entries for a key that a computer uses.
- The record in the app for the iPhone.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `uses-of-keys`: the record and the edit screen show the uses at the computers, and the popup asks for them.
- `account-of-a-device`: the background script sends the requests for those uses too.

## Impact

- `extension/src`: the new `uses-at-the-computers.ts` and `messages-of-the-uses.ts`; `server-of-allowed-keys.ts`, `uses-of-this-device.ts`, `words-of-uses.ts`, `kinds-of-numbers.ts` and `background.ts`.
- `extension/popup`: `uses.ts`, `files-in-the-popup.ts` and `popup.ts`.
- Two more requests to the server of each connected account at each opening of the vault in the popup. The first tells the server the time zone of the device.
- `docs/requests-of-the-server.md` and `extension/README.md`.
- No change of the file of the vault, of the host and of the commands. A server without the request stays as it is.
