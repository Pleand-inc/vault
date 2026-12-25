# Design

## Context

Read on 2026-12-25, with `develop` at 276af12.

- `vault-key-presence make-asking-keys` makes the two keys of an asking device in the Secure Enclave, with the accessibility `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and the flag `privateKeyUsage` alone (`vault-key-presence/main.swift`). Its acts `sign` and `open` use them, and end with the status 1 when the Secure Enclave does not use the key, and with 4 when a ciphertext does not open.
- `vault-key run` on a connected Mac has the helper open the key of the questions and sign each request (`vault-key/src/asking.rs`, `approvals.rs`). When the key of the questions does not open, or a request is not signed, the run goes on as if the server had not answered: it writes the line of an unreachable server and asks at the Mac.
- The unit `connect-the-commands-of-a-mac` chose that accessibility from what Apple states of it, and left the try with a locked screen open. Its design says that the requirement on the locked screen goes back to its proposal when the try fails.

The unit touches the words in the terminal. The questions of that level are answered under "The questions of the design levels".

## What the try showed

Tried on 2026-12-25 on a Mac with Apple silicon (Apple M4, macOS 27.2.1, the screen set to lock at once), in a process of the session of the person, with keys of a program of the try and not those of this repository. `IOConsoleLocked` was true before and after each run.

- A signing key and a key for the key agreement, each made hours before with `AfterFirstUnlockThisDeviceOnly` and with `WhenUnlockedThisDeviceOnly`: each use was refused with `errSecInteractionNotAllowed` (-25308).
- The making of a new key was refused with the same code, with CryptoKit and with `SecKeyCreateRandomKey`, for `AfterFirstUnlockThisDeviceOnly`, `AfterFirstUnlock` and `WhenUnlockedThisDeviceOnly`.
- A software key was made, written to a file, read back and used in the same minutes.
- With the screen not locked, the same keys of the Secure Enclave were made and used.

Not tried: a Mac with the T2 chip with a locked screen, a process outside the session of the person, a key that is kept as an item of the keychain, a Mac with FileVault on, another version of macOS, and a Mac that was started again and whose person logged out.

## Goals / Non-Goals

Goals:

- The specs say when the keys of an asking device are used, as the try showed it.
- A run on a Mac whose screen is locked says that, and ends at once.

Non-Goals:

- A Mac that asks while its screen is locked.
- A check of the lock by another way than the refusal of the Secure Enclave.

## Decisions

### A Mac asks its devices while its screen is not locked

A run on a connected Mac asks a device only while the Secure Enclave uses the keys of the connection, which is while the screen is not locked.

- Reason: a key that is used while the screen is locked has to live outside the Secure Enclave. A program with the rights of the user that reads it there takes it to another computer, asks in the name of the Mac from there, and opens what a person approves. The keys of the Secure Enclave leave the Mac in no way.
- Rejected: software keys in the connection file. A copy of the file is the Mac, until a person ends the connection.
- Rejected: software keys that are kept sealed for a key of the Secure Enclave, opened while the screen is not locked and held in the memory of a process. A program that reads that memory has the keys, and the Mac would use them in a state in which it refuses its own.
- What a person does: who wants an agent to get approvals while they are away leaves the screen of the Mac unlocked.

### `vault-key-presence` ends `sign` and `open` with the status 5 when the Secure Enclave refuses with `errSecInteractionNotAllowed`

(chosen here) The helper tells that refusal apart from its other failures, with the status 5 and a message that names the locked screen.

- Reason: the run has to say another thing for it than for a key that is not of this Mac or for a server that does not answer.
- Rejected: reading the lock of the screen from the session of the window server. A session over SSH has none, and the refusal of the Secure Enclave is what stops the run.
- The code has that meaning for a key of the Secure Enclave in what was tried. Another cause of it was not met; the line of the run would then name a lock that is not there.
- The status 5 follows the code and not a reading of the state of the Mac, so one sentence holds for each state that brings the refusal about. A Mac whose person logged out was not tried: if its Secure Enclave refuses with this code, a run over SSH there gets the line of the locked screen, and with another code the line of an unreachable server, as before.
- Each other failure keeps its status: 1 for a key that is not of this Mac, 4 for a ciphertext that does not open.

### A run that meets the status 5 ends with 1, and asks neither a device nor at the Mac

(chosen here) Before its first request, and at each later use of a key of the connection.

- Reason: the prompt of Touch ID cannot be answered at a locked screen, and the key that asks for a presence is made with `WhenUnlockedThisDeviceOnly`. An agent that gets the line at once can tell the person; a run that waits for the 10 minutes tells them late.
- Rejected: waiting for the screen to be unlocked. The run cannot know that a person comes.
- A run that waited when the screen locked cannot sign the `DELETE` of its approval. The approval waits until its end, as the spec says of an approval that no run knows of, and the next run of the Mac withdraws it. An approval that a person gives in that time opens nothing.
- The run leaves the connection of the commands as it is: the lock ends with the next unlock, and the Mac asks again then.
- A run that took its answer before the lock has its keys. The `DELETE` that it cannot sign is one more removal without an answer, which changes nothing of what a run does, and its command is started.
- A run that uses no key of the connection after the lock, because its server does not answer, asks at the Mac as the spec says of a server that cannot be reached. How a prompt at a locked Mac ends was not tried.
- A run whose keys are open uses no key of the connection, and goes on as before.

### The line of such a run in the record file has the word `screen-locked`

(chosen here) A word of its own, and not `device-not-asked`, because the cause and what a person does about it differ.

## What is accepted

- A person who leaves the screen unlocked for an agent leaves the Mac open to whoever sits down at it.
- An approval that a person gave after the screen locked is lost: the run ended, and nobody reads the answer. The server gives it to nobody after its 10 minutes.

## The questions of the design levels

- Words: the line starts with `키를 열지 못했습니다.` as each ending of a run does, says what the Mac cannot do and why, and ends with what the person does. It names the screen and its lock as macOS names them in Korean, `화면 잠금`.

## Risks / Trade-offs

- [A cause of `errSecInteractionNotAllowed` that is no lock] → The line names a lock that is not there, and the run gives no other cause: a run that asks a device passes no message of the helper on. The cause is read by starting the helper by hand.
- [A Mac with the T2 chip behaves otherwise] → Not tried with a locked screen. If its Secure Enclave uses the keys then, a run there asks while the screen is locked, and no sentence of this unit forbids it.

## Scenario review

One run searched the 4 requirements and 12 scenarios of the two delta specs. It returned 18 clauses, 2 of them shown in part, and 7 behaviors.

Ended: 2026-12-25T08:49:35Z

Cut:

- `runs-that-ask-another-device`: the behavior of a run on a Mac whose screen is locked was written as two requirements, "A run on a Mac whose screen is locked asks no device" and "A run ends when the screen is locked while it waits", because the first use of a key of the connection and a later one are two behaviors, each with a scenario of its own.
- Nothing else was split, taken out or reworded.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The message goes to the standard error: no scenario named it | — | "A locked screen" of `connection-of-the-commands` names the standard error and the empty standard output |
| `vault-key-presence` ends with 5 for another failure | "It SHALL end with 5 for that refusal … and for no other failure" (added) | "A failure that is no refusal of a locked Mac" |
| A run that ends for the lock at its start takes the connection away | "leave the connection of the commands as it is" (added to both requirements of the run) | "A run after the unlock", and "A lock while the run waits" |
| A run that opened its answer ends for the lock before its `DELETE` | "A `DELETE` that the run cannot sign after it took its answer SHALL change nothing of what the run does" (added), with the proposal: a run that took its answer starts its command | "A lock after the answer was taken" |
| A run that is locked at its start leaves no line in the record file | The proposal: the word `screen-locked` for each run that ended for the lock; the requirement now names a run that "could not because the screen of the Mac was locked" | "A screen that is locked when the run starts" of the requirement on the line |

Asked:

- none

Dropped:

- The clause "Its approval waits until its end, or until the next run of the Mac withdraws it", shown in part: the sentence was taken out of the requirement. The end of an approval is the server's, and the withdrawal is the main requirement "A run withdraws an approval that a run before it left". "A lock while the run waits" shows that the approval still waits.
- A session over SSH on a Mac whose person logged out gets the status 1: the sentence "whatever state of the Mac brings it about" gives 5 to that refusal and 1 to another, and the design says that the case was not tried.
- The screen locks after the run signed its `POST`, the server answers 503, and the run asks at the Mac: the proposal allows it, "A run that needs no key of the connection after the lock … asks at the Mac as before".
- A person presses `승인` after the run ended: the proposal says that such an approval opens nothing and that the next run asks again.

Not searched: the sentences and the scenarios that the rows of Added name, and the three lines that were added to the proposal.

## How it is tested

- The helper is not started by the tests on a machine without a person: the stand-in of the Secure Enclave of the tests (`vault-key/examples/presence_of_the_tests.rs`) gets a way to refuse as a locked Mac does, and the scenarios of the run use it.
- By hand at a Mac with Apple silicon: "A locked screen" of `connection-of-the-commands`, with the real helper and a real connection.
