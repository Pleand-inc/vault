# Design

## Context

The vault has three programs that are typed: `vault`, `vault-key` and `vault-key-code`. Each feature added its commands to the program that it was built in, so one act has two words (`rm` and `remove`, `list` and `added`), one option has two names (`--environment` and `--in`), and `vault-key-code` is typed with `sudo` and the path of its file.

The commands become one set, typed as `vault <group> <act> [values]`. The object comes first and the act last, as the [Azure CLI](https://raw.githubusercontent.com/Azure/azure-cli/dev/doc/command_guidelines.md) requires and as the [Command Line Interface Guidelines](https://clig.dev/) call the more common order, and closely related tools become one command, as those guidelines advise. The groups are `otp`, `key`, `login`, `device`, `master`, `file`, `chrome` and `update`; the programs behind `vault` stay parts that it starts. The set is built in four units: `otp`, then `key`, then `device` with the asking of a login, then the commands of `vault` itself. This is the first.

What the code holds today, read at `92d444c`:

- `vault` has no command with a second word that is a command. The first word is the command, the rest are words, and options count anywhere (`vault/src/command_line.rs`).
- `vault` starts another program in two places: `vault-key`, beside its own file, as the host of Chrome, with pipes (`vault/src/host/commands_of_the_mac.rs`), and `/usr/bin/osascript` for an update. Neither hands on the terminal or the status.
- `vault-key-code` takes `enroll <file>`, `open <six digits>` and `forget` (`vault-key-code/src/act.rs`), ends with 2 for other words and for an `enroll` without a terminal, with 1 for each other failure, and with 0 when done. `enroll` reads the terminal and never its standard input; `open` and `forget` read neither.
- `scripts/install.sh` alone installs `vault-key-code`, into `/Library/Application Support/vault/code/`. No update and no installer carries it.
- The rule of `sudo` of an enrollment names that file with `open` and six digits (`vault-key-code/src/rule.rs`).

## Goals / Non-Goals

Goals:

- The three commands of the code are typed as `vault otp <act>`, without `sudo`, a path or `vault where`.
- What `vault-key-code` says to type is what a person types.
- A Mac that is enrolled stays enrolled, and a session that opens keys with a code needs no terminal.

Non-Goals:

- The other groups.
- A change of what `vault-key-code` does, of its words, of its statuses or of its rule.

## Answers to the questions of the design levels

### Architecture

- **Who owns each rule.** `vault-key-code` owns everything about a code: who is enrolled, which code is right, the count of wrong codes, the rule of `sudo`. `vault otp` owns the way to it: the path of the file, `sudo`, the word `-n`, the path of the file of the vault. `vault otp` checks the form of its words so that a wrong word starts no `sudo`; `vault-key-code` checks them again, because a person can still start it.
- **The direction of the dependencies.** `vault` names `vault-key-code` by a path. `vault-key-code` knows `vault` only as words in its messages. Neither links code of the other.
- **What is compatible.** The words, the statuses, the enrollment file and the rule of `vault-key-code` are unchanged, so a `vault` of this unit works with a `vault-key-code` that was installed before it, whose messages then still name `sudo` and the path. The other way, a new `vault-key-code` beside an older `vault` names `vault otp`, which that `vault` does not know: it answers `알 수 없는 명령 "otp"`. `scripts/install.sh` installs both from one checkout, so the second case needs a `vault` that an update replaced with an older release; the Migration Plan names it.
- **A partial failure.** `vault otp` writes no file. A failure of `sudo` or of `vault-key-code` is theirs, and `vault otp` ends with their status.
- **A repair in silence.** None. `vault otp` adds no word that the person did not mean beyond the three fixed ones.

### Content

- **The words.** The group is `otp`, the short name of the one-time code that an authenticator app shows. The help says in Korean what each act does, with the words that the README uses: 인증 앱, 코드, 등록.
- **The message of an error.** Each says what happened and what to type: no program of the codes names `scripts/install.sh`; a user without a rule is told that they are not enrolled and to run `vault otp enroll`.
- **One name.** After this unit no message and no line of the README tells a person to type `sudo`, the path of the file or `vault-key-code` for a code.

## Decisions

### `vault` starts `sudo`, and the person does not type it

The one who types has to know four things today that the product knows better: that the part runs as root, where its file is, which act takes `-n`, and the path of the file of the vault. `vault otp` holds them. Tools that need root for a part do the same: [Homebrew](https://docs.brew.sh/Installation) calls `sudo` itself for the operations that need it and [asks people](https://docs.brew.sh/FAQ) not to start the whole tool as root, and [wg-quick](https://raw.githubusercontent.com/WireGuard/wireguard-tools/master/src/wg-quick/darwin.bash) starts itself again through `sudo`.

- Rejected: a file `vault-otp` that the person types. It keeps a second program in front of the person.
- Rejected: `vault` running as root itself, or the code of `vault-key-code` inside `vault`. The rule of `sudo` lets one file do one thing with six digits; `vault` does far more, and a rule for it would let the user run all of it as root without a password.

### `sudo` and the file are named by their whole paths

`vault otp enroll` and `forget` make `sudo` ask for the password of an administrator. A program named `sudo` earlier on the search path would be handed that prompt. `/usr/bin/sudo` is the place of `sudo` on macOS, as `/usr/bin/osascript` is for the update. The file of `vault-key-code` is named as the install puts it, and not looked for beside `vault`: a file beside `vault` is in a folder that the user can write.

### `vault otp` hands on the terminal and the streams and ends with the status of what it started

`enroll` shows a QR code and asks on the terminal; `open` is read by sessions, by its status and its message. A `vault` that caught the output and wrote it again could hold a secret of `enroll` in its memory or change what a session reads. So what it starts has the terminal and the three streams of `vault`. Ending with the status of the program that was started is what [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/env.html) sets for `env`.

The one exception is the standard error of `open`: `vault otp open` reads it to tell a refusal of `sudo` from one of `vault-key-code`, and writes each line on as it comes. `open` shows no secret.

### Words that no act takes end with 64, and no terminal with 2

These are the statuses of `vault` for the two cases (`specs/commands-of-the-vault/spec.md`). `vault-key-code` ends with 2 for wrong words, which in `vault` means that there is no terminal. Because `vault otp` checks the words itself, a person meets the statuses of `vault` alone: 64 for words, 2 for no terminal, and otherwise the status of `sudo` or of `vault-key-code`.

Where several refusals hold, `vault otp` gives the words first, as `vault` ends with 64 for a command line that it does not know before it opens the terminal or the file; then the system, the terminal, the file of `vault-key-code` and the file of the vault. A signal that ended what was started gives 128 and its number, so a person who cancels at the prompt of `sudo` gets 130, the status of `vault` for a cancelled command. While `sudo` runs, `vault` takes the interrupt and the quit of the terminal without ending, so that it ends after `sudo` and with its status.

`enroll` and `forget` need a terminal because `sudo` asks a password there. `open` needs none: the rule of `sudo` lets it start without a password, and a session without a terminal is who runs it.

### A refusal of `sudo` is told as no enrollment

A user without a rule sees `sudo: a password is required`, which says nothing of codes. `forget` deletes the rule with the enrollment, so a user that was never enrolled and one that forgot both get that line and never reach the message of `vault-key-code` for no enrollment. `vault otp open` adds one line that says so and names `vault otp enroll`. It adds the line only for the one line of `sudo` that says a password is required, which is what `sudo -n` writes when no rule lets the user start the command without one: another refusal of `sudo`, such as a rule file that it cannot read, is no missing enrollment. `vault otp open` gives `sudo` `LC_ALL=C` so that the line has one text. `vault-key-code` reads `SUDO_UID` and `SUDO_USER` alone from its environment, so the variable changes nothing in it.

### The messages of `vault-key-code` name `vault otp`

One thing has one name in what a person reads. The messages no longer give `sudo` and the path, since nobody has to type them. A person who starts the file by hand is told the command of `vault otp` too.

### The code folder is the one of the install

`scripts/install.sh` takes another folder from `VAULT_CODE_DIR`. Its last lines name `vault otp` for the codes, and the path of the file only when that variable moved the folder. `vault` has no setting that would tell it that folder, and the folder decides which file may run as root, so it is not read from the environment of the one who types. `vault otp` serves the folder of the install alone.

## What is accepted

- A Mac whose code folder was installed elsewhere with `VAULT_CODE_DIR` gets the message that the program of the codes is not installed, and its person goes on typing `sudo` and the path.
- A person can still type `sudo` and the path. The rule of `sudo` names that file, and a rule for anything else would be wider.
- `vault otp open` rests on the text `sudo: a password is required`. A `sudo` that words it otherwise leaves the person with the line of `sudo` alone, as today.
- The three messages of `vault-key` that say to open the keys with a new code still name no command.
- The messages of `vault-key-code` that the requirement on its messages does not list stay as they are and name no command: a used code, a wrong code, a wrong first code, a failed start of the keys, no terminal, and the two on the rule of `sudo` that say to enroll again, which name that rule.

## Risks / Trade-offs

- `vault` starts `sudo`, which it never did. The words that it gives `sudo` are fixed but for the code, whose form it checked, and the path of the file of the vault, which `vault-key-code` reads as the person's file.
- A session that learned the old line keeps working, and the README no longer shows it.

## Migration Plan

- `scripts/install.sh` installs `vault` and `vault-key-code` together, so a Mac that runs it has both sides.
- A Mac that takes `vault` from a release gets `vault otp` with the release that carries this unit. Until then its `vault` answers `알 수 없는 명령 "otp"`, and the old line works.
- Home names the old line in no rule and no skill. The memory notes of sessions that name it are changed after the merge.

## Scenario review

One run searched 15 requirements with 34 scenarios, and returned 59 clauses, 13 of them not shown in whole or in part, 5 behaviors, and three pairs of requirements that asked different things of one case.

Ended: 2026-12-27T11:38:41Z

Cut:

- Written: nine added requirements of `keys-by-a-code`, each for one behavior of `vault otp` or of the messages of `vault-key-code`, with one scenario for each alternative: the three acts under "`vault otp` starts `vault-key-code` through `sudo`"; the three kinds of words under "`vault otp` refuses words that no act takes"; the two acts that ask and the one that does not under the requirement on the terminal; `sudo` refusing and `vault-key-code` refusing under the requirement on a user that is not enrolled.
- Reworded: one clause of the message in each of the five modified requirements of `keys-by-a-code`, from `sudo` and the path of the file to the command of `vault otp`. Each scenario of the main spec stays under its name.
- Written: the scenario "A group without an act" under the modified requirement "`vault` prints its help" of `commands-of-the-vault`, for the new sentence on a group.
- Split or taken out: nothing.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| `vault otp enroll` starts `sudo` with a default path when `vault where` names no file | "When `vault where` names no file of a vault, `vault otp enroll` says what `vault where` says, ends with 1 and starts nothing", after the scenario of `file-of-the-vault` for a configuration file that cannot be read | "A configuration file that cannot be read" |
| No file beside `vault` in the scenario of the whole paths | none needed | "Another `sudo` on the search path and beside `vault`" |
| The controlling terminal and the standard input are handed on | none needed | "The standard input and the terminal" |
| No status when a signal ended what was started | "When a signal ended it, `vault otp` ends with 128 and the number of the signal", after the status 130 of `commands-of-the-vault` for a person who cancelled | "Ended by a signal" |
| The stream of the three forms, an option after `enroll` | "writes nothing on the standard output" | "An act that the group does not have", "A word or an option after `enroll` or `forget`" |
| `--help` and `-h` after an act of `otp` print the whole help | "for a group with `--help` or `-h`, with or without an act and whatever other words follow, it SHALL print the lines of that group alone" | "A group without an act" of `commands-of-the-vault`, with `vault otp enroll --help`, `vault otp open -h`, `vault otp forget now --help` and `vault otp show --help` |
| The message of a missing file says only `scripts/install.sh` | none needed | "No file" |
| `vault otp open` says "not enrolled" for every refusal of `sudo` | "When `sudo` writes that a password is required and starts nothing", "It writes no such line for another refusal of `sudo`", and `LC_ALL=C` | "Another refusal of `sudo`", "The language of `sudo`" |
| `enroll` and `forget`, and Linux, on another system | none needed | "Windows and Linux" |
| The message to another user still says `sudo`, and no scenario names the messages of a start not by root, by root without `sudo`, of no enrollment and of the twentieth wrong code | the list of the messages in "What `vault-key-code` tells a person to start is a command of `vault otp`" | "The messages that named `sudo` or the path" |
| The message of a file of the vault that cannot be read still says to write the first line of `vault where` | "The message of a file of the vault that cannot be read names `vault where`, and does not say to write a path after `enroll`" | "A file of the vault that cannot be read" |
| `vault-key-code` ends before it reads its standard input | none needed | "Started by an ordinary user", with a standard input into which nobody writes |
| A wrong code of another user is not counted | none needed | "Another user", with a right and a wrong code |
| "writes nothing after it" against the line after a refusal of `sudo` | "but for the one line of the requirement on a user that is not enrolled" | "A status and an output", "No rule for the user" |
| Each message without `sudo` against the message of `forget`, which names the rule of `sudo` and `vault-key lock` | the requirement speaks of a message that tells to start `vault-key-code`, to enroll or to open the keys | "Keys that are open" of the main spec stays |
| No order where two refusals hold | the requirement "The refusals of `vault otp` come in one order" | "Two refusals at once" |

Asked:

- none. Each behavior that nothing in the delta answered follows a sentence of a main spec: the status 130 and the status 64 before the terminal of `commands-of-the-vault`, and the end of `vault where` with 1 of `file-of-the-vault`.

Dropped:

- "`vault otp open` asks nothing": the sentence now says that `open` needs no controlling terminal, which "Open without a terminal" shows; `-n` is what keeps `sudo` from asking, and "Open" shows that word.

Not searched: the requirement "The refusals of `vault otp` come in one order", and each sentence and scenario that the table above names.
