# Proposal

## Why

The extension was used from its first screen on in Chrome for Testing, as a person who has no vault yet: connect, make a vault, add a login, fill it, edit it, lock. Every step could be done. These things stood in the way:

- The screen for a new entry starts at the name, which the page has filled in already, and not at the user name, which is empty.
- A password is typed twice into fields that never show it, and the extension makes none, although it makes them for the changes that it does by itself.
- The buttons `취소` and `저장` stand below the end of the popup, on the screen for a new entry and on the one for an entry that is there. The message of what is wrong with the form stands there too.
- The button that copies the user name is called `ID`.
- The first screen of a computer without the program shows `Specified native messaging host not found.`
- The settings page of an open vault says that the vault is locked, in the card for other devices, until the extension receives.
- The settings page starts with the change of the master password, right after the person made it. The way to the account is a link below the last card.

## What Changes

- The screen for a new entry starts at its first empty field.
- One field takes the password of a login. `보기` shows what was typed.
- `만들기` beside the password of a new login writes one that the extension makes, and shows it. The message of the form goes with the press.
- A shown password is not copied. The form says how it gets to a site.
- `취소`, `저장` and the message of the form stay in sight while the form is moved. They cover nothing that the Tab key comes to and not the devices to send to.
- The button is called `아이디 복사`.
- The first screen of a computer on which the program is not connected shows no English sentence.
- The card for other devices says that the extension gets ready to receive.
- The settings page starts with the ways to open the vault, the time after which it locks and the other devices. The password, the recovery key, the backup and the update follow. The way to the account stands at the top.

Not built: an offer to keep a login that a person typed at a site, and a made password at a field of a site. They are the next unit.

## Capabilities

### New Capabilities

- `entries-in-the-popup`: how a person writes an entry in the popup.
- `page-of-the-settings`: what the settings page shows first and last.

### Modified Capabilities

- `host-of-the-extension`: what the extension says when it reaches no host.
- `sending-between-devices`: what the settings page says while the extension does not receive yet.
- `passwords-that-the-vault-changes`, `keys-for-commands`, `entries-of-a-company`: they name the one field for a password and the place of the message.

## Impact

- `extension/popup/` with the new `typed-password.ts`, `extension/options/`, `extension/src/host.ts` and their tests.
- One more script in a browser, `npm run test:screens-in-sight`, runs in the checks of a pull request.
- No format of a file and no message between programs changes.
- The decision that a new password is asked twice goes out of `docs/decisions.md`.
