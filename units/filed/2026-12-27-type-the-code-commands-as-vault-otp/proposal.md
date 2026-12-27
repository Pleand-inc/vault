# Proposal

## Why

A person, or a session that works for one, opens the keys with a code of an authenticator app by typing the path of a file and `sudo`:

```zsh
sudo "/Library/Application Support/vault/code/vault-key-code" enroll "$(vault where | head -1)"
sudo -n "/Library/Application Support/vault/code/vault-key-code" open 123456
sudo "/Library/Application Support/vault/code/vault-key-code" forget
```

`vault-key-code` is a part of the vault that has to run as root, and the one who types has to know that, where its file is, which of the three takes `-n`, and that `enroll` wants the first line of `vault where`. Its messages repeat the path and `sudo` to say what to type next.

The commands of the vault are to become one set that is typed as `vault <group> <act>`, with the programs behind `vault` as parts that it starts. This unit is the first step: the three commands of the code are typed as `vault otp enroll`, `vault otp open <code>` and `vault otp forget`. It also gives `vault` its first group, which the later units put the commands of `vault-key` and of `vault` itself into.

## What Changes

- **`vault otp`.** `vault otp enroll`, `vault otp open <six digits>` and `vault otp forget` start the file of `vault-key-code` through `sudo`, each with the words that it takes: `enroll` with the path of the file of the vault that `vault where` names, `open` with the code and without a prompt of `sudo`. `vault` hands on its terminal and its streams and ends with the status of what it started, and with 130 when the person cancelled it.
- **Full paths.** `vault` starts `/usr/bin/sudo` and `/Library/Application Support/vault/code/vault-key-code`, whatever the search path holds.
- **What `vault otp` says itself.** Words that no act takes end with 64 and the three forms, before anything is started. `enroll` and `forget` ask a person for a password, so without a controlling terminal they end with 2 as the commands of the vault do; `open` needs none. A file of `vault-key-code` that is not there ends with 1 and names `scripts/install.sh`. When `sudo` asks `open` for a password, because no rule lets this user start it without one, `vault otp open` says that this user is not enrolled and names `vault otp enroll`. On another system than macOS `vault otp` says that it is of macOS alone. Where several of these hold, the words come first, then the system, the terminal and the file.
- **A group in the help.** `vault help` has the lines of `otp`, and `vault otp` without an act, or with `--help`, prints them alone.
- **The words of `vault-key-code`.** Each message of `vault-key-code` that tells a person what to run names the command of `vault otp`, and no longer `sudo` or the path of its file: the forms that it shows for wrong words, the message of a start that is not by root or not through `sudo`, of a code of another user, of no enrollment, of the twentieth wrong code, and of a finished enrollment. The message of a file of the vault that cannot be read no longer says to write a path.
- **The README** gives the three commands of `vault otp` in the place of the three lines above.

What this unit does not build:

- The groups for the commands of `vault-key` and of `vault` itself. Each is a unit of its own.
- A change of `vault-key-code` beyond its messages. It stays a file of its own that runs as root, takes the same words, ends with the same statuses and writes the same rule of `sudo`, so a Mac that is enrolled stays enrolled.
- A command name in the three messages of `vault-key` that say to open the keys with a new code.
- `vault otp` for a code folder that the install put elsewhere with `VAULT_CODE_DIR`.

What stays as it is:

- A person who types `sudo` and the path of the file still starts `vault-key-code`: the rule of `sudo` names that file, and nothing else can.
- `vault-key`, the extension, the file of the vault, the server and the app.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `keys-by-a-code`: the three commands are typed as `vault otp`, which starts `vault-key-code` through `sudo`, and the messages of `vault-key-code` name those commands.
- `commands-of-the-vault`: the help of `vault` has the group `otp`.

## Impact

- `vault/src/`: the command line and the help of `vault`, and a new part that starts `sudo`.
- `vault-key-code/src/act.rs` and `program.rs`: the texts of messages.
- `README.md`, and the line that `scripts/install.sh` prints of the code program.
- A Mac gets the change with a `vault` of a release or of `scripts/install.sh`, and the messages of `vault-key-code` with `scripts/install.sh`, which alone installs that file. No enrollment, no rule of `sudo` and no file of a person changes.
