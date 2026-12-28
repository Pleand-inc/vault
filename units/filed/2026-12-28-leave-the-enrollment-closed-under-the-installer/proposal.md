# Proposal

## Why

`vault-setup-<version>.pkg` ends its install by giving everything under `/Library/Application Support/vault` to root and by letting every user read it. That folder holds more than the installer wrote: `scripts/install.sh` puts the code folder there, and `vault-key-code` keeps the enrollment in it, in a folder of the mode 0700 with a file of the mode 0600 that holds the key of the vault and the secret of the code.

On a Mac that was enrolled, the installer therefore opens the enrollment to every user and every program of the Mac, and says nothing. The code of an authenticator app, which is what stands between a program of the user and the key of the vault, then protects nothing.

## What Changes

- **The installer for macOS changes the rights of what it installs alone.** It sets the owner and the mode of the folder `/Library/Application Support/vault` itself, of the extension and of the files that it writes, and of no other file or folder under that folder.

What stays as it is:

- What the installer installs, where, in which order, and what it says.
- The owner and the mode that the installed program, the extension, the registration and the folder `/Library/Application Support/vault` get.
- `scripts/install.sh` and the update, which change the rights of what they write alone.

What it leaves out:

- An enrollment that an earlier installer opened. `vault-key-code` closes the folder and the file again when it next writes the file. What was read before that is not taken back, and this change gives such a vault no new key.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `install-of-the-vault`: a new requirement, "The installer for macOS changes the rights of what it installs alone".

## Impact

- `scripts/macos/postinstall`: two lines.
- `.github/workflows/ci.yml`: the job `bundle-macos` puts a closed file and a closed folder beside the extension before the installs, and reads their owners and their modes, and the rights of the extension, after them.
- The files of a release: the installer changes. The bundles and the installer for Windows do not.
