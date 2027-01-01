# Design

## Context

Read in the code at `9d08a2f`. Nothing was run for it.

- A run looks for its added keys first (`added_run.rs`), then asks the process that holds the keys whether it needs a person (`asking.rs` `found`), and then asks a device or the Mac.
- A run whose keys are all added keys is served in its own process. Another run hands its added keys over to the process that holds the keys (`Ask::WithAddedKeys`).
- `approvals.rs` signs a request with the key of the asking device, moves the clock once and waits 10 seconds.
- The answer to an approval is sealed to the encryption key of the asking device, with the key of the questions as the salt. The server holds neither.
- The server answers the asking device alone at the two addresses of its permissions. It checks the length of the two sealed texts and nothing else of them.

The unit touches the architecture, in what the Mac reads from the server, and the code. No screen changes, and a run writes no new line.

## Goals / Non-Goals

Goals:

- A command starts without a person when the person allowed its key to this Mac.
- The server can withhold a key and can give no other than the one that the person allowed.
- A run without a permission does what it did.

Non-Goals:

- A kept copy for the time in which the server is away.
- Sealing a copy. The extension does it, and the tests do it here.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The account owns the permission, and the server keeps it. The Mac keeps nothing of it.
- **Partial failure.** Each answer that is of no use leads to the question for a person. A run that nobody can answer ends as it did.
- **Compatibility.** A server that does not know the request answers 404. An earlier process that holds the keys passes over the new field of a key and records it as `added`.
- **Cost.** A run that would ask a person sends one more request for each account, and one for the copy. Where a server takes requests and answers none, the run asks at the Mac up to 10 seconds later for each account.

### Code

- **Responsibilities.** `allowed_keys.rs` opens descriptions and copies and judges them. `approvals.rs` sends a signed `GET`. `asking.rs` decides when a run looks and what an ended connection or a locked screen means.
- **External values.** An `id` goes into an address, so it is taken only in the form that the identifier of an approval has.

## Decisions

### An allowed key goes after the added and the open ones

- Decision: a run looks only where it would ask a person.
- Reason: a run that needs nobody sends no request today, and keeps starting without a network.
- Rejected: to look first. Each run would wait for the server, also those of the minutes that a person already gave.
- Cost: an open key keeps the value that it was opened with for its minutes, also when the permission has a newer one.

### An allowed key travels as an added key does

- Decision: an opened copy becomes an `OpenedAddedKey` that says that it was allowed, and by which account.
- Reason: both are keys that a run brings along. Serving them in the process of the run, handing them over beside another key and refusing two that differ are built and tested for the added ones.
- Rejected: to hand it over as a key for each use of a device (`KeyForTheRun`). `vault key lock` and an update would end a run that no person is there to start again.

### A copy is bound to its permission, its entry and its version

- Decision: the name of the sealing holds the three, as the one of an answer holds the question.
- Reason: the server could otherwise give the copy of one permission, or one that was replaced, for another, and a command would send a value to the address of another key.
- The version is that of the answer with the copy, so that a copy that was replaced between the two requests is taken.
- What stays: a server that gives the permission, the description and the copy of an earlier version together is not found out. It can only give back what was allowed to this Mac.

### Two permissions of one name give none

- Reason: the run cannot know which one the person means. A device that is asked names the two keys, and the person can rename one.

### An asked key is never taken from a copy

- Reason: the spec of the commands promises that an asked key opens by a person. The extension is to allow none, and the run does not rely on that.

### The name and the environment come before the copies

- Decision: the description opens with the key of the questions alone, which the Mac opens once.
- Reason: each opening with the encryption key starts the helper of `vault`. A Mac with many permissions then starts it once for the key that is run.

### The look learns first that the connection ended

- Decision: 401 at the look takes the connection away, as at the first question.
- Reason: the run would get the same answer a moment later.
- The clock that a look learned is not handed on to the question: the question learns it again with one more request, and only on a Mac whose clock is off.

### A run that will be refused does not look, and one whose question is too long does

