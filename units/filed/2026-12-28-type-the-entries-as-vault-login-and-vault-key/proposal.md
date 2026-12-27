# Proposal

## Why

`vault` adds, lists and removes two kinds of entry with one set of words: `vault add` makes a login, and with `--key` a key; `vault list` prints both; `vault rm` removes either. Beside them `vault key add`, `vault key list` and `vault key remove` do the same three things for the keys that a program adds on this computer. A person who wants a key meets two commands that add one, and a list that is not the list of `vault key list`. These are the last commands of `vault` that are typed without a group.

## What Changes

- **A group `login`.** `vault login add <name> [--url <address>]`, `vault login list` and `vault login remove <name>` do for a login what `vault add`, `vault list` and `vault rm` did.
- **The keys of the vault file are keys.** `vault key add <name> --vault --scheme <scheme> --url <address>`, `vault key list --vault` and `vault key remove <name> --vault` do for a key of the vault file what `vault add --key`, `vault list` and `vault rm` did. `--vault` says that the key is kept in the file of the vault; without it the three commands are those of the keys that a program adds, as before. With `--vault` the command is one of `vault` itself, so it works on Windows and on a computer without `vault-key`.
- **Two lists.** `vault login list` prints the logins and their count, and `vault key list --vault` the keys and their count. No command prints both.
- **A removal names its kind.** `vault login remove` of a name that only keys have, and `vault key remove --vault` of a name that only a login has, change nothing and name the other command.
- **A login takes no option of a key.** `vault login add` with `--scheme`, `--environment`, `--asked`, `--open` or `--maker` changes nothing and names `vault key add --vault`, and `vault login remove` with `--environment` names `vault key remove --vault`. The old option `--key` ends with the line that names `--scheme`.
- **Old words end.** `vault add`, `vault list` and `vault rm` do no work: each ends with 64 and one line that names the two commands that took its place. There is no release in which both forms work.
- **Messages and the README** name the new commands.

What this unit does not build:

- A change of what is asked, written or kept for a login or a key, other than what is named above: the questions, the confirmations, the fields of an entry and the marks of a key in a list stay.
- A change of the keys that a program adds, or of `vault-key`.
- `vault version` and `vault help` keep their words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `commands-of-the-vault`: the group `login`, the help, the old words, the list of the logins and the removal of a login.
- `keys-for-commands`: `--vault` at the three commands of `key`, the list of the keys of the vault file and the removal of one.
- The specs whose requirements name `vault add`, `vault list` or `vault rm`: the names of the commands.

## Impact

- `vault/src/`: the command line, the help, the three commands and their messages. The tests of the crates that start one of the three commands, and the fixture of the commands.
- The workflow of the checks, which starts `vault list` on an installed program; the browser tests of the extension, which start `list` and `add`; the texts of the extension that name `vault add --maker`; `scripts/windows/after-install.txt`, `README.md` and `extension/README.md`.
- A script or a person that types `vault add`, `vault list` or `vault rm` gets the line of the new commands from the day the `vault` of this change is installed.
- A person who looked for a key in `vault list` finds it in `vault key list --vault`.
- No vault file and no entry changes.
