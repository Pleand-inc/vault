# Proposal

## Why

`vault` lies at `/usr/local/bin/vault` on macOS. Where Homebrew for Intel is installed, that folder belongs to the user, and there the three ways to install `vault` differ:

- `scripts/install.sh` gives the folder to root. By a reading, Homebrew can then link nothing into it. This was not run.
- The installer `vault-setup-<version>.pkg` leaves the folder to the user. `vault otp enroll` and `vault update install` then refuse, and both name `scripts/install.sh`, which a person who downloaded the installer does not have.
- `vault update install` writes to that folder too. A Mac that keeps `vault` in a folder of root and has a link at `/usr/local/bin/vault` loses the link at its next update, and `vault otp open` refuses after it.

The three also differ in what they do with an earlier install. The script alone carries the enrollment of an authenticator app over and deletes the programs that no `vault` starts any more. After the other two, `sudo` still starts the old `vault-key-code` as root without a password, and the person has to enroll once more.

## What Changes

- **`vault` lies in a folder of root on every Mac**: `/Library/Application Support/vault/bin/vault`. `/usr/local/bin/vault`, which a person types as `vault`, is a link to it. No install changes the owner or the mode of a folder `/usr/local/bin` that is there.
- **An install ends with one act of the new `vault`**: `vault part install`, as root. It writes the link, carries an enrollment over, and deletes `vault-key`, `vault-key-code` and `vault-key-presence` of an earlier install. `scripts/install.sh`, the installer and `vault update install` each start it, so that the three leave a Mac in the same state.
- **An enrollment goes on after the file of `vault` moved.** The rules of `sudo` name the path of the file, so the act writes them again for the new one. The person scans no new QR code and types no code.
- **A refusal says what each person can do**: to install `vault` again, by the installer or by the script.

What goes: the lines of `scripts/install.sh` on an enrollment and on the programs of an earlier install, the variable `VAULT_CODE_DIR` of that script, and the folder of the codes that the script made before an enrollment. `vault otp enroll` makes that folder where there is none.

What stays as it is:

- What a person types, the rights of an administrator that are asked, and the file of the vault.
- The place of the extension, the enrollment file, the account `_vaultotp`, and the two rules but for the path of `vault` in them.
- Windows, Linux and WSL.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `install-of-the-vault`: the place of `vault`, the link and `vault part install`.
- `signed-updates`: the place that an update writes to, and the act that it starts.
- `keys-for-commands`: what `scripts/install.sh` installs, who deletes the programs of an earlier install, where the names of these programs stay, and the word `part install`.
- `keys-by-a-code`: when an enrollment is carried over, which one is, and what a refusal says to do.
- `checks-of-the-extension`: where the tests of `vault part install` stand, and the places that a test gives it.

## Impact

- `scripts/install.sh`, `scripts/macos/postinstall`, the registration of the host and the welcome page of the installer.
- `crates/vault-update`: the place of the program and the start of the act. `crates/vault`: the act, the carry-over and the messages.
- `ci.yml`, `README.md` and `docs/decisions.md`. `release.yml` does not change.
- An update is applied by the version that is replaced. The first `vault update install` from a version before this unit still writes `/usr/local/bin/vault` and starts no act; the update after it moves `vault` and starts the act.
