# Proposal

## Why

A program that works for a person cannot use the vault without that person. A key goes into the vault only at a terminal, where `vault add` asks for the master password and for the value typed twice. A key comes out only after the whole vault was opened by a presence, by a code or by another device, also for a key of the lowest level. A program that makes a key of a service therefore keeps it in the keychain of the Mac, reads it there with one command, and never asks the vault.

`vault-key` also gives a key in one way alone: it attaches the value to an HTTP request. The address of a database, the token of a command-line tool that talks to its service by itself, and a value that is piped into the secrets of another service cannot be given so.

This unit lets a program add a key and use it on its Mac with no person and no secret, and gives a second way to hand a value to a command.

## What Changes

- **`vault-key add`.** `vault-key add <name> --key <scheme> --url <address> --in <environment> --until <day>` takes the value from its standard input. It needs no terminal, asks nothing, and needs neither a secret nor an open vault. The value is sealed to an enclave key of the Mac that asks no person, which the first add makes, and kept in `added-keys.json` beside the settings file. The file holds no value in the clear, and a key whose name, environment, scheme, address or end was changed in the file no longer opens. An add ends with 0 only for a key that this Mac opens, and changes no file when it does not.
- **A run of an added key asks no person.** `vault-key run` looks for a name among the added keys of the Mac first. A run of an added key starts at once: no presence, no code, no other device, and no reading of the vault file. A key is found by the run that follows its add. The requests of such a run are judged and sent on as those of every run are, to the host of the key alone. A run that goes on keeps the key that it started with: a replacement, a removal, a lock of the keys of the vault and a lock of the screen do not reach it.
- **A locked screen.** While the screen of the Mac is locked, no key is added and no run of an added key starts, because the enclave key does not open then.
- **The scheme `variable`.** A key of this scheme is given to the command of a run as the value of one variable, with `vault-key run <name> <variable> -- <command>`. It is for a value that no HTTP request carries. No address, no token and no proxy stand between the command and the value, and the command keeps the value that it got.
- **Rules that keep the added keys few.** An add of a name and an environment that an added key has takes its place. A key with `--until` starts no run and sends no request after that day, and the first add or removal that comes 30 days after it or later takes it out. `vault-key remove` takes a key out, `vault-key added` names the keys without their values, and the file holds 256 keys at the most.
- **The record.** An add, a removal and each run of an added key, a refused one among them, leave a line in the record of `vault-key`, without a value. The line of a run says whether the command got the value itself.

What this unit does not build:

- Bringing an added key into the vault itself. After this unit an added key is on the Mac that added it: the list of the extension and of `vault list` does not show it, another device does not get it, and the vault does not change it on a period. The unit after this one does that.
- An added key that asks a person. A key that is to ask is typed into the vault by a person, as today.
- The scheme `variable` for a key of the vault.
- The scripts and the skills of a harness that calls these commands.

What stays as it is:

- `vault`, the extension, the file of the vault, the server and the app. This unit changes `vault-key` and its documents alone.
- Each key of the vault: how it opens, its level, its window and its approvals.
- A Mac gets `vault-key` by `scripts/install.sh` alone, with the password of an administrator. No release brings this unit to a Mac.

## Capabilities

### New Capabilities

- `keys-that-a-program-adds`: how a program adds a key without a person, what the file of the added keys holds, how a run gets an added key, the scheme `variable`, the end of an added key, the commands that name and remove the added keys, and their lines in the record.

### Modified Capabilities

- `keys-for-commands`: a run asks for no presence when each of its names is an added key; a run takes a name from the added keys before it names an open key; a run of a key of the scheme `variable` gives its command the value; a refused name is told the environments under which it is an added key; a run whose names are each an added key does not wait while the prompt for a key of another run is shown; the line of a run names an added key by the word `added`, and one of the scheme `variable` by `added-as-a-value`.

## Impact

- `vault-key/src`: the commands `add`, `remove` and `added`; the file of the added keys with its lock; the sealing to an enclave key and the opening through `vault-key-presence`; the choice of a key for a run, which gains the added keys; the run of the scheme `variable`; the lines of the record.
- `vault-key-presence/main.swift`: no new kind of key. The enclave key of the added keys is of the kind that the asking keys of a connected Mac are.
- `README.md` and `docs/decisions.md`: the commands, what an added key is and is not, and the reasons.
- A program of the same user can add a key and can use an added key. It can do both with the keychain today.
