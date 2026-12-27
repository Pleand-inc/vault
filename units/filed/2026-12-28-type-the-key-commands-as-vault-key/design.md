# Design

## Context

`vault-key` takes fifteen words. Eight are typed by people and by scripts to let a command use a key: `add`, `added`, `remove`, `run`, `stand`, `record`, `state`, `lock`. `enroll` is typed by a person once. `agent`, `hold`, `asking-device` and `login ask` are started by programs. `vault-key` tells no difference between a start by a program and one by a person: it reads `HOME` and `VAULT_FILE` and no other variable, and the name of its parent only for the record line of an add and of a removal.

`vault` finds `vault-key` as the file of that name in the folder of its own file, after links were followed, and starts it for the extension. `scripts/install.sh` installs both into one folder. `scripts/install-in-wsl.sh` installs `vault-key` alone, and no job of the checks builds the crate `vault` on Linux; the crate type-checks for Linux without a change. The installers of Windows install no `vault-key`. `vault update` replaces `vault` and the extension.

The group `otp` set the form: `vault <group> <act>`, words that no act takes end with 64 and the forms, and a group without an act prints its lines of the help.

## Goals / Non-Goals

Goals:

- The eight commands are typed as `vault key <act>` on macOS and on Linux, with one name for the list, for the environment and for the scheme.
- An old word does no work and gives the new form.
- What an act does is unchanged, and so is what its record says of who started it.

Non-Goals:

- The keys that are entries of the file of the vault, `enroll`, `asking-device` and `login ask`.
- One store for the two kinds of keys.
- A `vault` that tells an older `vault-key` beside it.

## Answers to the questions of the design levels

### Architecture

- **What owns the words of an act?** `vault-key`. `vault` reads the group and the act, and hands the rest on as it came. Two parsers of the same words would have to agree on each of them, and the words of a run hold a whole command after `--`.
- **Which way do the programs depend?** `vault` starts `vault-key`, and never the other way. `vault-key` knows the group `key` only as the text of its messages.
- **What tells a start by `vault` from an old word?** The first word `part`. An environment variable would be inherited by the command of a run, and the name of the parent is not `vault` once `vault` has replaced itself.

### Content

- **One name for one thing.** `list` for what `added` printed, as `vault list`; `--environment` as `vault` has it; `--scheme` for the scheme, which `--key` named with the word of the thing that is added. The pair of acts is `add` and `remove`.
- **A message that says what to type** gives the whole command, `vault key <act>`, and never the name of the part.

