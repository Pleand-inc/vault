# Proposal

## Why

`vault key <act>` is typed at `vault`, and the work is done by a second program, `vault-key`, that has to lie beside it. A release and `vault update` carry `vault` and the extension alone. Two things follow:

- On a Mac that was installed from a release, `vault key` does nothing: each act ends with the line that `vault-key` is not installed.
- After `vault update` on a computer that was installed from a checkout, `vault` is of the new version and `vault-key` of the old one. The two then have to understand each other's words.

The same program lies in the code folder a second time, for `vault-key-code`, and the two copies have to be equal.

## What Changes

- **The commands of the keys run in `vault`.** `vault key add`, `list`, `remove`, `run`, `stand`, `record`, `state`, `lock` and `enroll` are done by the process that was typed. It starts no `vault-key` for them.
- **`vault` starts its own file for its parts.** The process that holds the keys, and what the host of Chrome asks for the connection of the commands and for a login, are the file of `vault` with a first word `part`, which no help and no message names.
- **`vault-key-code` starts its own file for the user.** A right code closes the keys and starts the process that holds them with `vault-key-code part lock` and `vault-key-code part hold`, as the enrolled user. The code folder holds one program.
- **No file `vault-key`.** None is built, installed or started. `scripts/install.sh` and `scripts/install-in-wsl.sh` delete the one of an earlier install, after the new programs are in place.
- **`vault` is signed as `vault-key` was**, with an ad hoc signature and the hardened runtime, because the process that holds the keys now runs from its file.
- **An act of `vault key` begins only where `vault-key-presence` is beside `vault`.** Without it each of the nine acts ends with 1, before it reads or asks anything, and names the script that installs it: `vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install.sh 로 설치하세요`. Until now this was so for a missing `vault-key`. `add`, `list` and `remove` with `--vault` go on without it.
- **The lines that a person reads name `vault`.** 15 lines of the programs, of the host and of the extension named `vault-key` as a program, and none does after this unit. The design lists each, before and after.
- **What was there for the second program ends**: `vault-key part <act>`, the lines of the old words `vault-key add` to `vault-key enroll`, and the help of `vault-key`.

What this unit leaves out, each a unit of its own after it:

1. `vault update` accepts and writes `vault-key-code` and `vault-key-presence`. An installed version refuses a bundle that holds another file than `vault` and the extension, so this has to be released before the next one.
2. The bundles and the installer for macOS hold `vault-key-code` and `vault-key-presence`.

Until then a Mac that was installed from a release has no `vault-key-presence`, and `vault key` does there what it does today: it names the script that installs it, and with `--vault` it changes the keys of the file of the vault.

What stays as it is:

- What a person types, and the statuses of `vault key` and of `vault otp`, a misuse of `vault key` that ends with 2 among them.
- The files that the keys, the record, the settings and the connection are kept in, with their names `vault-key.json`, `vault-key-record.jsonl` and the others, and the socket of the process that holds the keys.
- The eight requests that this process answers, and the names of the purposes in the cryptography. A key that was added and an enrollment stay good, by a presence and by a code.
- `vault-key-code` and `vault-key-presence` as files of their own, and the rule of `sudo`, which allows `open` with six digits alone.
- Which files a release ships, and what `vault update` takes.
- Windows: `add`, `list` and `remove` with `--vault` work there, and each other act names WSL.

## Capabilities

### New Capabilities

none

### Modified Capabilities

85 requirements are modified, 18 of them with a new name, 6 are added and 3 are removed. Six specs get a new Purpose.

| Spec | Modified | Renamed | Added | Removed | Purpose |
| --- | --- | --- | --- | --- | --- |
| `keys-for-commands` | 29 | 9 | 4 | 3 | new |
| `logins-that-ask-another-device` | 16 | 2 | | | new |
| `connection-of-the-commands` | 8 | | | | new |
| `runs-that-ask-another-device` | 7 | 2 | | | |
| `keys-that-a-program-adds` | 4 | | | | |
| `key-program-under-wsl` | 3 | 1 | 1 | | new |
| `keys-by-a-code` | 3 | | 1 | | |
| `commands-of-the-vault` | 3 | | | | |
| `entries-of-a-company` | 3 | 2 | | | |
| `approvals-in-the-extension` | 2 | | | | |
| `checks-of-the-extension` | 2 | 1 | | | |
| `passwords-that-the-vault-changes` | 2 | | | | |
| `keys-that-the-vault-changes` | 1 | | | | |
| `passkey-of-a-vault` | 1 | 1 | | | |
| `passkeys-of-services` | 1 | | | | |
| `file-of-the-vault` | | | | | new |
| `install-of-the-vault` | | | | | new |

Most of the modified requirements only name the program that does the work. These change what is built:

- `keys-for-commands`: the act in the process of `vault`, the line for a missing `vault-key-presence`, the words by which `vault` starts itself, the install, the removal of the old file, a process of an earlier install, `vault-key-code part hold`, and the lines on an update, on a process that does not end and on a request to a proxy.
- `keys-by-a-code`: the words by which `vault-key-code` starts itself, the files that it checks, that only `enroll`, `open` and `forget` need root, and the line when `part hold` opened no keys.
- `connection-of-the-commands`: the Mac can be connected when `vault-key-presence` is beside `vault`.
- `logins-that-ask-another-device`: the host starts its own file, and the box names `vault` where a program is of an earlier version.
- `runs-that-ask-another-device`: the line for a process of an earlier version that does not end.
- `key-program-under-wsl`: the install brings one program and the helper, and deletes the old file.
- `checks-of-the-extension`: where the tests that start `vault` for a key stand.

## Impact

- `vault-key/` becomes a library alone. The 662 lines of `vault-key/src/main.rs` move into it and into `vault/src/`. The 18 lines by which `vault` handed over to `vault-key` go.
- `vault/` depends on the library on macOS and Linux. 24 crates come new into the program there, each with a file of its license. Windows gets none of them.
- `vault-key-code/`: the start of its own file, and one file less to check.
- Tests: 18 files with about 6,400 lines start the program `vault-key` today. What starts it moves to `vault/tests/keys`; the tests that call the library stay.
- `scripts/install.sh`, `scripts/install-in-wsl.sh`, `.github/workflows/ci.yml`, `README.md`, `extension/README.md`, `docs/decisions.md`, one text of `extension/src/`, and the tests of the extension that build or start `vault-key` or hold one of the lines.
- A script that still starts `vault-key` gets the line of the shell for a command that is not there, and no longer the line that names the new command.
- A process that holds the keys goes on over the install, and serves the new `vault`.
- Two processes of the earlier install look for the file `vault-key` that the install deleted, because they run the code of that install. A standing address serves as long as the process that holds the keys goes on; when it has to start one, it says that it finds no file and tries again each 60 seconds, until another command started a process or the person starts the address again. A host that Chrome started before the install answers that nothing is installed, and an asking with `failed`, until Chrome starts the host again.
- `vault update` deletes no file. On a computer that was installed from a checkout and is then only updated, both files `vault-key` stay until an install script runs again. The new `vault` starts neither, and the `vault-key-code` of the earlier install goes on starting the one in its folder.
- No file of a person changes its form.
