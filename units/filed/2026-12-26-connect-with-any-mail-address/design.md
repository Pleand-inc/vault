# Design

## Context

Read at `94377d5`.

- `settingsOfTheServer` of `extension/src/server-settings.ts` needs `mailDomain`. The page of the account, the options page at `패스키로 금고 만들기` and the background script read the settings of a server with it.
- The page uses the domain in three places of `extension/src/account.ts` and `extension/account/account.ts`: the description of the field, the check of what was typed, and the message at the field. The connection does not hold it.
- For a device that holds a connection, `settingsOfTheServerOf` makes a domain out of the address of the connection. The step of the address shows no field there, so nothing reads that domain.
- `extension/src/match.ts` takes a refusal of the words of the shops other than 401 as no answer. The device then holds no words, and `passwords-that-the-vault-changes` lets it change no password.
- A server answers `POST /api/codes` with 202 for each address that is a mail address, so a device cannot learn from it that an address was refused.

The unit touches the screens of the page of the account.

## Goals / Non-Goals

Goals:

- A person with any mail address connects a device to a server that takes any.
- Nothing changes at a server that names a domain.

Non-goals: those of `What stays out` in the proposal.

## Decisions

### A server without a domain of the mail leaves `mailDomain` out

Reason: a value that is there is a domain, and the reader of the settings needs no second meaning for it. A server that sends `*`, `null` or an empty text made a mistake, and is refused with the whole answer as before.

- Rejected: `*` as the value. A vault that shows the value to a person would show `@* 메일로 코드를 보내요`.
- Rejected: a second setting that says that the server is open. Two settings can disagree.

### The page checks the form of the address before it sends it

The form is that of the mail addresses of `zod`, up to 254 characters.

Reason: the server answers 202 for an address that it cannot mail, or refuses the request with a status that the page tells as a fault. The person would wait for a code, or read that something went wrong, for a mistake in typing that the page can see.

- Rejected: the check of the field of the browser (`type="email"` with `checkValidity`). It takes `name@localhost`, and its messages are in the language of the browser, while the page keeps the form out of that check with `novalidate`.
- Cost: an address with letters outside ASCII is refused, although some mail servers take one.

### The label is `메일 주소` at an open server

Reason: a person of an open server may be in no company. `회사 메일` would tell them that their address is not taken. The words are those that the web of the vault shows on its page of the sign-in, so that one person meets the same words in both places.

### The page keeps what it says of a company elsewhere

`회사 계정`, `회사 계정에 연결` and `회사 서버` stay.

Reason: the page has to say them before it knows which server a person names. Other words for them are a change of the whole extension and of its documents.

## How it is tested

- The settings with and without `mailDomain`, and each value of it that is refused, by a test of the function that reads them.
- The three words, the address that is sent and the texts that are not, by tests of the page with a server that stands in for an open one.
- The page in Chrome with an open server, by one part of the run `test:account`.

## Scenario review

3 requirements with 10 scenarios were searched: 25 clauses, 3 of them shown in part, and 2 behaviors.

Ended: 2026-12-26T02:38:59Z

Cut:

- `The page asks the server for a code for an address of the company`: reworded to name a server whose settings hold `mailDomain`. Its three scenarios stayed as they were.
- `The page asks a server that names no domain of the mail for a code for any mail address`: written as a requirement of its own, because it can fail while the one for a domain holds.
- `The page takes the settings of a server as a whole or not at all`: reworded, the scenario `Settings without a domain of the mail` written, and `Settings that do not fit` reworded to name the three values that stay needed and three wrong values of `mailDomain`.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A name without a space at its ends, without a separator of paragraphs, and that is a text | | `Settings that do not fit` names a space at one end, U+2029 and a number |
| Settings that do not fit keep what was typed | | `Settings that do not fit` names the typed text |
| A text that has `@`, no space and a fitting length and is no address sends nothing | | `A text that is no address at an open server` names `lee@`, `@other.example`, `lee@@other.example` and `lee..kim@other.example` |
| An address whose domain has no dot, or one with letters outside ASCII, is sent at an open server | `A mail address is a name, one @ and a domain that holds a dot, in characters of ASCII and without a space`, from the decision on the form of the address | `A text that is no address at an open server` names `lee@other` and `이영희@other.example` |

Asked:

- none

Dropped:

- A text that is no address and ends in the domain, such as `lee other@company.example`, is sent at a server that names that domain. The proposal keeps such a server as it was before.

Not searched: the scenarios and the sentence that the table names.
