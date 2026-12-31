# Design

## Decisions

### `--version` counts as the first word only

The parser reads the first word of the command line. Where it is `--version` or `-V`, the line goes on as if it were `version`, so that the words after it are treated as they are there. Behind another word the two stay unknown. A command that `vault key run` starts often takes `--version` itself, and gets it.

Left out: a flag that counts wherever it stands, as `--help` does. `vault login remove Mail --version` would then print a version in the place of what was asked for, and `--version` would need a rule of its own beside each of the groups that read their own words.

### `help` is read where an act is read

In the groups `file`, `login`, `master`, `chrome` and `update` the word is compared after the options were read and refused, and before the acts. In `otp` and `key` it is the first word after the group, the place where `--help` is read today. A word at another place is a name or a value, such as that of a key named `help`.

No act of a group is named `help`, and none can be from now on.

### An unknown word after `help` prints the whole help

`vault help show` printed the whole help before and goes on so. The whole help names each command, so the person finds there what the word should have been. An error would send them to the same text.

### The way to one group is the last line

The whole help is longer than a terminal window. What a person sees after it is its end, so the line on `vault help key` stands there and not at the top.

## Design levels

The unit touches the words that a person reads in a terminal, and no other level. The new line is in the form of its neighbors, a full sentence in 합니다체, and names an example that can be typed as it stands.

## Scenario review

7 requirements with 31 scenarios were searched, four of them for the clause on `help` alone that this unit adds. The run returned 21 clauses, 9 of them not shown or shown in part, and 2 behaviors.

Ended: 2026-12-31T03:23:54Z

Cut:

- The word `help` beside a group prints the help of that group: the sentence on the last line of the whole help went out of it into the requirement "The whole help ends with the way to the help of one group", because it is another behavior.
- Nothing else was cut: each other requirement states one behavior, and each of its new scenarios shows one alternative.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The help of a group "on each system" | | "Both forms at each group" names the three systems |
| The group is the first word after `help` | | "Another word after `help`", with `vault help show key` |
| `help` is the first word after the group | | "The word `help` after an act of a group" |
| The help of a group does not hold the last line of the whole help, for the groups other than `key` | | "The end of the two helps" names each group |
| `--version` does what `version` does with a word that is refused after it | | "An option that is refused", with `vault --version --bogus` |
| `-V` among the words of an act, and either of the two after `otp` | | "The version among the words of an act" |
| `vault -v` prints the version | "`-v` SHALL stay an option that `vault` does not know" | "An option that is refused" |
| `vault key run help VALUE -- <command>` prints the help of the group | The group is the first word after `help`, or `help` the first word after the group | "The word `help` after an act" of the spec `keys-for-commands` |

Asked:

- none

Dropped:

- `help` is no word that a group refuses, in the requirements on the groups, on `otp` and on `key`: "Both forms at each group" runs `vault <group> help` for each of the seven.

Not searched: the scenario "The word `help` after an act of a group", the sentence on `-v`, and what the table names in the other scenarios.
