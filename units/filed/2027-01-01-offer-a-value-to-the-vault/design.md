# Design

## Context

Read in the code at `241fb2e`.

- One function decides whether an added key waits for the vault, and it leaves out a key with an end day and one of the scheme `variable`.
- The plaintext of an offer holds the scheme, the address or an empty text, and the identifier of the access key or null. An added value has neither an address nor such an identifier.
- A run with one variable sends the offers again and looks for its key among the added ones, and then among the allowed ones.

The unit touches the code and no level above it.

## Goals / Non-Goals

Goals:

- A value that a program adds reaches the vault without a person.

Non-Goals:

- Offering what was added before.

## Decisions

### A value is offered as each other key is

- Decision: the scheme is no reason any more to keep a key on the computer. `--only-here` and `--until` are.
- Reason: the extension had no place for a value, and has one now.
- Rejected: an option that sends a value. The program that adds it does not know which computers need it, as with each other key.
- Cost: a value that was meant for one computer and is added without `--only-here` gets into the vault of the person.

## Limits

- An extension that does not know a value leaves its offer on the server, where 16 offers of one computer can stand. The commands and the extension come in one installer, so that both are raised together on one computer, but another device of the person can be the one that takes no offer.
- A value with many control characters can grow beyond the size of an offer, because JSON writes each of them with six characters. The server refuses it, and the value goes on waiting and serving from the computer.

## Scenario review

3 requirements were searched for what the unit changes of them. The run returned 5 clauses, 0 clauses not shown and 2 behaviors.

Ended: 2027-01-01T07:03:24Z

Cut:

- "Keys that stay on the Mac" names `database` with `--only-here` in place of the scheme alone, because the scheme no longer keeps a key on the Mac.
- No requirement of its own says that a value is offered: the three requirements that the unit modifies treat each added key, and each got one scenario for a value.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A value that an earlier `vault` added is offered by a later command | "and one that an earlier `vault` added without an offer, SHALL never be offered by a later command" | A value that an earlier vault added |
| A value that the vault allowed before under another identifier stays an added key, because a missing address is not an empty one | "where one that is missing counts as an empty text" | A value that the vault had and allowed before |

Asked:

- none

Dropped:

- none

Not searched: the two sentences and the two scenarios that the table names.
