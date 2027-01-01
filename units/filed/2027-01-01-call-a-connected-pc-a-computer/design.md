# Design

## Context

Read in the code at `8291148`. The texts were looked up with a search for the word `Mac` in lines that hold Korean.

- The extension shows the same texts on macOS and on Windows: `account-words.ts` has one set of words and knows no system.
- `crates/vault-key` is built for macOS and for Linux, and its messages are the same on both.
- Some messages of the commands reach the page through the host, such as those of `asking_for_a_login.rs`. The extension shows them as they come.

The unit touches what a person reads. It stores no data and changes no request.

## Goals / Non-Goals

Goals:

- A text that the extension or `vault` shows about a connected computer is true on a Mac and on a PC.

Non-Goals:

- To tell a Mac from a PC in a text.

## Answers to the questions of the design levels

### Content

- **One name for one thing.** A computer whose commands are connected is `컴퓨터` on the page, on the card, in the popup, in the messages of `vault` and in the READMEs. `기기` stays the word for a device of the account, which can be the same computer.

## Decisions

### One word on each system

- Decision: `컴퓨터` also stands on a Mac.
- Reason: the list of one account holds Macs and PCs together, and is shown on each of them. A heading has to fit each row.
- Rejected: the word of the system at hand, `Mac` or `PC`. The heading of the list and the messages on another computer would still need a word for both.

### `Mac` stays in a text that is true of a Mac alone

- Decision: `Touch ID 나 Mac 비밀번호`, the Secure Enclave, and the sections of `README.md` on opening the keys away from a Mac keep the word.
- Reason: a PC has none of these.
- The help and the messages of `vault otp`, which runs on macOS alone, say `컴퓨터` all the same. They stand beside those of the other commands in one help text, and the word is true there too.

### The names in the code stay

- Decision: `connected-macs.ts`, `headingOfTheMacs` and the English text of the specs are not renamed.
- Reason: no person who uses the vault reads them, and the change of the texts can be read on its own.
- Cost: a reader of the code finds `Mac` for a thing that can be a PC.

### An older half shows the older word

- Accepted: while the extension and `vault` are of different versions, the messages that come from `vault` say `이 Mac` beside the new words of the page.

## Scenario review

37 modified requirements were compared with those of the main specs, with each `Mac` and `컴퓨터` that stands before a Korean particle, and that particle, taken as one sign. Each of the 37 is the same but for that word. No clause, no condition and no behavior was added, taken out or changed, so no run was sent to search the scenarios.

Ended: 2027-01-01T08:46:02Z

Cut:

- none
