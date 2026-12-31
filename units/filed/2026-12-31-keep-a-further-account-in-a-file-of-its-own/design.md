# Design

## Context

Read in the code at `c82e920`. Where a run is named, the test worlds of the extension were run in memory; the rest was not run.

- The extension reaches the file through `read` and `write` of the host (`readVaultFile` and `writeVaultFile` of `extension/src/store.ts`, `fileOfThisDevice` of `this-device.ts`). Neither names a file.
- The storage of the extension is named by the identifier of the file: the connection, the agreements, the companies, the settings of the keys (`store.ts`, `connection.ts`). Two files have two identifiers, so these stand apart already.
- The storage belongs to one profile of the browser, and the file to the user of the computer.
- The match of the person takes every entry without `company` (`match.ts`), and the match of the companies takes a company that the server does not list as one that was left (`leaving-companies.ts`). In a run, an account that was in no company matched a file that held an entry of a company: the entry became a personal one, and the next match of the member deleted it at the company for everybody.
- In another run, an entry without a mark went to the account that matched first.
- `form::read` of `crates/vault-file` and `vaultProblem` of `extension/src/vault.ts` refuse a file with neither a master password nor a passkey.
- The key of a file stays the same when its master password, its recovery key or its passkeys change. Only what wraps it changes.
- The connection is first kept after the right code, or after the connection key when the account has one (`waiting` in `account.ts`), and before the server gets the device. It is sealed with the key of the file. A connection that ended keeps its address and its server, but for one that its person ended, which a later match takes away.
- What a match reached is kept under one name in the session storage (`STATE_OF_THE_MATCH`, `STATE_OF_THE_COMPANIES`), so a second match overwrites the first.

The unit touches the architecture, in who owns the entries of an account and in what the host and the extension exchange, the code, one page and the popup, and their words.

## Goals / Non-Goals

Goals:

- Two accounts on one device, opened once, with no entry of one at the other.
- A device with one account behaves as before, and its file and its storage stay as they are.
- An earlier extension and an earlier `vault` cannot harm a further account.

Non-Goals:

