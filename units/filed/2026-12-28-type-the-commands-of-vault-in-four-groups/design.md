# Design

## Context

`vault` reads its first word as a command. Two of those words are groups, `otp` and `key`: a group reads an act after it, prints its own lines of the help for no act and for `--help`, and ends with 64 and its forms for a word that is no act. The other commands are single words: `init`, `add`, `list`, `rm`, `passwd`, `recover`, `recovery-key`, `where`, `use`, `connect-chrome`, `disconnect-chrome`, `version`, `update`, `update-source`. `where`, `use`, `version`, `update`, `update-source`, `connect-chrome` and `disconnect-chrome` do not read `--help`: `vault update --help` checks for an update.

Programs start some of these words: the installers start `vault connect-chrome`, the scripts of a release and an installed `vault` start `vault update --apply` on the file that is to replace itself, and the extension reads one message of the host for the text `update-source --token`. A saved recovery key file holds the sentence `vault recover --key-file <file>`.

## Goals / Non-Goals

Goals:

- Nine commands are typed as an act of one of four groups, and each group answers for its help as `otp` and `key` do.
- An old word does no work and gives the new command.
- What a command does is unchanged.

Non-Goals:

- `vault add`, `vault list` and `vault rm`, which split into the logins and the keys of the file of the vault in the unit after this one.
- A change of the word that a program starts an update with.
- A second name for a command, or a release in which an old word still works.

## Answers to the questions of the design levels

### Architecture

- **What owns the words of a command?** `vault`, in its one command line. A group is a level of that command line and no program of its own: the four groups are the work of `vault` itself, where `otp` and `key` start a part.
- **What tells an old word from a command?** The first word that is no option. No old word is the name of a group, other than `update`, which is a group from now on: at `update`, the options `--check` and `--yes` are the old form, and `--apply` is the word of the programs.

### Content

- **The object before the act.** `file`, `master`, `chrome` and `update` name what the command is about, and the act says what is done to it: `master change` for what `passwd` did, `chrome connect` for `connect-chrome`, `update check` for the option `--check`.
- **One word for one act.** An act is a word and never an option: `update check` and `update install` are two commands, where `--check` turned one into the other.
- **A message that says what to type** gives the whole command of the group.

