# Design

## Context

Read in the code at `ee48397`. Nothing was run for it.

- `crates/vault-key/src/places.rs` names one file for the connection, one for the key pairs that wait and one for the copy of the settings. `connection.rs` takes the three from there, and nothing else names them.
- `asking.rs` looks at the keys that are open, asks the devices of the one connection for the others, and looks again until each is open. The loop asks more than once already, when a key ended meanwhile.
- A device answers a question as a whole: with every key of it, or with those that it cannot give and the reason of each. It sends that answer after the person pressed `이유 보내기`.
- The connection holds the server, the person as an identifier, the asking device and the key of the questions. It holds no address of the person.
- The first line of a run says for each key by which way it was opened. The file has the mode 0600 and holds the names of the keys in clear.
- The page of a further account gets commands that no host reaches (`FurtherAccount.commands` of `extension/account/account-of-the-page.ts`), which hides the button and the marks of its Mac.
- `settingsForTheMac` hands over a copy only when the connection of the commands is that of the account whose file it is given.

The unit touches the architecture, in what the extension and the host exchange and in what the Mac keeps, the code and the words of a run. No screen gets a new part: the page of a further account shows the parts that the page of the first one has.

## Goals / Non-Goals

Goals:

- A command gets a key of any account of the Mac from a device of that account.
- A Mac with one account sends, keeps and says what it did.
- A key that was used once is asked for with one press from then on.

Non-Goals:

- Opening the further files at the Mac, by a presence or by a code.
- Naming the account on the command line.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The account owns its connection, its waiting key pairs and its copy of the settings. The Mac owns the turn to ask, the record and the open keys.
- **Which side wins when two places differ.** The connection says which accounts can be asked. The record only orders them, so a record that is old, cut or gone costs a press and changes no result.
- **Compatibility.** The files of the first account keep their names and their form, so an earlier `vault` goes on with the first account. A process of an earlier version that still holds the keys takes a key with the new field and does not write the account into the record, and it drops a held login of a further account. Both cost one more press.
- **Partial failure.** An account whose server is not reached sends the run to the Mac, as today. A connection that ended is taken away alone.

### Code

- **Responsibilities.** `places.rs` gives the three files of one account as one value. `connection.rs` works on that value and does not know which account it is. One new module holds the order of the accounts and is given the connections, the last givers and the answers so far, and reads no file. `asking.rs` and `asking_for_a_login.rs` take the next account from it.
- **External values.** `furtherVault` is read as an identifier before it names a folder. `account` goes to a terminal, so that a control character in it is refused where it comes in.
- **The combined path.** One scenario goes through two servers, two devices and one command ("Keys of both accounts in one run").

### Content

- The address stands at the start of the line, before the sentence that a run with one account writes, so that the sentence stays the same.
- `계정` follows the address, as in `연결하지 않은 계정`.

## What the programs exchange

| Between | Message | Change |
| --- | --- | --- |
| extension → host | `asking-device-status`, `-keys`, `-connect`, `-settings`, `-forget` | each gets `furtherVault`, the identifier of the further file; missing or null is the first account |
| extension → host | `asking-device-connect` | gets `account`, the address of the person, for a further account |
| host → `vault part asking-device` | the same acts | `status` and `keys` read the standard input too, where `furtherVault` stands |
| run → process that holds the keys | a key that a device gave | gets `account`, left out for the first account |
| process → record file | the first line of a run, the line of a login | gets `account`, left out for the first account |

## Decisions

### A further connection stands in a folder named by its file

- Decision: `vault-key-accounts/<identifier in hexadecimal>/` in the folder of the settings file holds the three files of a further account, under the names of the first account.
- Reason: the identifier of the further file is what the extension and the host call the account by already. The person and the server can change behind one file, and the connection is then replaced in its place.
- Rejected: one file with a list of connections. An earlier `vault` reads the one connection of that file, and a write for one account would touch the others.
- Rejected: the folder beside the further file. It can stand in a folder that another program copies elsewhere, such as one that syncs, and a connection is of one Mac.
- The host looks at no further file for these messages. A page of a further account has its file before it has a connection to offer the commands to.

