# Design

## Context

Read in the code at `410fbbb`. Nothing was run for it.

- `adding.rs` seals the value to a key of the Mac, and writes it into `added-keys.json`. It knows no connection. `added_run.rs` takes an added key before an allowed one, so an added key hides the key of the vault that has its name.
- `allowed_keys.rs` reads the permissions of an account, opens the copies and keeps them for a day.
- The server answers a repeated offer with 200 while it stands and with 409 `another-state` after it ended. The extension writes the key into the vault, allows it under the identifier of the offer, and then ends the offer. It ends the offer without a permission when the key is one that is asked each time. It leaves the offer while another key has the name.

The unit touches the architecture, in where the one copy of a key is, and the code. No screen changes.

## Goals / Non-Goals

Goals:

- A key that a program got is in the vault without a person doing anything.
- A program never loses the key that it added: the computer has its own copy or a copy of the vault that it opened.

Non-Goals:

- To tell the person what was added. The record and the account page of the extension show it.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The computer owns an added key until the vault has it, and the account owns it from then on. The file of the added keys holds the identifier of the offer, so the same offer is repeated.
- **Partial failure.** A server that is away delays the offer and stops no command. A command that ends between two steps leaves a state from which a later one goes on: each request can be repeated.
- **Two commands at one time.** The time of the last offering is written under the lock of the file before the first request, so one of them offers. The result is written under the lock again, and only for a key that still has the offer.
- **Compatibility.** An earlier `vault` uses a waiting key as an added key. It passes over the new fields of a key and keeps them, and drops those of the file, which are the time of the last offering and the offers to take back.

### Code

- **Responsibilities.** `approvals.rs` sends the signed requests. The new module decides what is offered, taken back and taken away. `adding.rs` and `added_run.rs` start it and go on.

## Decisions

### Each key that is added on a connected computer is offered

- Decision: an add offers unless it says `--only-here`.
- Reason: the program that adds a key does not know which computers need it. A key that stays on one computer is what the vault is there to end.
- Cost: a key that is meant for one computer and added without the option gets into the vault of the person.

### The computer gives up its copy only for one that it opened

- Decision: the added key is taken away when the offer ended and the computer opened the copy of a permission that has the identifier of the offer, or that holds the same value under the same name.
- Reason: an offer also ends without a permission, and a permission can be one whose copy the computer cannot use. Taking the key away then would stop the program.
- Rejected: to keep both copies and prefer the one of the vault. The value would stay on the computer after the person ended the permission.

### A key whose offer ended without a permission stays an added key

- Decision: the computer keeps it, uses it as before, and does not offer it again.
- Reason: asking for the permissions in each run for a key that the vault declined would cost a request for good.
- Cost: a key that the person made important stays usable without an approval on the computer that added it, until someone removes it there.

### A command offers before it looks for its keys

- Decision: `vault key run` repeats the offers at its start, at the most once in five minutes for all keys together.
- Reason: no program of the vault stands on the computer all the time. Five minutes is the time between two matches of the extension.
- Cost: a run waits for these requests, for 20 seconds at the most when the server does not answer.
- Rejected: to offer after the command ended. A command that goes on for days would delay the offer, and its exit would wait.

### The key goes to the first account

- Decision: with several accounts, the offer goes to the one that a run asks first.
- Reason: a command cannot ask the program which account it means, and the first account has no name that an option could take.
- Cost: a key for a further account is added in the extension, or with `--only-here`.

### An offer is taken back through a list in the file

- Decision: a replaced or removed key leaves the identifier of its offer in the file until the server answered that it is taken back. The offer of the new value is sent after that.
- Reason: otherwise the vault takes the old value, and the new one waits for ever because its name is taken.

### An offer leaves the file with its connection

- Decision: when the connection of an offer is gone, the offer and the identifier to take back leave the file, and a removal then promises no later request.
- Reason: no later command can sign a request for a device that has no connection.

### A removal does not know whether the vault has the key

- Decision: the line of the removal of a waiting key says that a key that the vault took before stays there.
- Reason: the server answers a taking back with 204 whether the offer stood or a device had taken it.