- Decision: the settings, a name that is given twice, the open keys and the record file are judged before the look. The length of a question is judged after it, without the keys that were found.
- Reason: a run that ends whatever the server says has nothing to ask it. A run of many allowed keys asks nobody, so that no question of it can be too long.

### The look is made once

- Decision: a run that waits for its approval or for another run does not look again when a permission comes meanwhile.
- Reason: the person who allows the key at a device sees the approval there and can answer it. The next run finds the permission.

### A signal during the look ends the program at once

- Decision: a run hears its signals from its first question on, as before. A signal during the look ends the program by that signal.
- Reason: no approval stands that the run would have to withdraw, and the command was not started.
- This was read in the code. No run showed it.

### What the specs say of the requests of a run speaks of approvals

- Decision: one requirement of `runs-that-ask-another-device` says that its sentences on requests that are not sent leave the look out.
- Reason: many of its requirements promise that a run sends no request or that an account gets none. Each of them keeps an approval from being added, and the look adds none.
- Rejected: to reword each of them. The same words would stand in each.

### Keys of different addresses beside one that needs a person

- An allowed key whose address is another than that of a key that a person has to give ends the run after the person answered, as an added key does today. The run learns the address of the other key from the answer.

## Risks / Trade-offs

- An agent that runs on the Mac can use an allowed key as often as it likes, as it can an added one. → The person chooses each key and each computer, and the record names each run.
- A run that goes on keeps its key after the permission ended. → A key that has to stop at once is changed at its service.

## Scenario review

15 requirements were searched with their scenarios, whose count was not kept. The run returned 64 clauses, 22 of them not shown or shown in part, and 6 behaviors.

Ended: 2027-01-01T00:35:10Z


Cut:

- "A run that would be refused does not look" was written as a requirement of its own, apart from "A run uses an allowed key without a person": it states when a run does not look.
- "The copy and the description are sealed for the asking device" was written apart from "A run takes a copy only when it is the key that it names": one gives the bytes, the other what a run does with them.
- A scenario of a locked screen was not written: "A run on a Mac whose screen is locked asks no device" of `runs-that-ask-another-device` covers the first use of a key of the connection, whatever the request.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids or allows the behavior | What shows or rejects it now |
| --- | --- | --- |
| No presence where the Mac itself would be asked first | | "A run that would ask at the Mac first" |
| The faults of the settings, of the open keys and of the record file | | "A fault of a run of an allowed key" |
| The copies of the names alone that are still missing, and the order of two further accounts | | "A key that the further account alone allows", "Two further accounts" |
| The version of the answer with the copy | | "A copy that was replaced between the two requests" |
| `opensFor` in a copy is passed over | | "A copy with a time" |
| The files of the Mac hold nothing of an allowed key | "A run SHALL write no copy, no description and no value of an allowed key to a file" | "The files of the Mac" |
| The end of the process that holds the keys, beside an added key | | "A lock" |
| Answers without a use at the request for a copy | | "Answers of no use" |
| The asking of a login does not look | | "A login" |
| An asking device that ends between the look and the question | | "An asking device that ended after the look began" |
| The time of the server at the look | | "An allowed key on a Mac whose clock is off" |
| More allowed keys than one question holds end the run | "The length of a question SHALL be judged without the allowed keys" | "More allowed keys than one question holds" |
| A lock lets a run go on that also names a key of the vault | "A run that also names a key of the vault SHALL end as the spec `keys-for-commands` says of that key" | "A run that also names a key of the vault" |
| A run that waits looks again | "A run SHALL look once, at its start" | "A permission that comes while a run waits" |
| The copy of an earlier version that comes with that version counts | "The copy of an earlier version that the server sends with that version SHALL count as the key" | The sentence allows it |

Asked:

- none

Dropped:

- "One of two keys is allowed" shows the question without the allowed key for the modified requirement on the keys of a question.
- Keys of different addresses, one of them allowed: the spec `keys-for-commands` refuses them, and the decision above says when.
- The randomness of the IV and of the key of one use belongs to the side that seals. A run cannot see it.

Not searched: what the table above added, and the requirement "The look for allowed keys is no asking", which was written when the earlier tests of the runs were read against the look.
