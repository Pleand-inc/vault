# Proposal

## Why

`scripts/install-in-wsl.sh` asks `cmd.exe` for two folders of Windows. `cmd.exe` reads its standard input to the end, and it gets the standard input of the script. When a shell reads its commands from its standard input and one of them starts the script, as a script that is sent over `ssh` to `bash -s` does, `cmd.exe` therefore takes the commands that come after, and the shell ends without running them.

An install that was started that way put both programs and the helper in their places and said so, and the commands after it, which removed the checkout and showed what was installed, did not run.

## What Changes

- **The script leaves its standard input alone.** `scripts/install-in-wsl.sh` takes nothing from its standard input, and gives the programs that it starts an empty one.

What stays as it is:

- What the script builds, where it puts the programs and the helper, what it says and how it ends.
- The installed `vault-key-presence`, which still gives PowerShell its own standard input.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `key-program-under-wsl`: the requirement "`scripts/install-in-wsl.sh` installs `vault-key` and the helper without an administrator" also says that the script and the programs that it starts read nothing of its standard input.
