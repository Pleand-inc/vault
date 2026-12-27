# Proposal

## Why

The commands of the vault are becoming one set that is typed as `vault <group> <act>`. `vault otp` and `vault key` have that form. Nine commands of `vault` itself are still single words, some of them two words joined by a hyphen, and one act is an option:

```zsh
vault init
vault passwd
vault recovery-key
vault connect-chrome
vault update --check
vault update-source github:owner/repository
```

One who reads the help meets fourteen words in a row, with no sign of which belong together, and `vault update --help` checks for an update where `vault otp --help` prints a help.

## What Changes

- **Four groups.** The commands are typed as a group and an act:

  | Group | Commands | Before |
  | --- | --- | --- |
  | `file` | `vault file init`, `vault file where`, `vault file use <path>` | `vault init`, `vault where`, `vault use <path>` |
  | `master` | `vault master change`, `vault master recover [--key-file <file>]`, `vault master recovery-key` | `vault passwd`, `vault recover [--key-file <file>]`, `vault recovery-key` |
  | `chrome` | `vault chrome connect [--dir <folder>]`, `vault chrome disconnect [--dir <folder>]` | `vault connect-chrome`, `vault disconnect-chrome` |
  | `update` | `vault update check`, `vault update install [--yes]`, `vault update source [<source>] [--token]` | `vault update --check`, `vault update [--yes]`, `vault update-source` |

- **A group answers for its help.** `vault <group>` without an act, or with `--help` or `-h` anywhere on its command line, prints the lines of that group and does nothing else. `vault update` alone no longer installs: it prints the three commands of the group.
- **A word that is no act of its group**, on a command line without `--help` and `-h`, ends with 64 and the lines of the group.
- **An option stands where it stood.** `vault` reads an option before the command, and so before the group, between the group and the act, and after the act.
- **Old words end.** `vault init`, `where`, `use`, `passwd`, `recover`, `recovery-key`, `connect-chrome`, `disconnect-chrome` and `update-source`, and `vault update --check` and `vault update --yes`, do no work, wherever an option or a word of the help stands beside them: each ends with 64 and one line that gives the command that took its place. `--check` at any command of `update` ends so too. There is no release in which both forms work.
- **Messages, the installers, the scripts of a release and the README** name and start the new commands, and the extension tells from the new message that a source needs a token. A recovery key file that is saved from now on names `vault master recover --key-file`.

What this unit does not build:

- `vault add`, `vault list` and `vault rm` keep their words. They become `vault login` and `vault key` commands in the unit after this one.
- A change of what a command does, asks, writes or ends with, other than the two named above: `vault update` alone, and `--help` after a command that ignored it.
- `vault version` and `vault help` keep their words.
- `vault update --apply`, with which an installed `vault` starts its own file as an administrator, keeps its form. It is typed by nobody and stands in no help.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `commands-of-the-vault`: the commands of the four groups, the help of a group, the refusal of a word that is no act, and the end of the old words.
- `file-of-the-vault`, `passkey-of-a-vault`, `signed-updates`, `source-of-an-update`, `host-of-the-extension`, `install-of-the-vault`, `keys-for-commands`, `keys-by-a-code`, `passkeys-of-services`, `passwords-that-the-vault-changes`, `keys-that-the-vault-changes`: the names of the commands in their requirements.
- `keys-for-commands`, `keys-that-a-program-adds`, `runs-that-ask-another-device`: their Purpose names the commands of the keys as `vault key`, which their requirements already do.

## Impact

- `vault/src/`: the command line, the help and the texts of messages. `vault-file/src/`: the text of a saved recovery key file. `vault-key-code/src/` and `vault-update/src/`: texts of messages.
- The tests of the crates that start one of the commands, and the fixture of the commands.
- `scripts/install.sh`, `scripts/install.ps1` and the workflow of the checks, which start `vault connect-chrome`; `scripts/release/built-vault.ts`, which a release starts and which starts `vault update-source` on the built program; the extension, which reads one message of the host; `README.md` and `extension/README.md`.
- A script or a person that types an old word gets the line of the new command from the day the `vault` of this change is installed. `vault update` typed alone installs nothing from then on.
- A recovery key file that was saved before says `vault recover --key-file`: one who types it gets the line that names `vault master recover`.
- No vault file, no setting and no registration of Chrome changes.
