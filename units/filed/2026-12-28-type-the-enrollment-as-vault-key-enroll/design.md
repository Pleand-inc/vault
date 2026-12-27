# Design

## Context

`vault key <act>` hands its words to `vault-key part <act>` and gives it its place, for eight acts. `vault-key` still takes one word that a person types: `enroll`, which reads the master password, or the recovery key of a vault without one, from the controlling terminal, and writes the presence file. Two messages of `vault-key`, the README and the help of `vault-key` send a person to `vault-key enroll`.

`vault otp enroll` is another enrollment: it gives this computer the secret of an authenticator app, as an administrator.

## Goals / Non-Goals

Goals:

- The enrollment is typed as `vault key enroll`, and the old word gives that command.
- What the enrollment does is unchanged.

Non-Goals:

- A change of `vault otp enroll`, or one word for the two enrollments.
- `asking-device` and `login ask` of `vault-key`, which `vault` starts for the extension.

## Answers to the questions of the design levels

### Architecture

- **What owns the words of the act?** `vault-key`, as for the eight other acts. `vault` reads the group and the act and replaces itself, so the terminal that `vault-key` opens is the controlling terminal of the process that the person started.
- **Which way do the programs depend?** `vault` starts `vault-key`, and never the other way.

### Content

- **One name for one thing.** The act keeps the word `enroll`, which the messages and the README use today and which `vault otp enroll` uses for its own enrollment. The group says which enrollment it is: of the keys, or of the codes.
- **A message that says what to type** gives the whole command, `vault key enroll`.

## Decisions

### `enroll` is the ninth act of `vault key`

The enrollment is what makes the keys open on this computer, and a person who looks for it looks among the commands of the keys. A group of its own, such as `vault device`, would hold this one command: the other words of `vault-key` that speak of a device are started by `vault` for the extension and are typed by nobody.

### The old word ends with 2, before it asks

`vault-key enroll` writes its one line and ends before it opens the terminal. A person who typed the old word is not asked for a master password by a command that then does nothing. This is what the eight other old words do.

### The help of `vault-key` has no form left

After this unit no word of `vault-key` is typed by a person. Its help says that the keys are typed as `vault key`, and lists nothing.

### A message that sends a person to the enrollment gives the path of `vault`

A run that finds no enrollment tells the person the path of the program to start, so that a program of the same name earlier on the `PATH` is not the one that gets the master password. That path was the file of `vault-key`. It is now the file `vault` in the folder of the file of `vault-key`: the old path with `enroll` would give the line of the old word.

## What is accepted

- A `vault` newer than the `vault-key` beside it gets the usage of that `vault-key` for `vault key enroll`, as for the other acts. The install brings both.
- A person can type `vault-key part enroll`.
- On Linux under WSL, `vault key enroll` asks for the master password and then ends with 1, because the helper there makes no key that asks for a presence. `vault-key enroll` did the same, and this unit changes nothing of what the enrollment does.
- Where no file `vault` is beside `vault-key`, the message still gives that path.
- One who puts a program named `vault` earlier on the `PATH` gets the master password or the recovery key that a person types at `vault key enroll`, as one named `vault-key` did for `vault-key enroll`. A program named `vault-key` there gets nothing: `vault` starts the file `vault-key` beside its own file alone. The README says so.

## Risks / Trade-offs

- A person who follows an older text that says `vault-key enroll` gets the line of the new command and types it.

## Migration Plan

The change is in one version of `vault` and `vault-key`. No file of a person changes, and an enrollment that was made stays.

## Scenario review

One run searched five requirements of `keys-for-commands` and their 30 scenarios: the enrollment, the handing on of the words, the acts behind `part`, the old words and the help of `vault-key`. It returned 38 clauses, 8 clauses not shown and 2 behaviors, and one remark outside the five requirements.

Ended: 2026-12-27T15:34:48Z

Cut:

- Nothing was split or taken out.
- Written: the scenario "The old word of the enrollment" under "An old word of `vault-key` ends with the command of `vault key`", because the old word of an act that reads a terminal is an alternative of its own: it ends before it asks.
- Reworded: "The help of `vault-key` names `vault key` for the eight acts" became "The help of `vault-key` names `vault key`", because the help holds no form after this unit; the lists and the counts of the acts in six requirements name nine acts; the scenario of `vault-key part` no longer names `vault-key part enroll` among the words that are no act.
- Eight requirements change only the name of the command (`vault key enroll`), and were not searched again.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The recovery key is read from the controlling terminal alone | | "No terminal" names the recovery key on the standard input too |
| `vault-key part` does the enrollment | | "The enrollment behind `part`" |
| The old word `enroll` reads no file of the vault | | "The old word of the enrollment without a vault" |
| The old word `enroll` starts no process, whatever words follow, writes its one line on the standard error and nothing on the standard output | | "The old word of the enrollment" names the two more forms, the words of the line, the two streams and the program that asks for a presence |
| The help of `vault-key` prints forms for `asking-device` and `login ask` | "The help of `vault-key` has no form of its own left" of the proposal; the requirement now says that the text holds no form of a command of `vault-key` | "The help" names the two words |
| A message that sends a person to the enrollment gives the path of the file of `vault-key`, where `enroll` now ends with the line of the old word | The requirement "The presence is asked by the program beside `vault-key`" now gives the path of `vault` | Its two scenarios that name the path |

Asked:

- none

Dropped:

- "its path is the path of the vault file with `.presence` after it": each scenario of the requirement speaks of the presence file, which that sentence defines as the file at that path.
- The old words read no file of the settings or of the added keys, and do not start the process that holds the keys: no scenario of the eight other old words shows these. Those scenarios are as the unit that ended the eight words left them, and this unit adds the word `enroll` alone.
- `vault key enroll` on Linux under WSL asks for the master password and then ends with 1: the proposal says that the unit changes nothing of what the enrollment asks or ends with. The design names it as accepted.

Not searched: the scenarios and the sentences that this review added.