The reading that these answers rest on is the survey of command-line interfaces of 2026: the object before the act ([Azure CLI](https://github.com/Azure/azure-cli/blob/dev/doc/command_guidelines.md), [Docker 1.13](https://www.docker.com/blog/whats-new-in-docker-1-13/)), and a help for each level of a command ([clig.dev](https://clig.dev/#help)).

## Decisions

### The four groups

| Group | What it is about | Acts |
| --- | --- | --- |
| `file` | the file of the vault and where it is | `init`, `where`, `use` |
| `master` | the master password and the recovery key, the two secrets that open a vault | `change`, `recover`, `recovery-key` |
| `chrome` | the registration of the host with Chrome | `connect`, `disconnect` |
| `update` | the version that is installed | `check`, `install`, `source` |

`init` is in `file` because it makes the file; it also sets the master password, and `master change` is what changes it afterwards. `recovery-key` keeps its word as an act: it makes a new recovery key, and a second word such as `renew` would name what the first already says.

### `vault update` alone prints the lines of its group

A group answers its bare name with its lines, as `vault otp` and `vault key` do. `vault update` installed an update before, so a script that typed it gets the status 0 and no install. No script of the repository types it: the installers and the release start `vault update --apply`. An old word that ends with 64 for `vault update` alone would make this group the one that does not answer for its help.

### `vault update --check` and `vault update --yes` are old words

`vault` keeps no order of its options, so the rule names none: `--check` at any command of `update` ends with 64 and its line, and `--yes` does so where no act is named. With both, the line is that of `--check`, whose command `vault update check` is what the two did together. `--yes` at `update check` counts for nothing, as an option of another command did at `vault update --check`. `--apply` keeps its work.

### An option stands where it stood

`vault` reads an option wherever it stands, before the command too, and the first word that is no option is the command. The group and the act are the first two such words, so `vault --dir D chrome connect` does what `vault --dir D connect-chrome` did. An old word is found the same way, and a word of the help beside it does not turn its line into a help: the line is what tells the new command.

### `vault update --apply` keeps its form

An installed `vault` starts the file that it is itself with `update --apply`, and the scripts of a release start a built file with it. The file that runs is always of the version that started it, so a new form gains nothing.

### The script of a release starts `vault update source`

`scripts/release/built-vault.ts` starts the program that the release built with `update-source` and reads the two lines that it prints, to fail a build that names another source. It starts the built program, which is of this version, so it starts `update source`. The change is the two words of that call: the script reads no secret, and the lines that it compares are unchanged.

### An old word ends with 64 and one line

64 is the status of `vault` for a command line that it does not take. The line names the old word and the command that took its place, such as `vault passwd 는 vault master change 로 바뀌었습니다`, and nothing of the options that followed. The old word opens neither the terminal nor the file of the vault, as an unknown command.

### `--help` among the words of a group prints the lines of the group

`vault master change --help` prints the three lines of `master`, and so does `--help` or `-h` anywhere among the words that follow the group, as in `otp`. Before this unit `vault passwd --help` printed the whole help, and seven commands did not read `--help` at all. `key` reads it only as the first word after the group or the act, because it hands the other words on to a command that may take them.

### What is told first on one command line

An old word, and `--check` or `--yes` at `update`, end with their line also beside an option that `vault` does not know or one without its value: the line is what the person needs. In a group an option that `vault` does not know is told before the help, as at every command. `--apply` counts before `--check`, because a line with `--apply` is the word of the programs.

### A word too many

A command of a group keeps what it did with a word that it does not use: the commands that ignored one still do, and `file use`, `update check`, `update install` and `update source` end with 64 and their form for a word that they do not take.

## What is accepted

- `vault update` typed alone installs nothing from the day this version is installed.
- A recovery key file that was saved before says `vault recover --key-file <file>`. One who types it gets the line that names `vault master recover`, and types the new command with the option.
- An installed `vault-key-code` of an older version says `vault where` in one message, until it is installed again: a signed update brings `vault` and the extension alone.
- The line of an old word takes the particle that its word asks for in Korean, so the eleven lines are eleven texts and not one pattern.
- `vault add`, `vault list` and `vault rm` stand in the help as single words until the unit after this one.

## Risks / Trade-offs

- A script that is not changed with the install stops with 64. The installers and the workflow of the checks change in this unit.
- The extension tells from one message of the host that the source of an update needs a token. The text that it looks for changes with the message, in the same version: an extension and a host of two versions would not tell it, and the update brings both together.

## Migration Plan

The change is in one version of `vault` and of the extension. No file of a person changes. A computer gets it by an install or by a signed update.

## Scenario review

One run searched the five requirements of `commands-of-the-vault` that this unit writes by hand, with 21 scenarios. It returned 33 clauses, 19 of them not shown or shown in part, 6 behaviors, and two pairs of clauses that asked for two outcomes of one command line.

Ended: 2026-12-27T16:17:06Z

Cut:

- Nothing was split or taken out.
- Written by hand: the requirements "A group of `vault` reads an act after its name", "An old word of `vault` ends with the command that took its place" and "What a program of the vault tells a person to type is a command of a group"; the scenario "Each of the four groups" under "`vault` prints its help"; the scenario "A word too many at a command that takes none" under "A word or an option that a command does not use counts for nothing", whose requirement named those commands and showed none of them.
- Reworded by a script: the names of the commands in 67 requirements of 12 specs, 18 of them in the name of the requirement, and in the Purpose of five specs. One sentence of `source-of-an-update` and three of the Purpose of `commands-of-the-vault` were mended by hand after it.
- The requirements that change the name of a command alone were not searched.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The help for `rm` with `--help` | | "Each way to the help" names `vault rm --help` |
| `--dir` at `chrome disconnect` in the help | | "The options in the help" names it |
| A group without an act for `chrome`, and `--help` right after `master` and `update` | | "Each of the four groups" names `vault chrome`, `vault master --help` and `vault update --help` |
| A word after the word of the help | | "Each of the four groups" names `vault file --help extra`, and "A group without an act" `vault otp --help enroll` |
| No request and no opened file for the whole help, `otp` and `key` | | The scenario "A help opens nothing" |
| A word and an option too many at each command that the requirement lists | | The scenarios "A word too many at a command that takes none" and "A word too many at a command that asks" |
| `vault file use` and `vault update source` with a word too many | | "A word at the update" names both |
| `vault update install --token` and `vault update check --dir D` do their work | The requirement says that such an option counts for nothing at the two, `--yes` at `update check` among them | The scenario "An option of another command at the update" |
| Each of the eleven is read as an act and does its work | | The scenario "Each act is read" |
| `vault --dir D chrome connect` | The requirement says where an option stands | The scenario "An option before the group and before the act" |
| An old word with `-h` | | "Each old word" names it |
| The old options of the update open no terminal and no file and write nothing on the standard output | | "The old options of the update" has the named pipe and the standard output |
| `vault --dir D connect-chrome` registers the host | The requirement finds an old word as the first word that is no option | "An old word that wrote a setting" names it |
| `vault update --check --help`, for which one clause asked the help and another the line | The requirement of the help leaves the old options to that of the old words | "The old options of the update" names it |
| `vault update --check`, for which one clause asked `알 수 없는 명령` | The requirement of the groups leaves `--check` and `--yes` without an act to the old words | "The old options of the update" |
| A command named in a form that the list of the old words lacks, such as `vault update` for the install, or `passwd` alone | The requirement forbids `vault update` before another word, and a text between backticks of the two documents that starts with an old word | "The texts of the repository" |
| The text of a saved recovery key file | | "The texts of the repository" reads each crate, and "A message that names a command" saves a file |
| The script of a release starts `vault update-source` | The requirement names a script of a release | "The texts of the repository" |
| The extension does not see that a token is needed | The requirement says what the extension tells it from | The scenario "The extension and the token of a source" |

Asked:

- none

Dropped:

- "reads and writes no file of the settings" and "starts no program" of the old words: the sentence now says that an old word changes no file, which "An old word that wrote a setting" shows. A reading leaves nothing to compare, and no old word started a program before a request.
- "sends no request" for the nine old words: none of the nine sent one. The sentence now says it of `vault update`, where "The old options of the update" shows it.
- `vault file show --help` prints the help: the proposal said otherwise in one line and was corrected. A word of the help anywhere on the line prints the help of the group, as `vault show --help` prints the whole help.

Not searched: the sentences and the scenarios that this review added.