### The messages keep their names and get a field

- Decision: `furtherVault` on the messages that are there.
- Reason: the page of a further account opens only at a host that knows `further-list`, and each release that knows it knows this field. An earlier host is asked for the first account alone.
- Rejected: messages of their own, as the further files have. There an earlier host would have answered with the first file.
- The part of `vault` that the host starts checks the identifier and ends with 2, and the host turns that into `bad-request`. One place then decides what names a folder.
- `status` and `keys` of that part read the standard input too, and an empty one is the first account. A host of an earlier version that still runs beside a replaced file starts the new part with an empty input.

### A run asks one account after another

- Decision: the first account, then the further ones, and the next one only after `no-key`.
- Reason: a device answers for a key that its vault does not hold already, so no new request and no new answer is needed, and the person sees a card of an account only when that account may hold the key.
- Rejected: asking every account at once. Each run would bring a card on the devices of an account that has nothing to do with it, and the devices of a company would be asked for the names of personal keys each time.
- Rejected: the names of the keys of each account handed to the commands. They would stand on the Mac in clear, also those that no command ever used.
- Cost: the first use of a key of a further account takes two presses, and three when a run names a key of each account.

### What an account did not have is asked for next

- Decision: after `no-key` the next question goes to the account that is due for that key, before the keys that the first account has.
- Reason: a run that cannot get all its keys starts nothing. Asked in this order it ends before a person approved keys that open and are not used.
- Rejected: the first key of the run first. A mistyped name in second place would cost an approval of the first account and end the run after it.
- A key that was given before the run ended stays open for its minutes. The person approved it for that time, and the next run asks for one key less.

### A server that is not reached ends the asking

- Decision: the run asks at the Mac for every key that needs a person, and no other account.
- Reason: that the first account does not have a key is known only from its answer. A further account asked in its place would show a card for a name that may be of the first one.
- A run of a key that the further account gave before starts there and does not meet the server of the first.

### An ended connection sends the run to the accounts that are left

- Decision: the run goes on as on a Mac that never had that connection, and its line then says only that the connection ended.
- Reason: the line of today ends with "opens the key with the authentication of this Mac", which is not what follows when another account is asked.
- Rejected: asking at the Mac as today. The Mac opens the first file alone, so that a key of a further account would end the run although a device can give it.

### The record says which account gave a key the last time

- Decision: the newest line of a run with the key and its environment orders the accounts.
- Reason: the record holds the names of the keys and how each was opened already. A second file with the same names would be one more thing to keep in step and to take away.
- A line of a refused run and one of an added key say nothing of an account and are passed over. A key that was opened at the Mac came from the first file.
- Cost: up to 10,000 lines are read before a question. A run that needs no person reads none.

### A key of the first account is asked for at the Mac when that account is not connected

- Decision: the further accounts are asked first and the Mac last, unless the record says that the first account gave the key.
- Reason: a presence at the Mac needs a person in front of it and ends the asking. A device can answer from elsewhere, and its `no-key` lets the run go on.
- Rejected: asking at the Mac first. A presence for a key of a further account would open nothing, and the run would end without having asked for it.
- A key can leave the first file for a further account after the record was written. The presence then does not find it, and the run asks the further accounts for it, once.
- A run hears its signals once. A presence that may be followed by a further account goes on hearing them, and the run then ends with 1 as a withdrawn one. During the last presence a signal ends the program at once, as before this unit.

### One turn for all accounts

- Decision: the lock with which the runs of a Mac take turns stays one.
- Reason: the person sees one card of a Mac at a time, and a run can go from one account to the next. An asking of a login keeps its turn for both questions, because the person waits for it in front of the page.

### A login follows the same order

- Decision: the account of the last login of that origin, then the first, then the further ones.
- Reason: a page has as little to say about the account as the name of a key has.
- When no account has the login and the first one is not connected, the popup opens to unlock: the locked vault of the Mac may have it, and no device was asked for that one.

### The settings go to the connection of their account

