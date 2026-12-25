# Proposal

## Why

On a Mac whose commands are connected, a command asks another device of the person for a key. The Chrome extension of that Mac cannot ask for a login while its vault is locked, so that a person who is away, or an agent that drives the browser, stops at a sign-in form. The devices of the person hold the login, and none of them can show such a question or answer it.

An approval of another device is to give a locked extension one login, the one of the site at hand, while the vault of the asking computer stays locked. This unit builds the side that approves.

## What Changes

- The popup of each connected device whose vault is open shows a card for a question of a login: which Mac asks, that its Chrome wants to sign in, for which site, for how long that Mac fills without asking again, and when it asked.
- The card lists the logins of the vault of that device that have a password and fit the site, each by its name and its user name, with the company at a login of a company, and with the site of its address where two would look the same without it. It shows no password. With more than one, the person picks one before `승인` can be pressed, and the last pick counts.
- `승인` gives that Mac the address, the user name and the password of that one login, sealed as the keys of a run are.
- When the vault holds no such login, the card says so and has `이유 보내기` in the place of `승인`. That answer is no refusal.
- `거절`, `명령 연결 끊기`, the wait for an answer, the first second without a press and what a failure shows are as on the card of a run. When a login comes to a card or goes from it, every card of the popup takes no press for a second.
- A question with a `kind` that the extension does not know, and a question of a login with a further field, are shown as ones that it cannot confirm. Today a field that the extension does not know is passed over.
- **The extension gives the password of a login in this one new way.** It gives one login for one press.
- When this unit alone is merged, a person sees nothing new: nobody asks for a login yet. The unit `ask-another-device-for-a-login`, which follows, makes a locked extension ask.
- Not in this unit:
  - The icon of a locked vault that asks, the fill, and the holding of the login on the asking Mac: the unit that follows.
  - A change of the server. It takes a question and an answer as bytes that it does not read.
  - An approval that opens the vault of the asking computer.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `approvals-in-the-extension`: a question is one of a run or one of a login. The spec gets the form of a question of a login, its card, the pick and its two answers, and each requirement that spoke of keys for every question says which of the two it is about.
- `entries-of-an-account`: the answer to an approval of a login is among what a device may send of an entry.
- `entries-of-a-company`: the same holds for a login of a company.

## Impact

- In `extension/src/`: `question-of-an-approval.ts`, `contents-of-a-card.ts`, `messages-of-the-approvals.ts`, `answer-to-an-approval.ts`, `approvals.ts`, `words-of-an-approval.ts`, and a new module that finds the logins for a page beside `keys-for-an-approval.ts`. In `extension/popup/`: `card-of-an-approval.ts` and `popup.css`. `site.ts` is used as it is.
- No new request, no new permission, and no new field in the vault file.
- `extension/README.md` gets what the card of a login shows and that an approved login leaves the device, `docs/requests-of-the-server.md` that an answer may hold a login, and `docs/decisions.md` the decisions.
- An extension from before this unit shows a question of a login as one that it cannot confirm, without a button to answer it.
