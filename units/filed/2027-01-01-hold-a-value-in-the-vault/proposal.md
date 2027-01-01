# Proposal

## Why

Some secrets go into no request: the address of a database with its password in it, or a token that a tool reads from a variable. A command can add such a value to one computer and give it to a program, but no entry of the vault can hold one. So the value stays on that computer, no other computer can use it, and a change of it reaches nobody. An offer of one waits on the server for ever.

## What Changes

- **The vault holds a value.** It is a key with the scheme `variable`, without an address and without a user name.
- **A connected device takes an offered value**, and allows it to the computer that offered it, as it does with any offered key. A changed value reaches the computers that may use it.
- **No approval gives a value.** A run that asks for a key gets one that goes into a request. A question that names a value is answered as one for a key that the vault does not hold.

What this unit does not build:

- The commands that offer a value. They keep it on the computer until they do.
- A form that makes a value by hand. A value comes into the vault from a computer.
- A run that asks for an approval of a value. Only a computer to which the value is allowed gets it.

## Capabilities

### New Capabilities

- `values-in-the-vault`: what a value is, and what the extension does with one.

### Modified Capabilities

- `keys-offered-by-a-computer`: an offer can hold a value.

## Impact

- `extension/src`: `vault.ts`, `keys-for-an-approval.ts` and `offered-key.ts`. `extension/popup`: the form of an entry.
- `docs/decisions.md` and `extension/README.md`.
- No change of the server, of the host and of the commands. A device with an earlier version of the extension cannot read an entry that holds a value.
