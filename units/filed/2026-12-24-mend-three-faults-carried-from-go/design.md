# Design

## Context

Read on 2026-12-24, with `develop` at 766274c:

- A command of the vault runs on a thread of its own, which reads the terminal byte by byte and cannot be stopped while it waits. The first thread waits for the end of that work or for a signal, whichever comes first (`vault/src/on_the_terminal.rs`). At a signal it gives the terminal its way of typing back, writes `취소했습니다.` and ends the program. It does not know that the other thread opened the alternate screen (`vault/src/terminal.rs`).
- Runs of the program of today confirmed it: SIGINT from another program, SIGTERM and SIGHUP on the screen of a new recovery key each leave the terminal on that screen, with the key.
- `vault add` keeps the identifier of the entry that the person confirmed to change. When the file holds no entry with it at the write, the code goes on to the part that adds a new one, with the values that stand for "keep it" as empty texts (`vault/src/commands/adding.rs`). `adding_a_key.rs` does the same, and takes the level of the new key from its environment.
- The extension looks for the words of the shops in `url` and `username` of a login (`isOfAShopOfACustomer` of `extension/src/recipes.ts`). The edit screen, the save of the edit screen and the alarm all ask that one function.
- `vault-key-code enroll` shows its secret on the alternate screen too, and hears no signal. It is a tool of its own, which the installers do not hold.

The unit touches the level of a module: which thread owns the alternate screen.

## Goals / Non-Goals

**Goals:**

- No end of a command that a program can answer leaves a recovery key on the terminal.
- `vault add` never makes an entry out of a change.
- A login that a person marked with the word of a shop anywhere in its texts keeps its password.

**Non-Goals:**

- SIGKILL and a loss of power. No program answers them.
- SIGQUIT and the other signals. A command of the vault answers the three signals that cancel it, and ends at another one as the system has it.
- A second login with the name of `vault add New` when the extension saved one with that name meanwhile. The person confirmed no change there, and the command writes its new entry into what the file holds then.
- `vault rm` of an entry that is gone already. What the person asked for holds then.

## Decisions

### The first thread owns the alternate screen, and the command asks it to show and to leave

The command sends what it wants shown, waits until it was shown, reads the Enter, and asks to leave. The first thread takes these requests in the same line as the signal and the end of the work, writes to the alternate screen itself, and knows whether it is open.

- Reason: the thread that ends the program has to know whether the screen is open at the moment at which it ends it. With one owner, a request that comes after the signal is never answered, so that the key is not shown after the terminal was given back.
- Rejected: writing the sequences that clear and close the screen at each signal. On the usual screen they clear what the person sees.
- Rejected: a mark that both threads read. The command could open the screen between the look at the mark and the end of the program.

### `vault add` stops when the entry that it was to change is gone

- Reason: the person agreed to change an entry that they saw, and Enter meant the values of that entry. Without it there is nothing to keep, and an added entry would hold empty values or lose its level. The sentence tells to run the command again, which then adds a new entry and asks for each value.
- One rule for every answer, also when the person typed each value anew: the note, the address and the level of the old entry are lost in either case.
- Rejected: writing the old entry back with the change. Another device deleted it on purpose.
- An entry that is a key by the time of the write gets no email and no password either, and the command says the sentence that it says for the name of a key. Another requirement forbids `add` without `--key` to change a key, and it was held at the start of the command alone.

### The words of the shops are looked for in the name, the address, the user name and the note

- Reason: a service with many shops has one address for the sign-in of each, and a person tells the shops apart by the name that they gave the entry. A password that is changed by mistake locks a customer out, and one that is not changed costs a person a change by hand.
- Rejected: every field of an entry, the fields that a later version adds among them. The password is one of them, and a word in a random password would keep it from being changed without a reason that a person could see.

## Risks / Trade-offs

- [An entry that another program wrote without an identifier is not found at the write, and `vault add` says that it is gone] → Before this change the command added a second entry with empty values there. The programs of this repository give each entry an identifier. That no such file exists was not checked.
- [A word that stands in a note for another reason, such as the name of a shop that the login has nothing to do with, keeps the password from being changed] → The edit screen shows no choice there, as for each login that the vault does not change.

## How it is tested

- The scenarios of the terminal run the program in a terminal of its own, with the signals sent by `/bin/kill`, on macOS. On Windows the same code of the first thread is built, and no test sends it a signal on that screen.
- The scenarios of an entry that went write the file as another program does while the command waits.
- The scenarios of the shops run the alarm and the edit screen with the words of the tests.

## Scenario review

3 requirements and 15 scenarios were searched. The run returned 26 clauses, 10 of them not shown or shown in part, and 5 behaviors.

Ended: 2026-12-24T12:40:02Z

Cut:

- Written: the scenarios "A signal on that screen" and "A signal before that screen and after it", for the two sentences on the signals that the delta adds.
- Written: the scenarios "A login that went" and "A key that went", one for each kind of entry that `add` changes.
- Written: the scenario "The name and the note of a shop", for the two texts of a login that the delta adds.
- Reworded: "A signal before that screen and after it", since the sequence that opens the alternate screen holds one that clears it.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The screen stays until Enter, is cleared at Ctrl-C, and no question for a folder comes after it | "and SHALL then not ask for a folder" | "Ctrl-C on that screen" |
| Ctrl-D, with which a person ends the input where typing is hidden, leaves the key there | "Ctrl-D" | "Ctrl-D on that screen" |
| The three signals at `init` and `recover` | the sentence on the signals | "A signal on that screen", with another command for each signal |
| Another signal than SIGTERM before that screen and after it | the sentence on another moment | "A signal before that screen and after it", with SIGHUP and SIGINT |
| Enter at one prompt and a value at the other | "whatever the person typed" | "A login that went" |
| A login that was to become a key and went | "When it holds the entry no more" | "A login that went before it became a key" |
| A login that became a key meanwhile gets an email and a password | "When that entry is a key by then" | "A login that became a key" |
| A note in upper case, a `change` of 90 days, and one that is due by its mark | "in upper or lower case", "whatever its `change` holds" | "The name and the note of a shop" |
| The edit screen of a login without a `change`, and what that screen tells of a change | "neither the choice nor how a change stands" | "The edit screen of a login with the name or the note of a shop" |
| A save that gives a login such a word leaves its `change` | "A save in the popup that gives a login one of those words" | "A save that gives a login the word of a shop" |

Asked:

- none

Dropped:

- SIGQUIT and the other signals on that screen: Non-Goals.
- A second login `New` when one came meanwhile: "write their change into what it holds then" allows it, and Non-Goals names it.
- A change that waits before its sending step while a save gives its login such a word: the save takes `change` out, and "The sending step begins only while the login is as the change found it" stops a login without one.

Not searched: the sentences and the scenarios of the table above.
