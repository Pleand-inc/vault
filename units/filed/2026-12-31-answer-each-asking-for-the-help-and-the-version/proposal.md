# Proposal

## Why

A person who meets a command line first asks it two things: which version it is, and what it can do. `vault` answers only one spelling of each. `vault --version` ends with 64 and `알 수 없는 옵션: --version`. `vault key help` ends with 64 and prints the forms as an error, `vault login help` calls `help` an unknown command, and `vault help key` prints the whole help of about 80 lines without a word on the way to a part of it.

After this unit `vault` answers each of the usual spellings.

## What Changes

- **`vault --version` and `vault -V`** print what `vault version` prints.
- **`vault help <group>` and `vault <group> help`** print the lines of that group, as `vault <group> --help` does.
- **The whole help ends with the way to the help of one group.**

What this unit does not build:

- `-v`: many programs read it as "say more", so it stays an option that `vault` does not know.
- The help of one act alone, such as `vault key run --help` with the lines of `key run` only.
- A guess at a word that was mistyped, such as `lst` for `list`.

## Capabilities

### Modified Capabilities

- `commands-of-the-vault`: the word `help` beside a group, `--version` and `-V`, and the last line of the help.
- `keys-by-a-code`: `help` after `otp` is no word that the group refuses.
- `keys-for-commands`: `help` after `key` is no word that the group refuses.

## Impact

- `crates/vault/src/command_line.rs` and `crates/vault/src/help.txt`.
- An added key or a login that is named `help` is still reached: its name stands after an act.
