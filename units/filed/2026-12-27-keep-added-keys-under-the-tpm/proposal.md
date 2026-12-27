# Proposal

## Why

A program adds a key and uses it with no person on a Mac alone: `vault-key` seals an added key to a key of the Secure Enclave, which the helper `vault-key-presence` makes and uses, and that helper is a Swift program for macOS.

A person also works on a computer with Windows, where the sessions of an agent run in a Linux under WSL. `vault-key` builds there, and each add ends with "the helper did not start", because nothing there keeps a key that cannot be copied. A session on such a computer therefore takes no key from the vault.

A computer with Windows 11 has a TPM, which keeps a key that a program uses and cannot read. This unit gives `vault-key` in a Linux under WSL a helper that keeps its keys there, so that a program adds a key and uses it on that computer as on a Mac.

## What Changes

- **A helper for Windows.** `vault-key-presence/main.ps1` is a script that Windows PowerShell 5.1 runs, which each Windows 11 has. It answers the acts `make-asking-keys`, `open` and `sign` with the requests and the answers of the Mac helper: it makes two P-256 keys in the TPM that cannot be exported, opens what was sealed to the first and signs with the second. `vault-key` is not changed.
- **A locked screen.** The helper uses no key unless the screen of the person is open, and ends with 5 as the Mac helper does, so that no key is added and no run of an added key starts while the screen is locked.
- **An install for a Linux under WSL.** `scripts/install-in-wsl.sh` builds `vault-key`, puts it into `~/.local/bin`, copies the helper into the folder of local application data of the person on Windows, and writes beside `vault-key` the program `vault-key-presence` that starts Windows PowerShell with the helper. It asks for no password of an administrator.
- **Tests of the helper in the CI.** The job that tests on Windows runs the tests of the helper with the software key store of Windows, because its runner has no TPM.

What this unit does not build:

- The keys that ask for the presence of a person, the acts `make` and `agree`. On Windows a connected computer therefore opens no key of the vault by presence. They end with 1.
- `vault-key` for Windows itself, outside a Linux under WSL.
- An update, and an install that a release brings. A computer gets this by the script, from a checkout.
- The words of `vault-key` that name a Mac, such as "이 Mac 에 넣은 키가 없습니다."
- The removal of the keys of the TPM. A file of the added keys that is deleted leaves its two keys in the store of the provider, as files of under 1 KB.

What stays as it is:

- `vault-key`, `vault`, the extension, the file of the vault, the server and the app.
- The Mac helper and each command of `vault-key` on a Mac.

## Capabilities

### New Capabilities

- `key-program-under-wsl`: what the helper of Windows keeps in the TPM and answers, when it refuses, how `scripts/install-in-wsl.sh` puts `vault-key` and the helper into a Linux under WSL, and where the tests of the helper run.

### Modified Capabilities

none

## Impact

- New files: `vault-key-presence/main.ps1`, `vault-key-presence/main.test.ps1`, `scripts/install-in-wsl.sh`, `vault-key/tests/scenarios/installing_in_wsl.rs`.
- `.github/workflows/ci.yml`: one step more in the job that tests on Windows.
- The start of the helper costs about half a second for each add and each run of an added key, because Windows PowerShell starts and compiles the declarations of the Windows functions each time.
- Verified by hand and not by the CI: the helper with a TPM, and `vault-key` with the helper in a Linux under WSL. Both were run on one computer with Windows 11 and a firmware TPM 2.0 of AMD.
