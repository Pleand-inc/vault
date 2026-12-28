# Proposal

## Why

A Mac that opens its keys by a code of an authenticator app needs a second program, `vault-key-code`, which a rule of `sudo` runs as root. Three things follow:

- `scripts/install.sh` alone installs it. On a Mac that was installed from a release, `vault otp` ends with the line that the program of the codes is not installed.
- `vault update` does not reach it. The check of a code stays that of the last install from a checkout.
- The check runs as root, although it needs only an account whose files no process of the user can read.

## What Changes

- **`vault` checks the code.** `vault otp enroll`, `vault otp open <code>` and `vault otp forget` start the file of `vault` once more through `sudo`. The program `vault-key-code` is no longer built, installed or started, and the repository builds one program for a person.
- **The check runs as an account of its own.** The enrollment makes the hidden user `_vaultotp`, which nobody signs in as, and `forget` deletes it. The key of the vault and the secret of the codes lie in a folder that this account alone and root read.
- **After an enrollment or a carry-over, `sudo` runs nothing as root without a password.** One rule lets the enrolled user start the check with six digits as `_vaultotp`. A second lets `_vaultotp` close the keys of that user and open those of the enrolled vault file, and nothing else.
- **An enrollment needs a `vault` that root alone can replace.** Where another user can replace its file or a folder above it, by its owner and its mode, `vault otp enroll` ends before a password is asked. It names `scripts/install.sh` for the file and for the folder that holds it, and for a folder further above it names that folder alone.
- **Each Mac with `vault` can enroll**, one that was installed from a release or updated too.
- **An enrolled Mac goes on after `scripts/install.sh`.** The script gives the enrollment to the new account, and the person types nothing. Where it cannot, it deletes the old rule and says to enroll again. After `vault update` or the installer for macOS alone, `vault otp open` says that the user is not enrolled, and the person enrolls once more. Until that enrollment, `forget` or `scripts/install.sh`, the old rule lets `sudo` start the old program as root without a password. The old program itself stays until `scripts/install.sh`.
- **Seven lines that a person reads change**, because they named `vault-key-code` or its folder, one goes, and seven are new. The design lists each.

What stays as it is:

- What a person types and is asked for at `vault otp`, its statuses, which code is right, and the twenty wrong codes.
- When the rights of an administrator are asked: at the install, at the enrollment, at `forget` and at an update.
- The keys are held by a process of the user, for the same minutes.
- The form of the enrollment file, and the names of the files that the vault keeps.
- Linux, WSL and Windows, where no code opens keys.

What this unit leaves out: an account that holds the open keys in the place of a process of the user, and the folders of the repository, which a later unit moves.

## Capabilities

### New Capabilities

none

### Modified Capabilities

46 requirements are modified, 17 of them with a new name, 10 are added and 1 is removed. Four specs get a new Purpose.

| Spec | Modified | Renamed | Added | Removed | Purpose |
| --- | --- | --- | --- | --- | --- |
| `keys-by-a-code` | 22 | 13 | 7 | 1 | new |
| `keys-for-commands` | 16 | 4 | | | new |
| `checks-of-the-extension` | 2 | | 3 | | |
| `install-of-the-vault` | 2 | | | | new |
| `logins-that-ask-another-device` | 2 | | | | |
| `passkey-of-a-vault` | 1 | | | | |
| `passkeys-of-services` | 1 | | | | |
| `file-of-the-vault` | | | | | new |

These change what is built; the others only name the program that does the work:

- `keys-by-a-code`: the user of each act, the account, the two rules, what is checked before an enrollment and a code, the start through `sudo`, what `forget` deletes, and the enrollment of an earlier install.
- `keys-for-commands`: `vault part lock` and `vault part hold` with the vault file as its word, what `scripts/install.sh` builds and deletes, and the lines that named `vault-key-code`.
- `checks-of-the-extension`: where the tests of the codes stand, what they put in the place of `sudo`, `visudo` and `dscl`, and the job on Linux without `vault-key-code`.
- `install-of-the-vault`: the notice of a library whose package holds no file of its license.

## Impact

- `vault-key-code/` goes. Its 1,985 lines of source move into `vault/src/otp/` for macOS, and its tests into `vault/tests/codes`. They no longer run on Linux.
- `vault/` for macOS gets the crates `qrcodegen` and `sha1`. The repository keeps the text of the license of the first.
- `vault-key/`: `part lock` and `part hold`, which takes the vault file as a word and no longer from `VAULT_FILE`.
- `scripts/install.sh`, `.github/workflows/ci.yml`, `Cargo.toml`, `README.md`, `docs/decisions.md`, the script of the notices, and the tests of the extension that name `vault-key-code`.
- `vault` as a whole runs as root at the enrollment and at `forget`. Until now a smaller program did.
- A Mac gets one more hidden user at the enrollment.
- A `vault` in another folder than the enrolled one opens no keys by a code.
