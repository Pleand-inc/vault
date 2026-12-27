# Design

## Context

The file of the vault holds entries of two kinds, logins and keys. `vault add <name>` makes a login and `vault add <name> --key <scheme> --url <address>` a key; `vault list` prints both in one list, a key with its marks; `vault rm <name>` takes out the entry of that name that has no environment, a login or a key, and `vault rm <name> --environment <word>` a key. The code is `vault/src/commands/`: `adding.rs`, `adding_a_key.rs`, `listing.rs`, `removing.rs`, `naming.rs` and `refusal.rs`.

Beside them stands the group `key`: `vault key add`, `vault key list` and `vault key remove` hand their words to `vault-key`, which keeps the keys that a program adds on this computer. `vault` reads nothing after the act of that group. On Windows, and on a computer without the file of `vault-key`, each command of `key` ends with 1.

`vault add` without `--key` refuses `--environment` and a level (`--asked`, `--open`, `--maker`) with a message that names `--key`, and refuses a name that a key has with a message that names `--key` with the scheme of that key.

## Goals / Non-Goals

Goals:

- A login is added, listed and removed by `vault login`, and a key of the vault file by `vault key` with `--vault`.
- No command prints an entry of the other kind, and none finds one to remove.
- An old word does no work and gives the new commands.

Non-Goals:

- A change of the questions, the confirmations, the fields of an entry or the marks of a key.
- A change of `vault-key` or of the keys that a program adds.
- A second name for a command, or a release in which an old word still works.

## Answers to the questions of the design levels

### Architecture

- **What owns a command of `key` with `--vault`?** `vault`. It reads the words after the act of `key add`, `key list` and `key remove` for the word `--vault` before it starts `vault-key`. With it, `vault` reads the command line as it reads its own commands and does the work on the file of the vault. Without it, the words go to `vault-key` unread, as before.
- **What tells the kind of an entry?** The field `kind` of the entry, as before: a key has `kind: key`, and every other entry is a login.

### Content

- **The object before the act.** `login` and `key` name the kind of the entry, and `add`, `list` and `remove` are the three acts of both.
- **One word for one act.** The removal is `remove` in both groups, where the vault file had `rm`. The scheme of a key is `--scheme` in both places where a key is added, where the vault file had `--key`.
- **A message that says what to type** gives the whole command, with `--vault` where the key is one of the vault file.

## Decisions

### `--vault` says where a key is kept

A key is added, listed and removed by the same three words wherever it is kept, and the place is one option. A group of its own for the keys of the vault file would give one kind of thing two groups, which is the double design that this change takes out.

`--vault` is read among the words after the act, wherever it stands there. Before the act it is no act, and `vault key` ends with 64 and its forms as for any other word. At another act of `key` it is a word of that act and is handed on. Anywhere else on a command line that `vault` reads itself, at a command of `login` or before the group, it is an option that `vault` does not know and ends with 64: it is no option of `vault`, only the word that sends three commands of `key` to it.

### A command with `--vault` is one of `vault` itself

It works on Windows and on a computer without the file of `vault-key`, where `vault add --key`, `vault list` and `vault rm` worked. `vault` therefore looks for `--vault` before it refuses a command of `key` on such a computer. The options are those of `vault`: `--until` and `--access-key-id`, which `vault-key` reads for an added key, are options that `vault` does not know, and end with 64.

### Two lists

`vault login list` prints the logins and their count, and `vault key list --vault` the keys of the vault file and their count. A command named for one kind that also printed the other would keep the one list under two names.

### A removal names its kind

`vault login remove <name>` takes out a login. For a name that keys have and no login, it changes nothing, ends with 1 and names `vault key remove <name> --vault`, with the environments that the name has. `vault key remove <name> --vault` takes out a key, the one without an environment, or with `--environment` the one of that environment. For a name that a login has and no key, it changes nothing, ends with 1 and names `vault login remove <name>`.

