# Design

## Context

Read in the code at `0593133`. Nothing was run for it.

- `acts.rs` `print_the_added_keys` reads the file of the added keys and prints `lines_of_the_added_keys`. It looks for no program and knows no connection.
- `allowed_keys.rs` reads the permissions of one account, opens their descriptions, and then fetches and opens the copy of each key that a run asks for. A description holds the name and the environment alone.
- A run takes an added key before an allowed one of the same name, and takes no key when two permissions of one account are of its name.

The unit touches the code, and what the commands print. No screen changes, and no data is stored.

## Goals / Non-Goals

Goals:

- What `vault key list` names is what `vault key run` takes without a person: an added key, and an allowed one that no added key stands before.

Non-Goals:

- To say that a run of a named key will succeed. The copy of a key is not fetched, and a copy can turn out to be of no use.

## Answers to the questions of the design levels

### Code

- **Responsibilities.** `allowed_keys.rs` says which names an account allows. The new `listing.rs` goes through the accounts, joins the names with the added keys and gives lines and news. `acts.rs` prints them.
- **Partial failure.** An account that is away, that ended the connection or that answers something else takes nothing from the lines of the others. The added keys are read from the file and are named in each case.

## Decisions

### The allowed keys stand in the same list

- Decision: `vault key list` names them, without a further option.
- Reason: a program asks the list whether a run has a key. After an added key went over to the vault, the same question has to get the same answer.
- Cost: the list sends one request for each connected account, and a second one when the clock of the computer is far from that of the server. It waits up to 10 seconds for a server that does not answer.
- Rejected: an option or a command of its own. A program would have to ask twice, and would have to know where the key stands.

### The names alone are read

- Decision: no copy is fetched or opened for the list, so a line holds neither the scheme nor the host.
- Reason: a copy holds the value, and a list has no need of it.

### A key that an added key stands before is not named twice

- Reason: a run takes the added key, and a second line would tell of a key that no run takes.
- Cost: a person who allowed a key and still has an added one of that name sees only the added one.

### What keeps the allowed keys from the list is said on the standard error

- Decision: the command ends with 0, and its standard output holds lines of keys alone.
- Reason: the added keys are named in each case, and a program reads the standard output line by line.

## Risks / Trade-offs

- A program that compares the first field of each line gets the allowed keys with no change: each line begins with the name, and with the environment in brackets where there is one, as the line of an added key does.
- A key of a further account that is allowed under the name of a key of the first account is named once. The run takes that of the first account.
- A server that does not know the request, such as one of an earlier version, leaves the list without allowed keys and without a word on it. A program cannot tell that list from one of a computer to which nothing is allowed. No key can be allowed on such a server.

## Scenario review

5 requirements with 14 scenarios were searched. The run returned 31 clauses, of which 5 were not shown or shown in part, and 5 behaviors.

Ended: 2027-01-01T06:45:44Z

Cut:

- The names of the allowed keys, the requests of a list, a server that is away and what is said when the keys are not known were written as four requirements from the start, so none was split.
- `vault key list` names the added keys: kept whole from the main spec with its three scenarios under their names. Its sentences on the requests and on a Mac without a key were reworded.
- The scenario of the run that asks for a key of a list was not written: the specs of a run show what a run takes.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A name that the first account gives twice and a further account once is not named, though a run takes it | "the permissions of one account that are of the same name and environment" | "A name that one account alone gives" |
| Each of two accounts gets the request for its permissions alone | | "The requests of a list" |
| No value is printed | | "The requests of a list" |
| No offer of a waiting key is sent | "none for an offer" | "The requests of a list" |
| A Mac whose clock is ahead sends its request once and names nothing | "as a run does" | "A clock that is ahead" |
| The whole line of an ended connection | | "A connection that the person ended" |
| The line of a further account that the person ended does not name the account | "which for a further account begins as the spec `runs-that-ask-another-device` says" | "A further account that the person ended" |
| An answer that is neither permissions nor that of a server that is away | "SHALL add nothing to the list and to the standard error" | "A server that does not know the request" |

Asked:

- none

Dropped:

- A key that waits for the vault while its permission stands is named as an added one: "SHALL not name one whose name and environment an added key has" allows it, and the next run takes the added key out.
- The Mac has no added key and names an allowed one: "Allowed keys alone" shows it.

Not searched: what this review added.
