# Design

## Context

Read in the code at `8a6e8e0`. Nothing was run for it.

- `allowed_keys.rs` asks the server for the permissions of an account and for the copy of each one that the run names. A request without an answer and an answer of no use both give nothing, and the run goes on to ask a person.
- A connection stands in the folder of its account, with the settings of the owners beside it. Both are written under one lock, and both go when the connection is taken away.
- The key of the questions is sealed for the chip of the Mac. A run opens it for each look.

The unit touches the architecture, in what the Mac keeps, and the code. No screen changes. A run writes one new line.

## Goals / Non-Goals

Goals:

- A command that used an allowed key starts again without a person while the server is away.
- What the server says counts before what the Mac keeps.
- A permission that ended is used for less than a day after the server last confirmed it.

Non-Goals:

- To hold a program back that runs as the user of the Mac. It can open what a run opens.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The account owns the permission and the server keeps it. The kept copy is a cache of it, and goes with the connection.
- **Partial failure.** Where the list comes and the copy does not, the kept copy serves only in the version that the list names.
- **Two writers.** Two runs at one time write one file. Each reads it again under the lock of the connection before it writes. A permission that ended between their two lists can be kept again by the one that writes last. Its time is that of the earlier list, so the day is not made longer, and the next answered look takes it away.
- **Compatibility.** An earlier version of `vault` passes over the file. It leaves the file when it takes the connection away. A later version then finds it beside another connection, whose key does not open it.

### Code

- **Responsibilities.** A new file holds the form, the sealing and the time of the kept copies. `allowed_keys.rs` decides which one a run uses. `connection.rs` writes and takes away the file with the connection.

## Decisions

### A kept copy is used only when the server is away

- Decision: no answer, one that breaks off, 429, and 500 or above. Each other answer goes before the kept copy.
- Reason: these answers say nothing of the permission. A 404 or a list without the key says something.
- An answer that breaks off is known by its length, or by a TLS connection that ends without its closing message. One in chunks over an open connection is not, and no address of the server of the vault is one.
- Cost: a server that takes requests and answers none holds a run up for 10 seconds for each account, as before.

### The day counts from the last list that names the permission

- Decision: each look whose list holds the permission in the kept version moves the time of the kept copy on, also when the run named another key.
- Reason: the list is the word of the server that the permission stands, and that is what the day is about. So a copy of an earlier day serves when the list is answered and the request for the copy is not. A look without an answer leaves the time as it is.
- Rejected: to count from the fetching of the copy. A key that a command uses once a day would be without a copy at the next fault, although the server had just confirmed it.

### The time is that of the Mac

- Reason: without the server there is no other. A copy whose time lies ahead is not used, so that a clock that was set back does not make the day longer.
- Cost: whoever may set the clock of the Mac can hold it at the day of the copy. That takes the rights of an administrator.

### The Mac keeps only what a run took

- Rejected: to fetch every allowed copy at each look. Each would cost a request, and the Mac would hold keys that no command uses.
- Cost: an allowed key that was never used on this Mac needs the server at its first run.

### The file is sealed under the key of the questions

- Reason: the description in it names the key and its environment, and its time decides how long the copy serves. Sealed, a changed file counts as none, and the file of another Mac or another account does not open.
- A program that runs as the user can have the chip open the key of the questions. The sealing holds against a file that is copied away or changed, not against that program.

### A file that cannot be written ends the run

- Decision: a run whose kept copies cannot be written ends with the message of a fault of the connection.
- Reason: the file may hold a permission that the server just said is ended. The run tells that it stays, as a run does that cannot take its connection away.

## Risks / Trade-offs

- A Mac that is kept from the server uses an ended permission, and the earlier value of a changed key, for up to a day. → A key that has to stop at once is ended or changed at its service.

## Scenario review

8 requirements with 30 scenarios were searched. The run returned 36 clauses, 17 that no scenario shows or that are shown in part, and 6 behaviors.

Ended: 2027-01-01T02:26:09Z

Cut:

- "A kept copy serves for less than a day": split from "A run uses a kept copy while the server is away", because one says for which answers the kept copy serves and the other for how long.
- "The kept copies end with the connection": split from the requirement on the sealing of the file.
- "A connection that ends during a look": written before the search, with the sentence on a run that began before the connection ended.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The copy is kept for its account, with the time of its look | | Two accounts that keep their copies; A clock that was set back |
| Another `entry` in the list; another environment; a request for the copy while the server is away | | A list without the entry that was kept; A second permission of another environment; A copy that could not be fetched once |
| No value of a key outside the kept copies | | The files of the Mac after a run |
| A run whose kept copies cannot be written | The run ends with the message of that fault before its command is started | Kept copies that cannot be written |
| No answer and 429 for the request for a copy; another `id` or `entry`; another answer to that request | | A copy that cannot be fetched; A list that names another entry; A request for a copy that is answered otherwise |
| A kept key of an environment; a name that two accounts keep | | A kept key of an environment; A name that two accounts keep |
| An answer that breaks off counts as another answer | The server is away when its answer breaks off | An answer that breaks off |
| A use without the server makes the day longer | A look that the server did not answer leaves the time of each kept copy as it is | A copy that was used while the server was away |
| A copy of an earlier day is judged by its old time although the list confirms it | The run sets the time before it judges whether a kept copy serves | A copy of an earlier day that the server confirms |
| The line stands before the command, and names the keys in the order of the run | | One kept key of two; Two kept keys |
| The folder, the sealing and the person of the file | | A file in the folder of its connection; The file of another person |
| A replaced connection takes the file away | | A new connection |
| No copy in a process after the end of a run; one copy of two that gives nothing | | A run after another one; One copy of two that gives nothing |

Asked:

- none

Dropped:

- Two runs at one time of which the one with the earlier list writes last: the proposal allows it. The time of the copy is that of the earlier list, so it serves for less than a day after the server said that the permission stands.
- The end of the connection from another device while the Mac does not reach the server: the proposal allows the use for up to a day, as for every permission that ended.

Not searched: the scenarios and the sentences of the table above.