A name that nothing of the kind has ends with 1, and the command names the entries of its own kind whose name holds that text. A name counts in either case for both kinds, as before, and a message gives it as the entry has it.

The kind is read when the command finds the entry. The entry that a person confirmed is taken out also when another program changed its kind while the question stood, and the older entries of a move go with it, of either kind, both as before.

### `vault key add --vault` still turns a login into a key

When a login has the name and no key does, the command asks and, on a yes, the login becomes a key, as `vault add --key` did, and refuses a login with a passkey as before. The other direction stays refused: `vault login add` of a name that a key has changes nothing and names `vault key add <name> --vault --scheme <scheme>`, with `--environment` where the key has one.

### A login takes no option of a key

`vault login add` with `--scheme`, `--environment`, `--asked`, `--open` or `--maker` changes nothing, ends with 1 and names `vault key add --vault`. The refusal of `--scheme` is new: without it, a person who types the options of a key at `login add` would get a login. `vault login remove` with one of those five options ends the same way and names `vault key remove --vault`: `vault rm <name> --environment` looked for a key alone, and the other four counted for nothing at `vault rm`, which is the one thing of the removal that changes beside its kind.

### `vault key add --vault` needs `--scheme`

Without `--scheme` it ends with 64 and its form. `--key`, the old option, ends with 64 and the line `--key 는 --scheme 으로 바뀌었습니다`, the line that `vault-key` writes for its own old option, on any command line that `vault` reads itself: at `login add` too, where a person who typed `vault add <name> --key` before types it next.

### A key is an entry with `kind: key`

The two lists and the two removals tell the kind by that field alone, as `vault list` and `vault rm` did. The spec `keys-for-commands` calls an entry a key only with an `https` address and one of the four schemes; an entry with `kind: key` that lacks them is printed by `vault key list --vault` and not by `vault login list`, so that no entry falls out of both lists.

### An empty list names its kind

`vault login list` without a login says that no login is saved and names `vault login add`, and `vault key list --vault` without a key says that the file of the vault holds no key and names `vault key add --vault`, whatever the other kind holds. One sentence for a vault without entries would say of a vault with keys alone that it holds nothing.

### An old word ends with 64 and one line

`vault add`, `vault list` and `vault rm`, whatever stands beside them, end with 64 and the line of their word, as the old words of the four groups do. Each line names the two commands that took the place of the word:

| The old word | The line |
| --- | --- |
| `vault add` | `vault add 는 vault login add 와 vault key add --vault 로 바뀌었습니다` |
| `vault list` | `vault list 는 vault login list 와 vault key list --vault 로 바뀌었습니다` |
| `vault rm` | `vault rm 은 vault login remove 와 vault key remove --vault 로 바뀌었습니다` |

### What is told first on one command line

`--vault` is taken out of the words after the act before the options are read, so that it counts also behind an option that wants a value: `--environment --vault staging` reads `staging`. A login that is given an option of a key is refused for that before a missing name, because the option says that the person meant a key. An option that `vault` does not know is told before the help at a command with `--vault`, as at every command that `vault` reads itself. A name that is no plain word stands between quotes in the command that a message gives, so that the command can be typed as it is shown.

### The help

The whole help has the three lines of `login` and, among the lines of `key`, the three forms with `--vault`. `vault login` alone, or with `--help` or `-h` anywhere on its command line, prints the lines of `login`, as the four groups do. A command of `key` with `--vault` and a word of the help prints the lines of `key`.

## What is accepted

- A person who looked for a key in `vault list` finds it in `vault key list --vault`, and no command prints the logins and the keys together.
- `vault key list` and `vault key list --vault` print two lists of keys, those that a program added on this computer and those of the vault file.
- A key named `--vault` cannot be added with `vault key add`.

## Risks / Trade-offs

