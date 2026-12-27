# Proposal

## Why

On a Mac whose commands are connected, a command asks another device of the person for a key. The Chrome extension of that Mac cannot ask for a login while its vault is locked. A person who works on that Mac from afar, or an agent that drives its browser, stops at a sign-in form, although another device of the person holds the login.

An approval of another device is to give a locked extension one login, the one of the site at hand, while the vault of the asking computer stays locked. This unit builds the side that asks.

## What Changes

- On a Mac whose commands are connected, the icon that the extension puts into the field of a sign-in form asks another device while the vault is locked. Its title says so. Everywhere else the icon of a locked vault opens the popup, as today.
- A box below the field says what the asking waits for, has `취소`, and says why an asking ended without a login. An asking goes on while its tab shows sign-in pages of the site, and is withdrawn when the tab leaves them.
- After `승인` on another device the form is filled. The vault of the asking Mac stays locked, and the extension keeps the login in no storage.
- `vault-key` holds the login for the minutes that the card named, 15 without a setting. Within them the icon fills on a page of the same origin without a question. Another origin asks again. `vault-key lock`, a `vault-key hold` that opens the keys, and the end of the connection through which the login came end it before its minutes. `loginMinutes` in `vault-key.json` changes them, from 1 to 480.
- `vault-key` takes a login only when its address fits the page that was asked for.
- The record file gets a line for each asking and for each held login that the process gives, whichever program asked for it, with the origin and without a value.
- A run and the asking of a login on one Mac wait for each other. **The two sentences of a run that waits for another one say `다른 요청` in the place of `다른 실행`.**
- **The host and `vault-key` hand the user name and the password of a login in clear over their pipes.** Until now only ciphertexts and public keys of the vault went through the host.
- Not in this unit:
  - The card and the answer of the approving device: the unit `answer-a-login-in-the-extension`, which is merged before this one.
  - A change of the server. It takes a question and an answer as bytes that it does not read.
  - The asking on Windows, and on a Mac without connected commands.
  - An approval that opens the vault of the asking computer.

## Capabilities

### New Capabilities

- `logins-that-ask-another-device`: how the icon of a locked vault asks another device for the login of a site, what the box shows, what the host and `vault-key` hand each other, the question, which answer is taken, the held login, and its lines in the record file.

### Modified Capabilities

- `host-of-the-extension`: the answer to the asking of a login does not hold back the answers to the requests after it.
- `runs-that-ask-another-device`: a run takes turns with the askings of logins too, and the process gives a held login to the asking of one.
- `keys-for-commands`: the process that holds the keys takes and gives logins, so that it answers eight requests, and writes a line for each login that it gives. The record holds no user name and no password of a login.

## Impact

- In `extension/`: `content/inline.ts` and `content/protocol.d.ts`, `src/background.ts`, `src/host.ts`, `src/autofill.ts`, `src/update.ts`, and a new module that carries the askings of the tabs. No new permission.
- In `vault/src/`: `host.rs`, `host/request.rs`, `host/messages.rs`, and a new module of the host beside `host/commands_of_the_mac.rs`.
- In `vault-key/src/`: the command, the asking of a login beside `asking.rs`, `question.rs`, `answer_of_a_device.rs`, `protocol.rs`, `desk.rs`, `agent.rs`, `client.rs`, `places.rs`, `record.rs` and `news.rs`.
- `README.md` and `extension/README.md` get the asking and its limits. The sentence of `README.md` that the host handles ciphertexts alone is rewritten, and so is the entry on `src/host.ts` in `docs/decisions.md`. `docs/decisions.md` gets the decisions, and `docs/platform-facts.md` what the runs on a Mac show.
- `docs/requests-of-the-server.md` stays as it is, but for what an approval may ask for.
- The signed update brings the extension and the host and no `vault-key`. A person runs `scripts/install.sh` again to get it. Until then the icon opens the popup and says that `vault-key` is of an earlier version. After it, an asking ends no process of the earlier `vault-key` that holds an open key or serves a run: the box names `vault-key lock`, which closes the keys.
