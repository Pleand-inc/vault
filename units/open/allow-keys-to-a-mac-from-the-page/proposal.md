# Proposal

## Why

A command of a connected Mac uses a key that is allowed to that Mac without an approval, and the devices of the account keep such a key at the value of its entry. Nothing allows a key yet: no screen sends the first copy. A person who runs commands while away from their devices still has to keep the same key on each computer by hand.

## What Changes

- **Each confirmed Mac in the list of the page of the account has the button `키 허용`.** It opens a step with the keys that may be allowed to that Mac, ordered by service, each with a box.
- **`저장` allows the keys that were ticked and ends the permissions of those that were unticked.** A key whose box did not change stays as it is.
- **Allowing a key needs a confirmation of the person**, with a passkey of the vault or with its master password. Ending a permission needs none.
- **The step offers only what a command can use without a person.** A key that is asked each time, a maker of keys and a key of a company are not in it, and the step says so for the keys that are asked.

What this unit does not build:

- Allowing a key of a company. The server takes permissions for the entries of a person alone.
- A list of the keys and the Macs in one place. A person sees the permissions of one Mac at a time.
- The same step in the iPhone app.

## Capabilities

### New Capabilities

- `keys-of-a-mac`: how a person allows keys to a connected Mac from the page of the account and ends that.

### Modified Capabilities

- `settings-of-the-keys`: the page of the account reads the settings too.
- `keys-for-commands`: the value of a key also leaves the extension in a copy that is sealed for a Mac.

## Impact

- `extension/src`: the new `keys-of-a-mac.ts`, `confirmation-of-a-person.ts` and `reader-of-a-copy.ts`; `account.ts`, `account-words.ts`, `connected-macs.ts`, `kinds-of-numbers.ts` and `match-of-the-permissions.ts`.
- `extension/account`: the new `keys-of-a-mac.ts`; `account.ts`, `macs.ts`, `row-that-ends.ts` and `account.css`.
- `extension/options/card-of-the-changed-settings.ts` confirms with the shared part.
- `README.md`, `extension/README.md` and `docs/decisions.md`.
- No change of the server, of the file of the vault, of the host and of the commands. A Mac whose commands do not know allowed keys goes on asking.
