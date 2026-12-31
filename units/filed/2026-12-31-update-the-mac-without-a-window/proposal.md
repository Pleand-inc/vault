# Proposal

## Why

On macOS each update asks for the password of an administrator in a window. `vault` and its extension lie in a folder of root, so that no program of the user can put another `vault` there, and an update has to write into that folder. Two things follow:

- A person who takes each release types the password each time, although they agreed to the update already, in the terminal or with the button `설치`.
- A Mac that is reached over a network cannot be updated, because nobody sits in front of the window.

The window does not show whether the update is a good one. The signature does, and root proves it again after the window.

## What Changes

- **On a Mac an administrator updates without the window.** An install writes one rule of `sudo`. It lets the administrators of the Mac start `vault part update` of the installed `vault` as root without a password, and nothing else. `vault update install` and the button `설치` start the update by it.
- **`vault part update` is told no path and no choice.** It takes the signed `latest.json` and the file from its standard input, proves them as before, and installs them. What a program of the user can bring about by the rule is the install of a version that the key of the releases signed and that is not older than the installed one.
- **The window stays where the rule does not let the update start**: for a user who is no administrator, on a Mac whose installed version has not written the rule yet, and where `sudo` does not answer.
- **An update looks at the installed version right before it replaces files, and refuses an older one**, also when a program held it back while a newer version was installed. One update at a time replaces files. An installer that a person runs at the same moment is not held back.
- The first install with this version writes the rule, whichever way it comes, and says so. The window of that install is the last one for an administrator.

What stays as it is: the place of `vault` and of the extension, the question `업데이트할까요?` in the terminal and `--yes`, the source of the updates and what is proved, Windows, Linux and WSL.

Not built: an update that starts by itself, a setting that keeps the rule from being written, and an update without the question of the User Account Control on Windows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `signed-updates`: how the side of the administrator is started on macOS, `vault part update`, and what is looked at right before the files are replaced.
- `install-of-the-vault`: `vault part install` writes the rule.
- `keys-for-commands`: the word `part update`.
- `keys-by-a-code`: two scenarios on the output of `vault part install`, which can hold a line on the rule now.

## Impact

- `crates/vault-update`: the start through `sudo`, the files from the standard input, the lock and the look at the installed version. `crates/vault`: `part update`, the rule in `part install`, and the sentences of the terminal.
- The sentence on the window on the page of the settings, `extension/README.md`, `README.md` with the steps of a removal, and `docs/decisions.md`.
- `ci.yml`: the rule is looked at on a Mac of GitHub after the installer ran. `release.yml` does not change.
- An update is applied by the version that is replaced. The first update from 1.1.41 or a later version before this unit shows the window, and writes the rule. From a version up to 1.1.40, which starts no last step, the second one does.
- After a rollback to an earlier version the file of the rule stays, and that version refuses the words `part update`.
