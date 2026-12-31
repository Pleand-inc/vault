# Design

## Context

`act_of` in `crates/vault/src/command_line.rs` reads the options and the words as far as a group that reads its own words, which `otp` and `key` are. For `key` without `--vault` it handed `act_of_vault_key` the words after `key` alone, and dropped what it had read before them.

Why nothing found it: the requirement "`vault key` does its act in the process of `vault`" speaks of the words after the act alone, and the requirement on an option before the group names the groups `file`, `login`, `master`, `chrome` and `update`. The scenario "An option before the group" of `keys-for-commands` has `--vault`, and so has its test.

## Decisions

### The options are put where the act reads them

`vault` keeps the options that it read before `key` in their order. Where the act takes each of them, it puts them into the words of the act: after the name at `add`, `remove`, `run` and `stand`, and at the start at `record`. The act then checks them and refuses them as its own: an environment that is none, an option twice, a day that is not in the calendar.

Left out: handing the act a second list of options beside its words. The act would then need a rule for each option that stands in both, and `vault-key` would read options in two ways.

### `vault` holds which act takes which option

The crate `vault` names the options of each act. `vault-key` reads the same options, and `vault` for Windows, which refuses an option before `key` too, is built without it. The scenarios run each option through `vault` into the act, so that an option that one of the two does not know fails a test.

### An option that the act does not take is one that `vault` does not know

The line is the one that `vault` already writes for `--vault` before `key` and for `--until` at `vault key add --vault`: an option that `vault` knows at another command, and not at this one. So the status 64 holds without a new meaning.

It is told before the refusals of the system and of the missing `vault-key-presence`, where an unknown option before `key` was told already. The word that is no act goes first.

### Four options are read before `key` alone

`--until`, `--access-key-id`, `--then` and `--last` are options of an act without `--vault` and of no other command. `vault` notes each of them before the group as refused, with its value beside it, and takes the refusal back when the command line comes to such an act. So the line for them stays as it was at every other command, at the help and at a word that is no act.

### No name after the act

The options are left out of the words then, because the first word would be taken for the name. The act refuses the missing name, so that nothing is done without the option.

### The options before `otp` stay

`vault` drops an option before `otp` in the same way. The commands of `otp` take no option, so that no other work is done than the one that was asked for. Whether it is to be refused is an open question, written as a finding of the spec `keys-by-a-code`.

## Design levels

The unit touches the code level, whose question here is where a value from outside is read: once, by the reader of the command line, which hands on what it read. It adds no message.

## Scenario review

2 requirements with 14 scenarios were searched. The run returned 16 clauses, 5 of them not shown or shown in part, and 1 behavior.

Ended: 2026-12-31T14:47:47Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The options before `key` count in their order | | "Two next keys before the group" |
| An option at both places counts as given twice, for each option but `--environment` at a run | | "Each other option at both places" |
| A refused act starts and changes nothing, for `lock`, `enroll` and `stand` | | "What a refused act leaves as it is" |
| The help and a word that is no act do what they do without the option, for `-h`, for `--help` after `key` and for another option than `--environment` | | "The help and a word that is no act" |
| `--until`, `--access-key-id`, `--then` and `--last` are refused before `key remove --vault`, with nothing on the standard output | | "An option of an act without `--vault` beside the help, a word that is no act and another command" |
| `vault --until 2099-06-30 key help` and `vault --last 1 key show` drop the option | "Everywhere else `vault` goes on refusing them", of the proposal, and "`vault` SHALL refuse … in the same way there" | The same scenario |

Asked:

- none

Dropped:

- none

Not searched: the scenarios "Two next keys before the group", "Each other option at both places" and "What a refused act leaves as it is", the sentence on the four options at the help and at a word that is no act, and what the table names in the other scenarios.
