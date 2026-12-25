# Proposal

## Why

The commands of a Mac can be connected to the account of a person, as the unit `connect-the-commands-of-a-mac` builds it. Such a Mac is to ask the devices of the person for a key in the place of Touch ID or of a code. The devices hold the keys, and none of them can show a question or answer one.

## What Changes

- On each connected device whose vault is open, the icon of the extension shows how many approvals wait.
- The popup shows a card for each: which Mac asks, for which program, for which keys, for how long each key opens, and when it was asked, with `승인` and `거절`.
- `승인` gives that Mac the named keys and no other, sealed so that they open for that question on that Mac alone. A key of a company is given as one of the person, and the card shows the company at it.
- When the vault of the device does not hold a named key, or holds more than one of that name, the card says so at the key, and has `이유 보내기` in the place of `승인`. That answer is no refusal. It ends the request for every device of the person, and the card says before the press that another device may still approve.
- A press counts for what the card shows: when the vault changed under the card, nothing is sent, and the card says so. A card takes no press in the first second after it appeared or its buttons changed, and no focus by itself.
- The card offers to end the connection of the Mac that asks, `명령 연결 끊기`, after the confirmation of the page of the account.
- **The extension gives the value of a key in this one new way.** It still shows none and fills no form with one.
- When this unit alone is merged with the one before it, a person sees nothing new: each open vault asks the server every 30 seconds, and nobody asks for an approval yet. `ask-another-device-for-the-keys-of-a-run`, which follows, makes a Mac ask.
- Not in this unit:
  - The bytes of a question and what a run does with an answer: the unit that follows.
  - The requests of the server for approvals, which this repository does not hold. This unit is tried against a stand-in of the server until they are there.
  - A notification, and a phone app that approves. Until then a person learns of an approval from the agent, or by seeing the icon.

## Capabilities

### New Capabilities

- `approvals-in-the-extension`: how the extension learns of an approval, what it shows, how a person answers, and the bytes of an answer.

### Modified Capabilities

- `account-of-a-device`: the background script sends the requests for the approvals too.
- `entries-of-an-account`: the two sealed answers to an approval are among what a device may send of a key.
- `entries-of-a-company`: the same holds for a key of a company.
- `keys-for-commands`: the extension may give the value of a key in the answer of `승인` to an approval.

## Impact

- In `extension/`: `src/background.ts`, `src/server.ts` and `src/share-agent.ts`, whose number on the icon gives way to that of the approvals, new modules for the question, the answer and the approvals, and the page `popup/`. No new permission: the manifest has `alarms`, and its least version of Chrome, 120, takes an alarm of 30 seconds.
- `docs/requests-of-the-server.md` gets `GET /api/approvals` and `PUT /api/approvals/<id>`, `extension/README.md` what the popup shows, and `docs/decisions.md` the decisions.
- Each open vault of a connected device sends 120 requests an hour more.
- An extension from before this unit sends none of the new requests and goes on as it is.