- A script that types `vault add`, `vault list` or `vault rm` stops with 64 until it is changed. In the repository the workflow of the checks starts `vault list` on an installed program, to see that it ends with 2 without a terminal, and the browser tests of the extension start `list` and `add`; both change with this unit. The browser tests are not run on the computer that builds the unit.
- `vault` reads the words of three acts of `key` for one word before it hands them on. A word `--vault` that was meant for `vault-key` is never handed on at those three acts; `vault-key` has no such option.

## Migration Plan

The change is in one version of `vault`. No file of a person changes. A computer gets it by an install or by a signed update.

## Scenario review

One run searched 17 requirements of `commands-of-the-vault` and `keys-for-commands`: those that this unit adds, and those that it rewords with a new behavior. It returned 127 clauses, 18 of them not shown or shown in part, and 10 behaviors, four of which were one question: whether a name counts in either case.

Ended: 2026-12-27T16:53:53Z

Cut:

- Nothing was split or taken out.
- Written from the proposal and the design: 21 requirements renamed and 77 modified in 12 specs, 7 added, 26 scenarios added before the search.
- Added: "A login takes no option of a key", "The old option `--key` ends with the option that took its place" and "`vault login remove` refuses a name that keys alone have" in `commands-of-the-vault`; "`--vault` makes a command of `vault key` one on the file of the vault", "`vault key add --vault` needs `--scheme`", "`vault key remove --vault` refuses a name that a login alone has" and "`vault key remove --vault` names the keys that are like a name that no entry has" in `keys-for-commands`.
- Reworded with a new behavior: the help, the groups and the old words of `commands-of-the-vault`; the list and the removal of a login; the list and the removal of a key of the vault file; the hand-over of `vault key`; `vault login add` at the name of a key.
- The requirements that change the name of a command alone were not searched.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| `vault --help key remove records --vault` takes the key out | The sentence on `key` of the help names a word of the help before the group | A scenario of "`vault` prints its help" runs it |
| A name typed in another case is not found as the name of the other kind, or of a key | "In either case" in the four requirements on a name | One scenario of each names `RECORDS` or `mail` |
| `vault login remove Mail --asked` takes the login out | "A login takes no option of a key" names the five options at both commands | "Each option of a key at the removal" |
| An entry with `kind: key` and an `http` address stands in neither list | Each list says what a key is for it | A scenario of the list of the keys |
| `vault key remove records --vault --environment ''` takes out the key without an environment | The removal refuses a word that is no environment | A scenario of the removal of a key |
| `vault login add` of the name of a key asks for the email first | The refusal comes before the question for an email | A scenario says that no such question is shown |
| The like keys at a removal with `--environment` | The requirement names the like keys for a command without `--environment`, and none with it | A scenario of each |
| `--maker` at `key add --vault` in the help; the help before `file`, `chrome` and `update` | | "The options in the help" and "Each of the four groups" name them |
| An option that `vault` does not know beside a word of the help | | A scenario with `vault login --bogus --help` |
| A word of the help before an old word, and an unknown option beside it | | The scenario of the three old words runs `vault --help add` and `vault add Mail --password x` |
| `--key` beside an unknown option, a word that is no act, and as the last word; `--key` after `otp` | | The scenarios of the old option |
| An option before `key` at a command with `--vault`; an unknown option at `key list` and `key remove` | | The scenarios of `--vault` |
| What the question of a removal without an environment names | | "The entry without an environment" |
| `--vault` after `stand`, `record`, `lock` and `enroll` | | The scenario of `--vault` at another act names the six |
| More than one like name | | One scenario for the logins and one for the keys |

Asked:

- none

Dropped:

- The old options of `update` in the help and in the groups, `--key` with an old word, `--key` at "`vault key add --vault` needs `--scheme`", `--vault` in the hand-over, and the three commands without `--vault`: a scenario of the requirement that owns each shows it.
- Two logins whose names differ in case alone at `vault login remove`: the first in the file is asked about and goes, as with `vault rm`. The proposal changes nothing of what a removal asks.

Not searched: the sentences and the scenarios that this review added.
