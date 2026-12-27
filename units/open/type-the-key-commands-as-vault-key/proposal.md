# Proposal

## Why

The commands of the vault are to become one set that is typed as `vault <group> <act>`, with the programs behind `vault` as parts that it starts. `vault otp` was the first group. The commands that let a command use a key are still typed as a second program, `vault-key`, with words of their own:

```zsh
printf '%s' "$value" | vault-key add records --key bearer --url https://example.com --in production
vault-key added
vault-key run records --in production ADDRESS TOKEN -- node send.js
vault-key remove records --in production
```

One who types them has to know that there are two programs, that the list of what `add` wrote is `added`, and that the environment is `--in` here and `--environment` in `vault`. A computer with Linux has `vault-key` alone, and no `vault` at all.

## What Changes

- **`vault key`.** `vault key add`, `list`, `remove`, `run`, `stand`, `record`, `state` and `lock` are the eight commands of the keys. `vault` reads the act, and hands each word after it to the file `vault-key` beside it, which takes the place of `vault`: the same process, parent, terminal and streams, and the status of `vault-key` as the status of the command.
- **One word for one thing.** The list is `list`, not `added`. The environment is `--environment`, as in `vault`. The scheme of a key that is added is `--scheme`.
- **Old words end.** `vault-key add`, `added`, `remove`, `run`, `stand`, `record`, `state` and `lock` do no work: each ends with 2 and one line that gives the command of `vault key`. `--in` and `--key` end the act with 2 and the name of the new option. There is no release in which both forms work.
- **`vault-key` is a part.** `vault` starts it as `vault-key part <act>`, and so does `vault-key-code` for `lock`. The help of `vault-key` says that the keys are typed as `vault key`, and no longer lists the eight words, `hold` or `agent`.
- **What `vault key` says itself.** A word that is no act ends with 64 and the eight forms. On Windows it ends with 1 and names WSL. Without the file of `vault-key` it ends with 1 and names the script of the install.
- **The help.** `vault help` has the eight lines of `key`, and `vault key` without an act, or with `--help` as its first word or as the first word after the act, prints them alone.
- **`vault` on Linux.** `scripts/install-in-wsl.sh` builds and installs `vault` beside `vault-key`, and the job of the checks on Linux tests the crate `vault`.
- **Messages and the README** name the commands of `vault key`.

What this unit does not build:

- The keys that are entries of the file of the vault keep `vault add --key`, `vault list` and `vault rm`. They move with the other commands of `vault` itself, in the unit of those commands.
- `vault-key enroll`, `asking-device` and `login ask` keep their words. They are the unit of the device and of the login.
- A change of what an act does, of the files that `vault-key` keeps, or of the place where it keeps them on Linux.
- A change of `agent` and `hold` beyond the help: the programs start them by the same words.

What stays as it is:

- What each of the eight acts reads, writes, asks and ends with.
- The process that holds the keys, the record file, the file of the added keys and the settings file.
- `vault update` replaces `vault` and the extension, and not `vault-key`.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `keys-for-commands`: the eight commands are typed as `vault key`, which hands its words to `vault-key part`; the old words and the old options end with the new form; the help and the messages name `vault key`.
- `keys-that-a-program-adds`, `runs-that-ask-another-device`, `logins-that-ask-another-device`, `entries-of-a-company`, `keys-by-a-code`, `passwords-that-the-vault-changes`, `approvals-in-the-extension`, `passkey-of-a-vault`, `passkeys-of-services`: the names of the commands and of the two options in their requirements.
- `commands-of-the-vault`: the help of `vault` has the group `key`.
- `key-program-under-wsl`: the install under WSL installs `vault` too.
- `checks-of-the-extension`: the tests of `vault` run on Linux.

## Impact

- `vault/src/`: the command line, the help, and a part that replaces `vault` by `vault-key`.
- `vault-key/src/`: the word `part`, the lines of the old words and options, the names of two options, the help and the texts of messages. `vault-key-code/src/`: the word that starts `lock`, and texts.
- The tests of the three crates and the test of the extension that start one of the eight commands.
- `scripts/install-in-wsl.sh`, `.github/workflows/ci.yml`, `README.md`, the texts of the extension and of the installers that name a command.
- A script or a person that types an old word gets the line of the new form from the day `vault-key` of this change is installed. A computer is installed anew with `scripts/install.sh` or `scripts/install-in-wsl.sh`, which bring `vault` and `vault-key` together. A `vault` that `vault update` brought beside an older `vault-key` gets the usage of that `vault-key` for `vault key`, and the old words go on there until the install.
- No key, no enrollment and no file of a person changes.
