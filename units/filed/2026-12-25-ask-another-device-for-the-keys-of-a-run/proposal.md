# Proposal

## Why

A command that an agent starts with `vault-key run` needs a person whenever the keys are not open. The person sits at the Mac for Touch ID, or reads a code of six digits from an authenticator app and types it into the chat with the agent. The first does not work from another place. The second makes the person carry a number for the program, opens every key of the vault at once, and asks each Mac to keep the key of the file of the vault in a file that its root reads.

With the units `connect-the-commands-of-a-mac` and `answer-an-approval-in-the-extension`, a Mac has keys with which it can ask, and the extension answers. No run asks yet.

## What Changes

- **On a connected Mac, `vault-key run` asks the devices of the person in the place of a presence.** It adds an approval for the keys that are not open, says that it waits, and starts its command when the person approved. The agent does nothing for it, and nobody types a code.
- The Mac gets the named keys and no other. Each is open there for its own minutes: `keyMinutes`, or `askedMinutes` for a key that is asked for at each use. Until they end it stays what the device gave.
- A refusal, a key that the approving device does not hold or holds more than once, 10 minutes in which the Mac read no answer, and an answer that does not open end the run with 1, each with words of its own.
- Runs that start side by side ask one after another, so that runs of one key need one press. A run waits for the others for 10 minutes at the most.
- When the server gives no answer to a second try either, or no longer knows the Mac, the run says so and asks for Touch ID at the Mac as today, also while the Mac holds keys that a device gave.
- The record of the runs has `device` as a way to a key, and a line for each run that got no key from a device, with the reason. A run whose line cannot be written says so. `vault-key state` says which keys a device gave and until when.
- When this unit is merged after the two others, a person who connected the commands of a Mac meets the change at the next run there: no prompt of Touch ID, and an approval in the extension, also in that of the same Mac when they sit at it. Who connected none meets nothing new.
- `vault-key stand` and `vault-key-code` stay as they are on every Mac. A code closes the keys that a device gave, and the next run asks for them again.
- Not in this unit:
  - The requests of the server for approvals, which this repository does not hold. This unit is tried against a stand-in of the server until they are there.
  - A vault of Chrome that is locked and asks another device.

## Capabilities

### New Capabilities

- `runs-that-ask-another-device`: when a run asks and for what, the bytes of a question, how a run waits, what it does with each answer, when it asks at the Mac after all, and how the keys of an answer are held.

### Modified Capabilities

- `keys-for-commands`: what a run does where no key is open holds for a run that asks at the Mac, the process takes the keys that a device gave as a sixth request, and the state and the record name them. A process that holds such keys alone still asks for a presence, gives way to `vault-key hold`, and is not closed for a standing address. The programs that write the record file take a lock of it.

## Impact

- In `vault-key/`: `src/main.rs`, `src/client.rs`, `src/agent.rs`, `src/opening.rs`, `src/protocol.rs`, `src/keys.rs`, `src/policy.rs`, `src/record.rs`, `src/state.rs` and `src/hold.rs`, and new modules for the question, the answer and the requests to the server.
- `docs/requests-of-the-server.md` gets `POST /api/approvals`, and `GET` and `DELETE /api/approvals/<id>`, `README.md` the use and what it protects against and does not, `docs/decisions.md` the decisions, and `docs/platform-facts.md` what the first run on a Mac shows.
- The signed update does not bring `vault-key`. A person runs `scripts/install.sh` again to get this unit. A Mac that was connected before that goes on asking for Touch ID.
- A process of an earlier `vault-key` that holds the keys open on a connected Mac is ended by the next run there, which says so. `vault-key state` says it before that run. When the process does not end within 10 seconds, the run ends with 1 and says that it still holds the keys.