- Decision: the extension hands over the copy of each account, sealed with the key of its own file. The copy of a further account is kept, and nothing opens it yet.
- Reason: a key that a device gives follows the settings of its account by the answer of that device. The copy is for the keys that the Mac opens by itself, which the first file alone has until the Mac opens the further ones.
- This takes back the decision that a further account hands nothing over. That one stood because the only place of a copy was that of the first account.

## Risks

- A person who answers `이유 보내기` for a mistyped name does so once for each account.
- While the server of the first account is away, a key of the further account that no run used before is not reached: the run asks at the Mac and ends with a key that is not there.
- Two further accounts with one address at two servers have the same lines, and the record does not tell them apart.
- The status of the commands is asked for each further account when a page with a form is open, the vault is locked and the first account has no connection. Each asks starts the program of the vault twice. How long that takes was not measured.

## Scenario review

19 requirements were searched, 63 clauses, 16 of them not shown or shown in part, and 12 behaviors.

Ended: 2026-12-31T04:46:33Z

Cut:

- "A run asks one account of the Mac after another" was split: which key is asked for next, the look before each question, a key that was given before the run ended, and a server that is not reached are requirements of their own.
- "An asking goes from one account of the Mac to the next" was split: the account that gave a login the last time, and the turn, are requirements of their own.
- "Keys of both accounts in one run" got another order of the presses, with the rule on what is asked for next.
- "An end on the page of the further account" became "Each end of the further connection", which names the end elsewhere too.
- "Each line" of the lines of a run became "Each line that goes on" and "Each line of an end".

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Null in the messages, and the copy of the first account after a connection of the further one | none needed | "Two connections", "The settings of the first account beside a further one" |
| The copies after a new connection and after a forget of the first account | none needed | "The first account is connected again", "The end of one connection" |
| An `account` that is no text | none needed | "What is no address" |
| The end that the page sends by itself, the end elsewhere, and the address that it sends | none needed | "An asking device whose answer was lost", "Each end of the further connection", "A press on the page of the further account" |
| Another reading that changed what the device follows | none needed | "A setting that changed on the server of a further account" |
| The server of each account | none needed | "A key of the further account", "A login of the further account" |
| A key that opened, and an account that was taken away, while the run waits | none needed | "A key that opened meanwhile", "A further account that was taken away meanwhile" |
| `presence`, `window` and `code`, and the line of a standing address | none needed | "Each way in which the first account gave a key", "Newer lines that say nothing of an account" |
| The first connection ends and the further one stays | none needed | "The end of each connection" |
| The lines of the first account on its server and on its end | none needed | "The first account beside a further one" |
| A held login, and two further accounts at an asking of a login | none needed | "A login that was held", "Two further accounts" |
| The host refuses an identifier without a file | "whether or not a file with that identifier is there" | "A further file that is not there" |
| A key that was given is closed when the run ends | "each given key SHALL stay open for its minutes" | "A refusal after a key was given" |
| The run asks the further account when the server of the first is not reached | "add no approval of another account" | "The server of the first account is away" |
| Two further accounts with one address | "of two with that address the one with the lower identifier" | "Two further accounts with one address" |
| A key that left the first file ends the run at the Mac | "the run SHALL ask the further accounts for it after the presence" | "A key that went to the further account" |
| An ended connection sends the run to the Mac although another account is left | "go on as on a Mac that does not hold it" | "The first of two connections ended", "The further one of two connections ended" |
| The line of an end does not say which account it is about | the list of the lines | "Each line of an end" |
| The turn is kept for the whole run | "A run SHALL take it anew for each question" | none: the test of the turn of a run that is there shows it for one account |
| No popup when the further account alone has no login | "or with `device-cannot-give` while the commands are not connected to the first account" | "A further account alone that has no login" |
| A presence is never asked after an approval, which the main spec says and this unit breaks | "The run SHALL ask for a presence for a key of an approval after all only when" | "Each end of an approval of a further account alone", "A key of the first account" |
| A run gets an approval of the first account and then fails for a name that no account has | "to the account that is due for the first key of the run that an account answered with `no-key`" | "A name that neither account has", "Keys of both accounts in one run" |

Asked:

- none

Dropped:

- An earlier `vault` that passes over `furtherVault`: no release holds the further files without the field, as the proposal says.

Not searched: each sentence and scenario of the table.