### The list tells what the Mac knows

- Decision: `vault key list` sends no request, and a key waits in it until a command learned that its offer ended.
- Reason: the list answers without a network today, and a program reads it before it adds.

## Scenario review

12 requirements were searched, of which 2 only for what the change adds to them, with 45 scenarios. The run returned 53 clauses, of which 23 were not shown or shown in part, and 11 behaviors.

Ended: 2027-01-01T06:06:12Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A new UUID as the identifier; both are written with the key | | "A key for the vault" |
| No later add offers a key that stays on the Mac | | "Keys that stay on the Mac" |
| With two further accounts alone, either one or none gets the offer | "the account that a run asks first" | "Two accounts" |
| Nothing else in the plaintext; the signature | | "What the devices open", "What the server gets" |
| The address, the scheme or the environment beside the sealed key | "The body of the request SHALL hold `sealedKey` alone" | "What the server gets" |
| An answer of 200 | | "An offer that arrived" |
| The line of a key that stays on the Mac says that it was not sent yet | "After a waiting key was written" | "Keys that stay on the Mac" |
| An add that waits for minutes | "An offer SHALL count as one without an answer after the time" | "A server that takes the offer and gives no answer" |
| Each waiting key; the status of the command | | "Several waiting keys" |
| The offers go before the run looks for its keys | | "A key that the vault took" |
| An add sends the other offers; it sends them more than once in five minutes | "Each of the two SHALL do it only when five minutes or more passed" | "An add with an older waiting key" |
| No further request after one without an answer | | "A server that is away with two waiting keys" |
| An add takes a key away | | "An add that meets it" |
| The form of the line in the record | | "A key that the vault took" |
| A second value that is added meanwhile is taken out | "It SHALL take out only a key that still has the offer that it sent" | "A value that is added between the request and the write" |
| A copy of another name, scheme, address or identifier of the access key | | "Copies of no use" |
| A permission that comes after the offer ended without one | "also when the vault allows a key of its name to the Mac later" | "A permission that comes later" |
| The identifier is written before the request | "in the write that replaces or removes the key" | "A command that ends before its request" |
| A later add takes an offer back | | "An add that takes an offer back" |
| No offer of the second value before the first is taken back | | "An offer that the server does not take back" |
| A removal says nothing of a key that the vault took | "its line SHALL say that a key that the vault took before stays in the vault" | "A removal" |
| An identifier to take back leaves the file with its connection | | "An offer to take back of an ended connection" |
| An add and a removal meet an ended connection; the add says nothing of it | "the command, be it a run, an add or a removal" | "An add and a removal after the person ended the connection" |
| The day of the add; the fields of this spec beside the others | | "The fields of a waiting key" |
| `--only-here` at another place than after the name | | "The word that keeps a key on the Mac" |
| The list of a key whose offer a device took | "It SHALL send no request" | "A key that waits for the vault" |

Asked:

- none

Dropped:

- The offer of a key that an earlier `vault` replaces or removes stands. The proposal names it among what the unit does not build.
- A copy "that the server gave then", such as an older kept one. The sentence now names a kept copy, and "A server that goes away between the requests" shows it: the kept copy of another run does not take the key away.

Not searched: the sentences and the scenarios of the table.

A second run searched, for `--only-here` alone, the three modified requirements of `keys-for-commands` and `commands-of-the-vault`. It returned 13 clauses, of which 10 were shown in part, and 1 behavior.

Ended: 2027-01-01T06:27:52Z

Added after it:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| `--only-here` twice before `key` | | "The word that keeps an added key on the Mac twice before the group" |
| `--only-here` before an add without a name | | "No name after the act" |
| `--only-here` before each act, word of the help and other command that does not take it, beside a second refused option, without the helper, and what stays as it was | | "The word of an add before what does not take it" |
| The option in each way to the help, and at no other command | "It SHALL name `--only-here` at no other command" | "Where an added key goes" |
| A help that does not say where an added key goes | "it SHALL say that the command also sends the key to the vault" | "Where an added key goes" |

Not searched: the sentences and the scenarios of this table.

