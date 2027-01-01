# Proposal

## Why

A program that gets a key on one computer, such as one that made it at a service, can only add it to that computer. The vault does not know the key: no other computer can use it, a person does not see it, and a change of it reaches nobody. The server takes such keys as offers that it cannot open. Nothing takes them from there into the vault yet.

## What Changes

- **A connected device takes the offered keys into the vault.** After each match it asks for the offers, opens those of the computers of its account, and writes each as a key of the person.
- **The computer that offered a key may go on using it.** The device allows the key to that computer without asking, because that computer holds the value already. From then on a changed value reaches it.
- **The same key from a second computer makes no second entry.** The key that the vault holds is allowed to that computer too.
- **Nothing that the vault holds is replaced.** An offer whose name and environment another key has waits, whoever holds that key.
- **A key that is asked each time is allowed to nobody.**

What this unit does not build:

- The commands that offer a key. Until they do, the devices find no offer.
- A screen for an offer whose name is taken. It waits on the server until that name is free, or until its computer takes it back.
- A key whose value goes into a variable of a command. No entry of the vault can hold one yet, and such an offer waits.
- An end day of a key. An entry of the vault holds none.

## Capabilities

### New Capabilities

- `keys-offered-by-a-computer`: what a connected device does with a key that a computer offers.

### Modified Capabilities

- `account-of-a-device`: the background script sends the requests for the offers too.
- `entries-of-an-account`: a run asks for the offers after its match.
- `settings-of-the-keys`: a device reads the settings before it allows an offered key.

## Impact

- `extension/src`: the new `server-of-offered-keys.ts`, `offered-key.ts`, `match-of-the-offers.ts` and `answers-about-keys.ts`; `match.ts`, `company-match.ts`, `match-of-the-permissions.ts` and `server-of-allowed-keys.ts`.
- One more request in each match of a connected device, also without an offer.
- `docs/requests-of-the-server.md`, `docs/decisions.md` and `extension/README.md`.
- No change of the host and of the commands.
