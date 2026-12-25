# Proposal

## Why

A command that an agent starts with `vault-key run` needs a person whenever the keys are not open. The person sits at the Mac for Touch ID, or types a code of six digits from an authenticator app into the chat with the agent. The first does not work from another place, and the second opens every key of the vault at once.

The person already has devices that hold the same keys: the extensions that are connected to their account. For a Mac to ask them, the devices have to know which Mac asks, and the Mac has to hold keys of its own with which it asks and with which it alone opens an answer. Nothing gives a Mac such keys today.

## What Changes

- On the page `회사 계정` of the extension on a Mac, a person connects the commands of that Mac to their account with one press, `이 Mac의 명령 연결하기`.
- The page of every device lists the Macs whose commands are connected, under `명령을 연결한 Mac`, and ends each after a confirmation.
- When the commands of the Mac are connected to another account, the press asks first whether to connect them to this one, because the connection to the other ends.
- The question before a device is ended says when that also ends the connection of a Mac, and that it may do so when the page could not read which Macs are connected.
- The page of a device ends by itself what an earlier press left behind: a connection that the device added and that its Mac does not hold.
- The Mac makes two private keys in its Secure Enclave and keeps the connection in a file of its own. The keys are used without Touch ID, also while the screen is locked. When the page of the Mac learns that the connection ended, the Mac forgets it.
- When this unit alone is merged, a person can connect, see and end the commands of a Mac, and **no run changes**: `vault-key run` asks for Touch ID or a code on a connected Mac as on every other. While the server does not know the requests, the page shows neither the list nor the button.
- Not in this unit:
  - What the extension does with an approval: the unit `answer-an-approval-in-the-extension`, which follows this one.
  - A run that asks: the unit `ask-another-device-for-the-keys-of-a-run`, which follows that one.
  - The requests of the server for asking devices, which this repository does not hold. This unit is tried against a stand-in of the server until they are there.

## Capabilities

### New Capabilities

- `connection-of-the-commands`: how the commands of a Mac are connected, listed and ended, the keys of the Mac, the seal, the description and the key of the questions, and what the Mac keeps.

### Modified Capabilities

- `account-of-a-device`: the question before the end of a device names the Macs whose commands end with it.
- `host-of-the-extension`: the requests that begin with `asking-device-` belong to the new spec.

## Impact

- In `vault-key/`: `src/main.rs`, `src/enclave.rs` and `src/places.rs`, a new module for the connection, and `vault-key-presence/main.swift`, which makes and uses two more keys.
- In `vault/`: `src/host.rs`, with a part for the four requests, for the status, the keys, the connection and its forgetting.
- In `extension/`: `src/host.ts`, `src/server.ts`, `src/account.ts`, `src/account-words.ts`, a new module for the seal, the key of the questions and its wrapping, and the page `account/`. No new permission.
- `docs/requests-of-the-server.md` gets the requests under `/api/asking-devices` and what the end of a device ends, `extension/README.md` the use, `docs/decisions.md` the decisions, and `docs/platform-facts.md` what the first tries on a Mac show.
- A person whose Mac has `vault-key` runs `scripts/install.sh` once more, because the signed update brings `vault` and the extension and not `vault-key`. Until then the page offers no connection there.
- An extension from before this unit sends none of the new requests and goes on as it is.
