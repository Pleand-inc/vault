# Proposal

## Why

A key that commands use through `vault-key` stays valid until a person makes a new one at the service, puts it into the vault and ends the old one. Whoever copied the key once can use it until then. The vault changes the passwords of logins by itself and no key.

A key is the one secret whose value stands in the vault alone: a command gets an address of its own computer and never the value. A key that the vault changes asks no program and no person to change anything.

## What Changes

- The edit screen of a key gets the choice `키 자동 변경` with `안 함`, `30일마다` and `90일마다`. It is shown when an issuer that the extension knows made the key and the vault holds a maker for it. An issuer is the service that makes keys and ends them.
- On a connected device whose vault is open, the extension makes a new key at the issuer when a key is due, tries it, and makes it the value of the entry. The next command that opens the key uses the new one. The extension ends the old key seven days later and sees that the issuer refuses it.
- A maker is a key with the new level `maker`: the vault makes the other keys of the same service with it. `vault add <name> --key <scheme> --url <address> --maker` writes one. No command gets it, no approval gives it, no screen shows its value, and it is sent to no paired device. In the screens and the messages it is `발급용 키`.
- A change that was cut goes on by itself. The name of the new key is written into the entry and to the account before the issuer is asked, so that a key whose value was lost is found by its name and ended.
- A key that the vault could not end is told in the list and on the edit screen, so that a person ends it at the service.
- A key whose changes fail is tried again each day. The present key stays in use meanwhile.
- A person who turns the change off, or gives the key another value, while a change goes on has the last word: the change leaves the value and ends the key that it made.
- **A new value that a person gives a key, with `vault add` or in the popup, sets the time of its last change.** Until now only a login had that time.
- Not in this unit:
  - An issuer of a real service. The extension gets one for the tests, `test-issuer`, that it reaches at the own computer alone. Each real one is added as a unit of its own after it was tried against the service.
  - A change that a sign of theft starts, and an end of the old key before its seven days.
  - A change of the maker itself.
  - A key with the scheme `sigv4`, whose value has an access key id beside it.
  - A key that a deployed application or a program outside the vault holds.
  - The keys of an entry that a person deletes. They stay valid at the service, as the key of a deleted entry does today.

## Capabilities

### New Capabilities

- `keys-that-the-vault-changes`: which keys the vault changes, when, with which maker, in which order it writes the file, matches and asks the issuer, how a cut change goes on, when the old key ends, what a failure leaves, and what a person sees.

### Modified Capabilities

- `keys-for-commands`: the level `maker`, how `vault add` writes it and `vault list` marks it, and that no run, no approval and no paired device gets a maker.
- `entries-of-an-account`: when two devices changed one entry, the key that is being made goes with the password, and the lists of the keys at the issuer are joined.

## Impact

- In `extension/`: new modules in `src/` for the issuers, the fields, the keys that are due, the change and its alarm and words; `src/change-of-a-password.ts`, out of which the settling with the account moves into a module that both changes use; `src/agreements.ts`, `src/joined-entry.ts`, `src/entry-screens.ts`, `src/places-of-an-entry.ts`, `src/share.ts`, `src/share-agent.ts`, `src/vault.ts` and `src/background.ts`; and `popup/`. No new permission: the extension may already send requests to `https` addresses.
- In `vault/src/` and `vault-file/src/`: the option `--maker`, the mark in the list, and what a new value of a key takes out.
- `vault-key`, the app for iPhone and the server stay as they are. Each already takes an entry with a level that it does not know as no key.
- `README.md` and `extension/README.md` get the way to turn the change on and its limits. `docs/decisions.md` gets the decisions.
- The signed update brings the extension and `vault` together.
