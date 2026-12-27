# Proposal

## Why

The vault holds the keys of services and does not tell when a key was used, from where, or how old it is. A person who changes a key by hand cannot see whether a server or a workflow still uses the one before. When they delete it too early, that service stops. When they never delete it, a copy that was taken goes on working.

Neon tells the time and the address of the last use of each key, and the time at which the key was made.

## What Changes

- **A record of uses.** The popup gets the screen `사용 기록`. It lists when each key was used and from which address, the newest first, for all keys or for one.
- **Neon first.** Once an hour, while the vault is open, and at its opening when that hour passed before, the extension reads the lists of keys at Neon and adds what changed to the record. It reads them with a maker, which is a personal key of Neon in the vault with the mark that `vault add --maker` gives and that is given to no command.
- The record stands in the encrypted entry of the key, so each device of the person shows the same one, and what one device read is not read again as something new by another. The record holds no question of the vault itself as a use.
- **The edit screen of a key** says when the key was changed, when it was last used and from where. The time of the change is told for the keys of every service.
- **A person is told** by a mark on the row of the key, by a sentence on its edit screen and by a number on the icon of the extension, in three cases:
  - The key is 90 days old: `키를 바꿔 주세요`.
  - The key got a new value, and the one before, which the extension had read, is still used: `전에 쓰던 키를 아직 쓰는 곳이 있어요`, with the address of the last use.
  - The one before was not used for 35 days: `전에 쓰던 키를 지워 주세요`. 35 days cover a job that runs once a month.
- When the extension cannot learn when the key before was last used, or when the last reading is two days old, it does not ask to delete it. The screens say from when their content is when no reading came for two days.
- **No value of a key is shown**, and no part of one: not on the edit screen, not in the record and not in what tells of a key. The record keeps none either.
- **Nothing changes at Neon.** The extension makes no key and ends none, so it stops no service.
- Not in this unit:
  - A key that the vault changes or ends by itself at a real service.
  - The uses of a key by a command on a Mac. `vault-key` keeps a record of its own on each Mac, which `vault-key record` prints. The unit after this one brings its lines into the same screen.
  - The last use at other services. Cloudflare, Vercel and Resend tell a time by their documentation.
  - A key that got a new value before the extension read it once. Its number at Neon was never learned, so nothing tells of it.
  - The uses of the maker itself. The extension uses it each hour, and Neon tells the last use alone.
  - To judge whether a use is one of a thief. The record shows the address, and a person judges.
  - A notification outside the icon, such as one of the system, by mail or on a phone.

## Capabilities

### New Capabilities

- `uses-of-keys`: when and how the extension reads the uses of a key, what the record keeps, what the popup shows of it, and when a person is told.

### Modified Capabilities

- `entries-of-an-account`: how a match joins what two devices read.
- `approvals-in-the-extension`: what the icon shows when no approval waits.

## Impact

- In `extension/`: new modules for the lists of Neon, for the record in an entry, for the reading at the alarm and for the texts, a screen in the popup, and changes of `agreements.ts`, `joined-entry.ts`, `number-on-the-icon.ts`, `account-words.ts`, `kinds-of-numbers.ts` and `background.ts`. No new permission: the extension may already send requests to `https` addresses.
- An entry of a key gets two more fields. An extension of an earlier version leaves them as they are, and counts them to the other fields of the entry: when it changed the note of a key while a newer device added to the record, the entry stays twice. It ends when each device has the new version.
- `extension/README.md` gets how a maker of Neon is made and put into the vault, what it reaches, and what the record leaves out. `docs/decisions.md` gets the decisions.
- `vault`, `vault-key`, the app for iPhone and the server stay as they are. `vault-file` gets a test that a new value of a key leaves the two fields, and the job `key-change` of the CI runs the browser test of the screens.