The reading that these answers rest on is the survey of command-line interfaces of 2026: the object before the act ([Azure CLI](https://github.com/Azure/azure-cli/blob/dev/doc/command_guidelines.md), [Docker 1.13](https://www.docker.com/blog/whats-new-in-docker-1-13/)), one program that starts helpers which its help does not list ([Git](https://git-scm.com/docs/git#_low_level_commands_plumbing)), secrets on the standard input and not as words ([clig.dev](https://clig.dev/#arguments-and-flags)).

## Decisions

### `vault` replaces itself by `vault-key`

`vault key <act>` ends in a call that puts `vault-key` into its own process. The other way, a child whose status `vault` passes on, as `vault otp` does with `sudo`, needs `vault` to hand on signals and to wait, and it puts `vault` between the caller and `vault-key`: the record line of an add would name `vault` as what added the key, where the requirement of the record names the program that asked. Replacing keeps the parent, the process id, the terminal and the status with no code for any of them. It exists on macOS and on Linux, which are the systems that have `vault-key`.

### The part is `vault-key part <act>`

Each of the eight acts is reached by `vault-key part <act>`, and the bare word ends with the line of the new form. A person who types `vault-key part run` reaches the act too. That is accepted: the word is there to tell an old script what changed, and not to keep anyone out.

`vault-key-code` starts `vault-key part lock`. It installs its own copy of `vault-key` into the code folder with the same script, so the two are of one version.

`agent` and `hold` keep their words. Only programs start them, and a process that holds the keys from before the install is found by the word `agent`.

### An old word ends with 2, at once

The decision is that an old word does no work from the version that renames it, with no release in which both work. Its reason was not recorded beyond that a break of one update is taken. The survey above found no source that recommends the removal without an earlier warning; the decision stands against that reading, and the design follows the decision.

2 is the status that `vault-key` gives each misuse of its words. A script that reads the status of `state` gets neither 0 nor 3.

### An old option ends with 2 and the new name

Without a line of its own, `--in production` after the name of a run would be read as the two variables of the run, and the message would speak of the form of a run. The line costs one check of the words before `--`.

### `--help` is read only as the first word

`vault otp` prints its lines for `--help` wherever it stands. The words of `vault key run` hold a command, and `--help` after `--` belongs to it. So `vault` reads `--help` and `-h` only right after `key` and right after the act. An added key that is named `-h` cannot be removed by `vault key remove -h`; it is removed with `vault key remove -h --environment <its environment>`, or is not added under that name.

### What `vault key` refuses itself

64 for a word that is no act, as `vault otp`. 1 on Windows, with WSL in the message, because the keys of commands run there in a Linux. 1 without the file of `vault-key`, with the script of the install of that system. The order is the order in which less has to be there: the words, the system, the file.

### `vault` is built and tested on Linux

The old words end, so a computer that has `vault-key` alone would have no command for a key. `scripts/install-in-wsl.sh` builds both with one call of `cargo`. The job on Linux runs the tests of the crate `vault`; the ban on tests for one system stays with the two key crates, because most tests of `vault` are of the host of Chrome and of the keychain of macOS.

### What the review of the scenarios left to settle

- **The help comes before each refusal.** `vault key run --help` prints the lines of the group on Windows and without the file of `vault-key`: the help says how the command is typed, and needs neither.
- **A refusal is written on the standard error.** With `vault key list > file` the refusal is seen and the file stays empty, as with each other refusal of `vault`.
- **Two old options get two lines, `--in` first.** One line would send the person back for the second.
- **An old option with `=` gets the same line.** `vault` takes `--key=bearer`, so a person may have typed `--in=production` by habit, and a general refusal would not say that the name changed.
- **The install under WSL replaces files of its names, and tells of another `vault` earlier on the `PATH`.** The folder is the one of the programs of the vault, and `install` replaces `vault-key` there today. Another product has a command of the name `vault`, so the script says when the one that is typed is not the one it installed.
- **The two README files are read by the test of the texts.** They are where a person copies a command from.

### What the build settled

- A folder named `vault-key` beside `vault` counts as no file: `vault key` says that `vault-key` is not installed. The system would refuse to start a folder with a reason that names no install.
- The help of the group is the text that `vault-key` shows for the eight commands, without its title: nine forms, because `run` has two, each with its explanation. A refusal with 64 shows the nine forms alone. A test compares the text of `vault` with the forms of `vault-key`, because `vault` does not depend on that crate.
- Three tests of `vault` were mended for Linux by a reading and not by a run: the folder of the cache of an update, the refusal that comes first for an update, and a clean-up that started `/usr/bin/chflags`, which is of macOS. The job on Linux shows what else fails there.
- The test of the texts is `extension/test/checks/commands-of-the-keys.test.ts`, which the job on macOS runs with the other checks of the extension.

## What is accepted

- A `vault` newer than the `vault-key` beside it: `vault key list` then shows the usage of that older `vault-key`, which does not know `part`, and ends with 2. The old words still work there. The install brings both.
- `vault key list`, `add` and `remove` are of the keys that a program added. The keys of the file of the vault are listed, written and taken out by `vault list`, `vault add --key` and `vault rm` until the unit of the commands of `vault` itself.
- `vault use` names a file that `vault-key` on Linux does not read, as before this unit.
- A person can type `vault-key part <act>`.
- `vault-key` takes no word that is no UTF-8, also among the words of the command of a run: it ends with 2 and says so. Before this unit such a word ended the program with a failure of its own. `vault` hands the word on as it came, so a later `vault-key` that takes it needs no change of `vault`.
- The tests of `vault-key` hung once in the clean-up of one test, where a lock got no answer of the process that holds the keys; 15 more runs of those tests passed. The cause was not found, and the path that waits is not of this unit.
- `vault-key` takes an option and its value as two words, as before: `--environment=production` is not taken, where `vault add` takes it. The name is the one of `vault`; the form with `=` waits for the unit that moves the keys of the file of the vault.
- The texts of the README and of the messages are changed by hand, and one test reads the sources for an old word in a message.

## Risks / Trade-offs

- A script that is not changed with the install stops with 2. The scripts of a team that uses the keys change in the step that installs this version. A script that takes a status other than 0 of the list as "no key" would go on without the key; it is to be changed before the install.
- The tests of the crate `vault` did not run on Linux before. The first run of the job shows what else is of one system.

## Migration Plan

1. Merge. No release is needed for a computer that is installed from a checkout.
2. On each computer: change the scripts that start an old word, then run `scripts/install.sh` or `scripts/install-in-wsl.sh`.
3. To go back, install the version before, and the old words work again. No file changed its form.

## Scenario review

One run searched 13 requirements: the ten that this unit adds to `keys-for-commands`, `vault` prints its help, the tests of `vault` on Linux, and the install under WSL. It returned 56 clauses, 28 of them not shown or shown in part, and 8 behaviors. The 84 requirements that changed by the names of the commands and of the two options alone were not searched.

Ended: 2026-12-27T14:16:51Z

After the build, three things changed and no run searched them: the requirement "An asking that ended says why" of `logins-that-ask-another-device` got the name of the command, which the script had passed over before a Korean letter; the scenario "Each act behind `part`" names the refusal that a standing address gives a key of the scheme `variable`; and the requirement "`vault-key` takes no word that is no UTF-8" says what the build made of a word that ended the program before.

Ended: 2026-12-27T14:44:39Z

Cut:

- Written: the refusals of `vault key` as four requirements (a word that is no act, Windows, the file of `vault-key`, the order), each one behavior.
- Written: `vault-key part` and the old words as two requirements, because one says what does the work and the other what does none.
- Written: the old options as a requirement of their own, apart from the old words: they end an act that is reached, with another line.
- Reworded by a script, with no sentence added or taken out: 84 requirements of 11 specs that name one of the eight commands, `--in`, or `--key` of an added key. 12 headings changed with them. Each scenario of the main spec stays under its name.
- Reworded by hand after the script: two places where the script had changed the value `added` of the record file, put back.
- Kept whole: the scenarios of `vault` prints its help and of the install under WSL, with the new things named in them.
- Nothing was taken out.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A chain of links to the file of `vault` | | Another `vault-key` on the `PATH`, with a link to a link |
| A word whose bytes are no UTF-8 | "byte for byte" | A word that is no UTF-8 |
| A later word of the help is handed on; the first is not | | A word of the help that is not the first; A word of the help that is the first |
| The environment, the working folder, the terminal and the two output streams of `vault-key` | | What `vault-key` has of `vault` |
| A word that is no act with words after it | "whatever words follow, a word of the help among them" | A word that is no act, with `show records` and `show --help` |
| The seven acts other than `list` on Windows and without the file | | Windows; No file on macOS, each with the eight acts |
| The words that say that `vault-key` is not installed; the reason of the system | | No file on macOS; No file on Linux; A file that may not be run |
| A link whose target is gone | "or a link of that name whose target is gone" | No file on Linux |
| The six acts other than `list` and `state` behind `part` | | Each act behind `part` |
| An old word that still does its work: a lock, a removal, a standing address, a read of the standard input, a presence | | A removal, a lock and a standing address by the old word; An add by the old word; A run by the old word |
| An old word followed by an old option; `added` with a word; nothing on the standard output for `added` | "an old option among them" | Each old word; The old word of the list |
| `--in` at `add` and after `--then`; `--key` at `remove`, `run` and `stand`; the stream and the text of the line; `--key` after `--` | "and no other line" | The old option of the environment; The old option of the scheme; Old options among the words of the command |
| The sentence of the help of `vault-key` | the line is given | The help |
| The new options in a message; messages of `vault` and of `vault-key-code` | | The forms of a refusal of `vault-key`; A message of `vault` and one of `vault-key-code` |
| A later `-h` among the words of an act | | A `--help` among the words of an act, in `commands-of-the-vault` |
| A second job on Linux that runs the tests of `vault` alone | | The step on Linux names the job that tests `vault-key` |
| A request for an administrator on the side of Windows | | A request for an administrator of Windows |

Asked:

- `vault key run --help` on Windows: the help comes before each refusal (Decisions).
- The stream of the refusal of Windows and of the missing file: the standard error (Decisions).
- Both old options in one command: two lines, `--in` first (Decisions).
- An old option with `=`: the same line; `--environment=production` is not taken (Decisions, What is accepted).
- The README with the old forms: the two README files are read by the test of the texts (Decisions).
- A file `vault` that is in the folder of the install under WSL: replaced (Decisions).
- Another `vault` earlier on the `PATH` under WSL: the script says so (Decisions).

Dropped:

- The causes other than the mode for a file that the system does not start: the clause lists none, and the scenario of the mode 644 shows it. A file with the mode 755 that is no program is started by the shell of the system, and is outside what `vault` can tell.
- The messages of the extension and of the scripts that name `vault key <act>`: none of them names one of the eight commands today, and the scenario of the texts rejects an old word in them.

Not searched: the sentences and the scenarios above, and the 84 requirements that changed by names alone.
