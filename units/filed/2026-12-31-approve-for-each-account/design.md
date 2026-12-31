# Design

## Context

Read in the code at `41cef42`. Nothing was run for it.

- `src/approvals-of-this-device.ts` makes one `ApprovalsOfADevice` over `fileOfThisDevice`, which is the first file. It asks one server and opens each card from one file.
- `ApprovalsOfADevice` takes its file, its key, its clock and its connection from the value that it is made with. A further file (`FurtherFile` of `src/further-files.ts`) has each of these.
- The settings of the keys that a device keeps are named by the identifier of the file (`nameOfTheSettingsOfTheKeysOf` of `src/store.ts`), so those of two accounts stand apart already.
- The number of the waiting approvals stands as one number in the session storage. The browser ends the background script after about 30 seconds without work and starts it again at the next alarm, so what it holds in memory is often gone at the next question.
- The card of the options page compares what a passkey or the master password opens with the key of the file whose settings it changes. For a further file that key is another one.
- `askingDeviceBeside` of `src/settings-for-the-mac.ts` compares the connection of the commands with the server and the person of an account. The copy of the settings is sealed with the key of the file, and the commands open it with the key of the first file.

The unit touches the architecture, in what the popup and the background script exchange and in what each account owns, the code, the popup and the options page, and their words.

## Goals / Non-Goals

Goals:

- A device approves for each of its accounts, and no value of one account goes to a Mac of the other.
- A device with one account shows and sends what it did.

Non-Goals:

- The commands of a Mac for a further account: whom they ask, and which settings they follow.
- A defence against a server that names an approval by the identifier of one at another server, beyond keeping the two cards apart.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The account owns its approvals, its settings and its number. The icon holds the numbers beside each other and shows their sum.
- **Which side wins when two places differ.** None has to. An answer is made from the file, the connection and the key of the account that the message names, and a card that does not belong to it opens to nothing there.
- **Compatibility.** The messages go between the popup and the background script of one build. No request of the host or of the server changes. The number of the icon stands in the session storage, which the browser empties when the extension is updated.
- **Partial failure.** Each account is asked by itself. A server that does not answer, a file that is not read and a connection that ended leave the cards, the number and the settings of the other accounts as they are.

### Code

- **Responsibilities.** `approvals.ts` serves one account and does not know that there are others. `approvals-of-this-device.ts` finds the account that a message names and makes its value. The popup holds one group of cards for each account and one place in which all of them stand.
- **External values.** The identifier of a further file in a message comes from a page of the extension. The background script reads the file by it and opens it with the key of the first file, or answers as for a file that is not read.
- **The combined path.** One scenario goes from two Macs through two servers, two files and the popup to two answers ("One key of one name in both accounts").

### Screen

- The person decides on a card whether a Mac gets a key. With two accounts the card has to say for which one, because one Mac can ask for either and one name of a key can stand in both.
- A card of the first account stays as it is. The name stands on a card of a further account alone, as it does in the list, so that nothing is added where it says nothing.
- A card that appears stands below those that are there, whichever account it is of, so that no button moves under a press. Cards that are taken away move the ones below them, and every card that is left then takes no press for a second.

### Content

- The name of the account stands alone in its line, as in a row of the list.
- `이 기기의 연결이 끊겼어요 (name@home.example)` and `내 개인 키 (name@home.example)` put the account in brackets, as `보관할 곳` does.

## What the programs exchange

| Between | Message | Change |
| --- | --- | --- |
| popup → background script | `approvals-list`, `approvals-prepare`, `approvals-answer`, `approvals-end` | each gets `furtherVault`, the identifier of the further file, or `null` for the first account |

## Decisions

### The popup asks for each account by itself

- Decision: one message for each account at each look, and one answer to each.
- Reason: a server that does not answer is waited for up to 10 seconds. One answer for all accounts would hold the cards of the others back for as long.
- Rejected: one message whose answer lists every account.

### A message names the account by its further file

- Decision: `furtherVault`, as in the requests of the host, and `null` for the first account.
- Reason: the first account has to have a name also when its file is not read, so that the identifier of its file does not serve.

### The background script makes the value of a further account for each message

- Decision: nothing that holds the key of a further file outlasts a message. What outlasts it is the number and the order of the readings.
- Reason: a value that stays would hold the key of the further file after a lock.
- Cost: a further file is read twice for a message, once to open its key and once for its entries.

### The number of each account is kept apart

- Decision: the session storage holds one number for each account.
- Reason: the background script starts anew between two questions. With the sum alone it could not tell what an account whose server is away had counted for.
- The number of a further account stands under the identifier of its file, because the file keeps the address of its person encrypted.
- A lock takes every number away. A number that came back after the next unlock would tell of approvals that ended meanwhile, and a device with one account shows none then.
- Cost: how many approvals wait at which account outlasts a lock by the moment that the script needs to take it away, as the one number did.

### A confirmation is one of the vault

- Decision: the options page asks for the passkey or the master password of the first file, also for the settings of a further account.
- Reason: the vault has one way to open, and a further file has none of its own.

### A further account hands no settings to the commands

- Decision: `asking-device-settings` is sent for the first account alone.
- Reason: the commands open the copy with the key of the first file. A copy that is sealed with another key would open to nothing, and they would then follow the starting settings in the place of those that the person chose.

## Risks

- The popup sends one message for each account every 5 seconds, and each of a further account starts the program of the vault twice. How long that takes was not measured.
- A device with a further account whose connection ended reads its file at each look and finds that it is not connected.

## Scenario review

9 requirements with 20 scenarios were searched, 25 clauses, 6 of them not shown, and 5 behaviors.

Ended: 2026-12-31T00:22:22Z

Cut:

- "The options page confirms the settings of each account" was split into "The options page names the owners of each account" and "A confirmation counts for one owner of one account": it stated the names and the confirmation.
- "The sentence in the popup" went to "The device asks for the approvals of each connected account" under the name "A looser setting of a further account in the popup": it shows no part of the options page.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Each connected account, with two further ones | none needed | "Two further accounts" |
| A first account that is not connected, while no page is open | none needed | "A first account that is not connected" |
| The company of both accounts, confirmed in one | none needed | "One company of both accounts" |
| Commands that are connected to the further account | none needed | "A looser setting of a further account" |
| Questions that are held only while the vault is open | none needed | "An unlock while the server is away" |
| Only how many wait is kept | "only how many wait at each account" | "What is kept of the approvals of two accounts" |
| The number from before a lock comes back while the server is away | "the number that it had since the last unlock" | "A server that is away since an unlock" |
| A press on a card waits for the server of the other account | "and take a press on them" | "One server without an answer" |
| A late card of another account stands above those that are shown | "A card that appears stands below the cards of every account" | "A first account whose server answers late" |
| The options page lists an account whose connection ended | "and none of an account whose connection ended" | "A further account that ended" |
| The address of the account stands in the storage beside the number | "without the address of the account" | "What is kept of the approvals of two accounts" |

The first, the third and the fourth of these behaviors follow what the main specs and the code do for a device with one account: an unlock starts without a number, a card keeps its place, and an account that ended has no settings to follow.

Asked:

- none

Dropped:

- none

Not searched: "A card that appears stands below the cards of every account", and each sentence and scenario of the table.