- The commands of a Mac for a further account.
- The automatic change of a password or of a key, and the record of the uses of a key, for an entry of a further file. The screen of an entry offers no automatic change where the place is in a further account.
- A new passkey of a site, and an entry that another device sends, in a further file. Both go into the first file, and the person moves them with `보관할 곳`.
- A defence against a program that runs as the user while the vault is open.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** Each file owns the entries of one account. The first file owns the way to open the vault. Which files belong to a vault stands in the further files themselves, in `openedBy.vault`, and which account each is for in its `account`, and in no list beside them.
- **Which side wins when two places differ.** None has to: each file is the one place of its own entries, also when two files hold entries that are alike, as after a move that was cut. The address and the server of a further account are those of its file, and the connection of a profile is made for them.
- **Compatibility.** Under [What the programs exchange](#what-the-programs-exchange).
- **Partial failure.** A further file that does not open, or that cannot be read, takes away its own entries and nothing else, and the popup says so. A match of one account that stops leaves the others running. A move writes the new entry before it deletes the old one, so that a cut leaves two entries and never none.

### Code

- **Responsibilities.** `crates/vault-file` knows the form of a further file and its place from an identifier, and reads no key of it. The host lists, reads and writes. The extension has one value for the files of the device, which gives each file with its key, and the match, the popup and the background take a file from it.
- **External values.** The identifier of a further file comes from the extension and becomes part of a path: it is decoded to 16 bytes and written in hexadecimal, so that no text of a request reaches the path.
- **The combined path.** One scenario goes from the button of the page through the file, the match and the popup to the two accounts ("Two accounts with an entry each").
- **Two languages.** The form of a further file stands in TypeScript and in Rust. The tests of both read one file of examples in `test-vectors`.

### Screen

- The person decides on the page which account they look at, and on the screen of an entry where it is kept. With one account neither screen changes, but for the one button.
- The page names the account that it shows, since the acts on it, such as `연결 끊기`, are of that account.
- A row of the first account carries no name of an account. Only the rows of a further one do, so that a list that is mostly of one account gets no text in each row.

### Content

- `다른 계정 연결하기` stands beside `다른 기기 연결하기` and has its form.
- `이미 있는 계정이에요. 아래 목록에서 골라 주세요` says why nothing was sent and where the person finds the account.
- `개인 (<name of the account>)` keeps the word `개인` that the place has today.
- `열지 못한 계정이 있어서 그 계정의 항목은 보이지 않아요` names no account, because the name stands in the file that did not open.

## What the programs exchange

| Between | Message | Values | An earlier program |
| --- | --- | --- | --- |
| extension → host | `further-list` | none; the answer has `furtherVaults` and `unread` | an earlier host answers `unknown-type`: the extension has the first file alone and offers no further account |
| extension → host | `further-read` | `furtherVault`; the answer is that of `read` | not sent to an earlier host |
| extension → host | `further-write` | `vault`, `baseRevision`; the answer is that of `write` | not sent to an earlier host |
| earlier extension → host | `read`, `write` | the first file | it sees no further file |

## Decisions

### Each account has a file of its own

- Decision: the entries of a further account stand in a further file, and those of the first account in the file of today.
- Reason: a program of an earlier version, a second profile of the browser and a filter that is missed in new code each read the first file whole. With the accounts in two files none of them can send an entry of one account to the other, or take an entry of a company for one that was left.
- Rejected: one file with a mark on the entries of a further account. It keeps a move in one write and needs no request of the host. The run above shows what a program that does not know the mark does with it.
- Cost: the list, the fill and the match read several files, and a move is two writes.

### The key of the first file opens the further ones

- Decision: a further file holds its own key, encrypted under the key of the first file, and has no master password, no recovery key and no passkey.
- Reason: the vault is opened once. A change of the master password does not touch the further files, because the key of the first file stays.
- Rejected: the same key for both files. One key would open the entries of both accounts wherever one of the files is taken, and the file could not say which vault it belongs to by opening alone.
- Cost: a further file cannot be opened without the first. When the first is lost, the entries of a further account come back from its account, and those that were not sent yet do not.

### A further file names its account

- Decision: the address of the server and that of the person stand in the further file, encrypted under its own key.
- Reason: the connection belongs to one profile of the browser and goes away when its person ends it, while the file stays. With the account in the file each profile shows the same accounts, the rows keep their name after an end, and an account that is connected again finds its file.
- Rejected: the name from the connection alone. In a second profile the file would have no name, and connecting its account there would make a second file with the same entries.
- Rejected: the account as open text in the file. An address of a person is not needed by the host.

### The requests for the further files have names of their own

- Decision: `further-list`, `further-read` and `further-write`.
- Reason: a host of an earlier version ignores a field that it does not know. It would answer `read` with the first file, whichever file a new field names, and `write` would put a further file in the place of the first.
- Rejected: a field `file` on `read` and `write`, with a question for the version of the host before it.

### The file is made right before the connection is kept

- Decision: until then the identifier and the key of the further file stand in the memory of the page. When the file is not written, no connection is kept.
- Reason: a person who goes back leaves nothing behind, and no connection names a file that is not there.
- Rejected: a file at the press of the button, which leaves an empty file for each try.

### The end of a further account leaves its file

- Decision: the file stays with its entries, as the first file does when its connection ends. The account stays in the list of the page, and is connected again from there.
- Reason: the entries belong to the person. An end that deleted them would take away the ones that were not sent.

### An account stands once on a device

- Decision: the address of an account that the device has is refused before a code is asked for, also when that account has no connection now, and the message sends the person to the list.
- Reason: two files of one account would show each entry twice.
- Rejected: taking up the file of that account from the step of the address. The page would change the account that it is open for in the middle of its steps.

### An entry is held together with its file

- Decision: the popup holds each entry with the file that it was read from. The icon in a form names an entry of a further file by the identifier of the file and that of the entry, `<file>/<entry>`, which is compared as a whole and not taken apart. The uses of a key are looked up within one file.
- Reason: the same identifier can stand in both files. An earlier extension in a second profile of the browser can connect the first file to the account of a further one, and a match brings the entries of that account with their identifiers. So does a backup that is restored.
- Rejected: the identifier of the entry alone. An edit, a deletion or a fill would take the first of the two that it finds.

### A move reads the entry from its file anew

- Decision: the move takes the entry as the file has it at that moment, puts the changes of the person on it, adds it to the other file and then deletes it where it was.
- Reason: a match may have changed the entry while the screen was open.
- Cost: the two writes can be cut between them. The entry then stands in both files, and the popup says so.

### What a match reached is kept for each account

- Decision: the two names of the session storage get the identifier of the file for a further account and stay as they are for the first one.
- Reason: the page shows the state of the account that it shows.

## Risks

- A match that is given the file of one account and the connection of another would do the harm that this design avoids. The two come from one value, made in one place, and the test of the scenario "A company of one account" runs both matches twice.
- The answer of the host for each file may have 1 MiB, as today. Two accounts have twice that room.

## Scenario review

15 requirements with 23 scenarios were searched. The run returned 45 clauses, of which 21 were shown by no scenario or in part, and 12 behaviors that every scenario of a requirement let through.

Ended: 2026-12-30T22:24:08Z

Cut:

- "The page shows one account and leads to the others" was split into "The page names its account and leads to the others" and "An act on the page is of the account that the page is open for": it stated two behaviors, and its one scenario showed the second alone.
- "From one account to the other" and "One account" were written for the first of the two, which had no scenario.
- The first requirement got what the link of the options page opens, and what a device with one account shows.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The recovery key and the passkeys of the first file leave a further file open | none needed | "One opening for both" |
| A further file that does not open is told nowhere | "The popup says that the entries of an account are missing" | "A file that does not open and one that is not read" |
| A file that is made before the step of the connection key | none needed | "A person who goes back" |
| A connection that is kept although the file was not written | "When the host does not write the file, it SHALL keep no connection" | "A file that is not written" |
| A second file for an account that is connected again | "A connection that is kept later for an account that has a file SHALL use that file" | "An account that is connected again", "Another profile of the browser" |
| What a connected account without its file does | none needed | "A further file that is gone" |
| The button on the page of a further account, and beside a first account that ended | none needed | "When the button is there" |
| An address that a further account has, and an address that is typed for the first account | "an address that another account of the device has" | "The address of an account that is there" |
| The server of each account, and two accounts with one address | the name of an account in the Purpose | "From one account to the other", "Two further accounts, one of which has the address of the first" |
| An act on the page of the first account, and the storages of the other one | none needed | "The end of a further account and of the first one" |
| The order of the matches, and a further account beside a first one that is not connected | "The background script matches each connected account" | "The order", "A server that is away, and a first account that is not connected" |
| What a match reached for one account on the page of the other | "SHALL be shown on the page of its account alone" | "A server that is away, and a first account that is not connected" |
| The entries of a further account that ended, and an edit of an entry of a further file | "whether or not its account is connected" | "One list", "An edit and a deletion" |
| The row of an entry of a company in a further account | "the row of an entry of a company the name of the company alone" | "Three rows" |
| A company of a further account, and the place of an entry that is there | "each such company of a further account" | "The places", "An account that ended" |
| A new identifier, a change made together with the move, a move from and to a company, and an earlier move that leads to the entry | "with the company of that place or without one", "each entry there that leads to it" | the three scenarios of the move |
| A lock and a text file in the folder, a file that cannot be read, and one under the name of another identifier | "whose name ends with `.json` and starts with no dot" | "Further files of two vaults", "Files that are not read" |
| `invalid`, `io` and 15 bytes for `further-read` | none needed | "A further file of another form, and one that cannot be read", "What is no identifier" |
| The fields as they were sent, the lock and the mode for `further-write` | none needed | "A first further file and a change", "A further file that is locked" |
| A further file that has another way to open too | "a vault that is no further file" | "What is no further file of the vault" |

Asked:

- none

Dropped:

- none

Not searched: the requirements "The popup says that the entries of an account are missing", "A page for a further file asks for the account that the file names", "The step of the server for a new account starts with the server of the first one", "The background script matches each connected account", "A row of a further account carries its name", "A move that is cut leaves the entry in both accounts" and "The host refuses what is no further file of the vault", the field `account` of a further file, and each scenario of the table that the search did not have.
